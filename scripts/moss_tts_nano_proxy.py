from __future__ import annotations

import base64
import binascii
import json
import os
import socket
import subprocess
import sys
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen


MAX_REQUEST_BYTES = 16 * 1024 * 1024
MAX_REFERENCE_BYTES = 12 * 1024 * 1024
UPSTREAM_TIMEOUT_SECONDS = 600


def decode_reference_audio(value: str) -> tuple[bytes, str, str]:
    raw = value.strip()
    mime_type = "audio/wav"
    encoded = raw
    if raw.startswith("data:"):
        header, separator, encoded = raw.partition(",")
        if not separator or ";base64" not in header.lower():
            raise ValueError("ref_audio must be a base64 audio data URL")
        mime_type = header[5:].split(";", 1)[0].strip().lower() or mime_type

    try:
        audio = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("ref_audio contains invalid base64 data") from exc
    if not audio:
        raise ValueError("ref_audio is empty")
    if len(audio) > MAX_REFERENCE_BYTES:
        raise ValueError("ref_audio exceeds the 12 MB limit")

    extension = {
        "audio/wav": "wav",
        "audio/x-wav": "wav",
        "audio/mpeg": "mp3",
        "audio/mp3": "mp3",
        "audio/mp4": "m4a",
        "audio/m4a": "m4a",
        "audio/ogg": "ogg",
        "audio/webm": "webm",
        "audio/flac": "flac",
        "audio/aac": "aac",
    }.get(mime_type, "wav")
    return audio, extension, mime_type


def build_multipart(text: str, audio: bytes, filename: str, mime_type: str) -> tuple[bytes, str]:
    boundary = f"----MossNano{uuid.uuid4().hex}"
    fields = [
        ("text", text.encode("utf-8")),
    ]
    chunks: list[bytes] = []
    for name, value in fields:
        chunks.extend(
            [
                f"--{boundary}\r\n".encode("ascii"),
                f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("ascii"),
                value,
                b"\r\n",
            ]
        )
    chunks.extend(
        [
            f"--{boundary}\r\n".encode("ascii"),
            f'Content-Disposition: form-data; name="prompt_audio"; filename="{filename}"\r\n'.encode("ascii"),
            f"Content-Type: {mime_type}\r\n\r\n".encode("ascii"),
            audio,
            b"\r\n",
            f"--{boundary}--\r\n".encode("ascii"),
        ]
    )
    return b"".join(chunks), f"multipart/form-data; boundary={boundary}"


