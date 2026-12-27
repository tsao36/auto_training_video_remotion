import base64
import http.client
import json
import threading
import unittest
from email import policy
from email.parser import BytesParser
from unittest.mock import patch
from http.server import ThreadingHTTPServer

from scripts.moss_tts_nano_proxy import (
    MossNanoProxyHandler,
    build_multipart,
    decode_reference_audio,
    extract_audio_response,
)


class MossNanoProxyTests(unittest.TestCase):
    def test_decodes_wav_data_url(self):
        audio = b"RIFF-test-wave"
        data_url = "data:audio/wav;base64," + base64.b64encode(audio).decode("ascii")

        decoded, extension, mime_type = decode_reference_audio(data_url)

        self.assertEqual(decoded, audio)
        self.assertEqual(extension, "wav")
        self.assertEqual(mime_type, "audio/wav")

    def test_builds_nano_multipart_contract(self):
        body, content_type = build_multipart("測試句", b"reference-bytes", "reference.wav", "audio/wav")
        message = BytesParser(policy=policy.default).parsebytes(
            f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("ascii") + body
        )
        parts = {part.get_param("name", header="content-disposition"): part for part in message.iter_parts()}

        self.assertEqual(parts["text"].get_payload(decode=True).decode("utf-8"), "測試句")
        self.assertEqual(parts["prompt_audio"].get_filename(), "reference.wav")
        self.assertEqual(parts["prompt_audio"].get_payload(decode=True), b"reference-bytes")

    def test_extracts_wav_from_nano_response(self):
        audio = b"RIFF-generated-wave"
        payload = ("{\"audio_base64\":\"" + base64.b64encode(audio).decode("ascii") + "\"}").encode("utf-8")

        self.assertEqual(extract_audio_response(payload), audio)

    def test_http_route_forwards_studio_payload_to_nano(self):
        audio = b"RIFF-generated-wave"
        upstream_body = json.dumps({"audio_base64": base64.b64encode(audio).decode("ascii")}).encode("utf-8")
        server = ThreadingHTTPServer(("127.0.0.1", 0), MossNanoProxyHandler)
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()
        try:
            reference = "data:audio/wav;base64," + base64.b64encode(b"reference-wave").decode("ascii")
            request_payload = json.dumps({"input": "Test speech", "ref_audio": reference}).encode("utf-8")
            with patch("scripts.moss_tts_nano_proxy.urlopen") as mocked_upstream:
                mocked_upstream.return_value.__enter__.return_value.read.return_value = upstream_body
                connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=5)
                connection.request(
                    "POST",
                    "/v1/audio/speech",
                    body=request_payload,
                    headers={"Content-Type": "application/json"},
                )
                response = connection.getresponse()
                response_audio = response.read()
                connection.close()

            self.assertEqual(response.status, 200)
            self.assertEqual(response_audio, audio)
            upstream_request = mocked_upstream.call_args.args[0]
            self.assertEqual(upstream_request.full_url, "http://127.0.0.1:18083/api/generate")
            self.assertIn(b'name="prompt_audio"', upstream_request.data)
        finally:
            server.shutdown()
            server.server_close()
            server_thread.join(timeout=5)


if __name__ == "__main__":
    unittest.main()