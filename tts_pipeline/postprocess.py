"""Stage 5 - Stitching, dynamic silence padding, loudness normalization.

* 350 ms between sentences of the same paragraph, 900 ms between paragraphs
  (clips are edge-trimmed in Stage 3, so the gaps are exact).
* Two-pass ffmpeg `loudnorm` (EBU R128) to -16 LUFS integrated, -1.5 dBTP.
* Exports voiceover.wav (48 kHz / 24-bit) + voiceover.mp3 (320 kbps),
  timeline.json (per-sentence start/end), and per-paragraph scene WAVs.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf


def _ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if not exe:
        raise RuntimeError("ffmpeg not found on PATH (needed for loudness normalization)")
    return exe


def measure_loudness(path: Path) -> dict[str, Any]:
    proc = subprocess.run(
        [_ffmpeg(), "-hide_banner", "-nostats", "-i", str(path),
         "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="replace", check=False,
    )
    blocks = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr)
    if not blocks:
        raise RuntimeError(f"loudnorm measurement failed: {proc.stderr[-400:]}")
    return json.loads(blocks[-1])


def loudnorm(src: Path, dst: Path, target_lufs: float, true_peak: float, sample_rate: int, extra: list[str]) -> dict[str, Any]:
    """Two-pass loudnorm: measure, then apply with linear=true for transparent gain."""
    m = measure_loudness(src)
    af = (
        f"loudnorm=I={target_lufs}:TP={true_peak}:LRA=11"
        f":measured_I={m['input_i']}:measured_TP={m['input_tp']}"
        f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
        f":offset={m['target_offset']}:linear=true:print_format=json"
    )
    proc = subprocess.run(
        [_ffmpeg(), "-hide_banner", "-nostats", "-y", "-i", str(src), "-af", af,
         "-ar", str(sample_rate), "-ac", "1", *extra, str(dst)],
        capture_output=True, text=True, encoding="utf-8", errors="replace", check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg loudnorm failed: {proc.stderr[-400:]}")
    blocks = re.findall(r"\{[^{}]*\"output_i\"[^{}]*\}", proc.stderr)
    return json.loads(blocks[-1]) if blocks else {}


def stitch(
    manifest: dict[str, Any],
    out_dir: Path,
    sentence_gap_ms: int = 350,
    paragraph_gap_ms: int = 900,
    target_lufs: float = -16.0,
    true_peak: float = -1.5,
    export_mp3: bool = True,
    export_scene_wavs: bool = True,
) -> dict[str, Any]:
    sentences = manifest["sentences"]
    missing = [s["sentence_id"] for s in sentences if not (out_dir / s["audio_path"]).exists()]
    if missing:
        raise RuntimeError(f"cannot stitch, {len(missing)} clips missing (e.g. {missing[:5]})")

    sr = sf.info(str(out_dir / sentences[0]["audio_path"])).samplerate
    chunks: list[np.ndarray] = []
    timeline: list[dict[str, Any]] = []
    scenes: dict[str, list[np.ndarray]] = {}
    cursor = 0
    prev_par = None

    for s in sentences:
        audio, file_sr = sf.read(str(out_dir / s["audio_path"]), dtype="float32", always_2d=False)
        if file_sr != sr:
            raise RuntimeError(f"{s['sentence_id']} sample rate {file_sr} != {sr}")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if prev_par is not None:
            gap = np.zeros(int(sr * (paragraph_gap_ms if s["paragraph_id"] != prev_par else sentence_gap_ms) / 1000), np.float32)
            chunks.append(gap)
            cursor += len(gap)
            if s["paragraph_id"] == prev_par:
                scenes[s["paragraph_id"]].append(gap)
        timeline.append({
            "sentence_id": s["sentence_id"], "paragraph_id": s["paragraph_id"], "scene_id": s.get("scene_id"),
            "start_sec": round(cursor / sr, 3), "end_sec": round((cursor + len(audio)) / sr, 3),
            "text": s["raw_text"],
        })
        chunks.append(audio)
        scenes.setdefault(s["paragraph_id"], []).append(audio)
        cursor += len(audio)
        prev_par = s["paragraph_id"]

    raw_path = out_dir / "voiceover.raw.wav"
    sf.write(str(raw_path), np.concatenate(chunks), sr, subtype="FLOAT")

    wav_path = out_dir / "voiceover.wav"
    stats = loudnorm(raw_path, wav_path, target_lufs, true_peak, sr, ["-c:a", "pcm_s24le"])
    result: dict[str, Any] = {
        "wav": str(wav_path),
        "duration_sec": round(cursor / sr, 3),
        "sample_rate": sr,
        "loudness": {k: stats.get(k) for k in ("input_i", "output_i", "output_tp", "output_lra")},
    }
    if export_mp3:
        mp3_path = out_dir / "voiceover.mp3"
        subprocess.run([_ffmpeg(), "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
                        "-c:a", "libmp3lame", "-b:a", "320k", str(mp3_path)], check=True)
        result["mp3"] = str(mp3_path)

    if export_scene_wavs:
        # Same linear gain as the full track so scenes match the master loudness.
        gain_db = float(stats.get("output_i", target_lufs)) - float(stats.get("input_i", target_lufs))
        gain = 10 ** (gain_db / 20)
        scene_dir = out_dir / "scenes"
        scene_dir.mkdir(exist_ok=True)
        for pid, parts in scenes.items():
            sf.write(str(scene_dir / f"{pid}.wav"), np.clip(np.concatenate(parts) * gain, -1, 1), sr, subtype="PCM_24")
        result["scene_dir"] = str(scene_dir)
        result["scene_gain_db"] = round(gain_db, 2)

    (out_dir / "timeline.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2), encoding="utf-8")
    raw_path.unlink(missing_ok=True)
    return result