def extract_audio_response(payload: bytes) -> bytes:
    try:
        result = json.loads(payload.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise ValueError("MOSS-TTS-Nano returned a non-JSON response") from exc
    encoded = result.get("audio_base64") if isinstance(result, dict) else None
    if not isinstance(encoded, str) or not encoded:
        message = result.get("error") if isinstance(result, dict) else None
        raise ValueError(str(message or "MOSS-TTS-Nano response did not contain audio_base64"))
    try:
        return base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise ValueError("MOSS-TTS-Nano returned invalid audio data") from exc


def is_port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as connection:
        connection.settimeout(0.5)
        return connection.connect_ex((host, port)) == 0


def get_health(url: str) -> dict[str, object] | None:
    try:
        with urlopen(f"{url.rstrip('/')}/health", timeout=2) as response:
            value = json.loads(response.read().decode("utf-8"))
        if isinstance(value, dict) and value.get("status") == "ok":
            return value
    except (OSError, ValueError, HTTPError, URLError):
        return None
    return None


def ensure_nano_server(repo: Path, upstream_url: str) -> subprocess.Popen[bytes] | None:
    if get_health(upstream_url):
        print(f"Using existing MOSS-TTS-Nano service at {upstream_url}")
        return None

    parsed = urlparse(upstream_url)
    host = parsed.hostname or "127.0.0.1"
    port = parsed.port or 18083
    if is_port_open(host, port):
        raise RuntimeError(f"Port {port} is already occupied by a service that is not MOSS-TTS-Nano")

    app_path = repo / "app_onnx.py"
    if not app_path.is_file():
        raise RuntimeError(f"MOSS-TTS-Nano app was not found: {app_path}")

    print("Launching the official MOSS-TTS-Nano ONNX app on CPU...")
    process = subprocess.Popen(
        [sys.executable, str(app_path), "--host", host, "--port", str(port), "--execution-provider", "cpu"],
        cwd=str(repo),
    )
    deadline = time.monotonic() + 900
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise RuntimeError(f"MOSS-TTS-Nano exited during startup (exit code {process.returncode})")
        if get_health(upstream_url):
            print(f"MOSS-TTS-Nano is ready at {upstream_url}")
            return process
        time.sleep(1)
    process.terminate()
    raise RuntimeError("Timed out waiting for the MOSS-TTS-Nano HTTP service on port 18083")


class MossNanoProxyHandler(BaseHTTPRequestHandler):
    server_version = "MossNanoStudioAdapter/1.0"

    def _send_json(self, status: int, payload: dict[str, str]) -> None:
        body = json.dumps(payload, ensure_ascii=True).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path.rstrip("/") != "/health":
            self._send_json(404, {"error": "Not found"})
            return
        self._send_json(200, {"status": "ok", "engine": "MOSS-TTS-Nano ONNX CPU"})

    def do_POST(self) -> None:
        if urlparse(self.path).path.rstrip("/") != "/v1/audio/speech":
            self._send_json(404, {"error": "Expected POST /v1/audio/speech"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            if content_length <= 0 or content_length > MAX_REQUEST_BYTES:
                raise ValueError("Request must be between 1 byte and 16 MB")
            request_payload = json.loads(self.rfile.read(content_length).decode("utf-8"))
            if not isinstance(request_payload, dict):
                raise ValueError("Request body must be a JSON object")
            text = request_payload.get("input") or request_payload.get("text")
            if not isinstance(text, str) or not text.strip():
                raise ValueError("input text is required")

            reference = request_payload.get("ref_audio") or request_payload.get("reference_audio")
            if not isinstance(reference, str) or not reference:
                raise ValueError("MOSS-TTS-Nano requires a custom reference audio file")
            audio, extension, mime_type = decode_reference_audio(reference)
            multipart_body, content_type = build_multipart(text, audio, f"reference.{extension}", mime_type)
            upstream_url = os.environ.get("MOSS_NANO_URL", "http://127.0.0.1:18083").rstrip("/")
            upstream_request = Request(
                f"{upstream_url}/api/generate",
                data=multipart_body,
                headers={"Content-Type": content_type, "Accept": "application/json"},
                method="POST",
            )
            with urlopen(upstream_request, timeout=UPSTREAM_TIMEOUT_SECONDS) as response:
                audio_output = extract_audio_response(response.read())
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(audio_output)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(audio_output)
        except HTTPError as exc:
            detail = exc.read(2048).decode("utf-8", errors="replace")
            self._send_json(502, {"error": f"MOSS-TTS-Nano HTTP {exc.code}: {detail[:500]}"})
        except (OSError, URLError, ValueError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            self._send_json(502, {"error": str(exc)})

    def log_message(self, format: str, *args: object) -> None:
        print(f"[MOSS adapter] {self.address_string()} {format % args}")


def main() -> int:
    repo_value = os.environ.get("MOSS_NANO_REPO", ".moss-tts-nano/source")
    repo = Path(repo_value).expanduser().resolve()
    upstream_url = os.environ.get("MOSS_NANO_URL", "http://127.0.0.1:18083")
    proxy_host = os.environ.get("MOSS_PROXY_HOST", "127.0.0.1")
    proxy_port = int(os.environ.get("MOSS_PROXY_PORT", "8003"))

    nano_process: subprocess.Popen[bytes] | None = None
    server: ThreadingHTTPServer | None = None
    try:
        nano_process = ensure_nano_server(repo, upstream_url)
        server = ThreadingHTTPServer((proxy_host, proxy_port), MossNanoProxyHandler)
        server.daemon_threads = True
        print(f"Studio-compatible MOSS endpoint: http://{proxy_host}:{proxy_port}/v1/audio/speech")
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping the MOSS adapter...")
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    finally:
        if server is not None:
            server.server_close()
        if nano_process is not None and nano_process.poll() is None:
            nano_process.terminate()
            try:
                nano_process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                nano_process.kill()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())