#!/usr/bin/env python3
"""Synthesize all 60 Wi-Fi 8 NPCA American-English cues using KJ Formosa (OpenFormosa)
with strict ECAPA-TDNN speaker-identity locking across every sentence, then mix with
Lo-fi background music from bgmusic/danyvin-lofi-chill-638526.mp3.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

# Avoid local ./coverage directory shadowing stdlib/site-packages coverage via numba/librosa
sys.path = [p for p in sys.path if p not in ("", ".")]

import torch
import torch.nn.functional as F
from bluemagpie.centroid import extract_speaker_centroid

ROOT = Path(__file__).resolve().parents[1]
TTS_URL = os.environ.get("BLUEMAGPIE_URL", "http://127.0.0.1:8001/v1/tts")
HEALTH_URL = os.environ.get("BLUEMAGPIE_HEALTH_URL", "http://127.0.0.1:8001/health")

VOICE_ID = "bm-8c8b18d3ceefbb06"
REF_PT = ROOT / "voice-samples" / "bluemagpie" / f"{VOICE_ID}.pt"
ANCHOR_WAV = ROOT / "out" / "kj-formosa-cues" / "cue-c1-p0-bc28056a4bdb6f7f.wav"
ANCHOR_TEXT = "Start with the highway on the left of this board."
CUES_JSON = ROOT / "src" / "remotion" / "npca-cues.json"
BGM_MP3 = ROOT / "bgmusic" / "danyvin-lofi-chill-638526.mp3"

OUT_CUES_DIR = ROOT / "out" / "kj-formosa-locked-cues"
OUT_CUES_DIR.mkdir(parents=True, exist_ok=True)
(ROOT / "public" / "wifi8-demo" / "tutorial").mkdir(parents=True, exist_ok=True)

MIN_SIM_REF = 0.45
MIN_SIM_ANCHOR = 0.56
MAX_ATTEMPTS = 6


def wait_for_server(timeout_sec: int = 90) -> None:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(HEALTH_URL, timeout=3) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if data.get("ok") and data.get("model_loaded"):
                    print(
                        f"[server] ready on {data.get('device_name') or data.get('device')}",
                        flush=True,
                    )
                    return
        except Exception:
            pass
        time.sleep(1.5)
    raise RuntimeError("BlueMagpie-TTS server did not become ready in time")


def ffprobe_duration(path: Path) -> float:
    proc = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(proc.stdout.strip())


def run_ffmpeg(*args: str) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", *args], check=True)


def normalize_en_us(text: str) -> str:
    text = re.sub(r"\bNPCA\b", "N P C A", text)
    text = re.sub(r"\bWi-Fi 8\b", "Wi-Fi eight", text, flags=re.IGNORECASE)
    text = re.sub(r"\bMHz\b", "megahertz", text)
    text = re.sub(r"\bms\b", "milliseconds", text)
    return text


def synthesize_one(payload: dict) -> bytes:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        TTS_URL,
        data=data,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=180) as resp:
        wav = resp.read()
    if wav[:4] != b"RIFF":
        raise RuntimeError("Invalid WAV returned from BlueMagpie server")
    return wav


def score_speaker(wav_path: Path, ref_emb: torch.Tensor, anchor_emb: torch.Tensor) -> tuple[float, float]:
    emb = extract_speaker_centroid([str(wav_path)], device="cpu").float().reshape(-1)
    sim_ref = F.cosine_similarity(ref_emb.unsqueeze(0), emb.unsqueeze(0)).item()
    sim_anchor = F.cosine_similarity(anchor_emb.unsqueeze(0), emb.unsqueeze(0)).item()
    return sim_ref, sim_anchor


def main() -> int:
    wait_for_server()

    if not REF_PT.exists():
        raise FileNotFoundError(f"Missing KJ Formosa centroid: {REF_PT}")
    if not ANCHOR_WAV.exists():
        raise FileNotFoundError(f"Missing English anchor clip: {ANCHOR_WAV}")
    if not BGM_MP3.exists():
        raise FileNotFoundError(f"Missing Lo-fi BGM: {BGM_MP3}")

    ref_emb = torch.load(str(REF_PT), map_location="cpu", weights_only=True).float().reshape(-1)
    anchor_emb = extract_speaker_centroid([str(ANCHOR_WAV)], device="cpu").float().reshape(-1)
    anchor_ref_sim = F.cosine_similarity(ref_emb.unsqueeze(0), anchor_emb.unsqueeze(0)).item()
    print(f"[anchor] {ANCHOR_WAV.name} sim_to_ref={anchor_ref_sim:.3f}", flush=True)

    chapters = json.loads(CUES_JSON.read_text(encoding="utf-8"))
    total_cues = sum(len(c) for c in chapters)
    done = 0

    stem = ROOT / "out" / "Wifi8_NPCA_KJ_Formosa"
    chapter_tracks: list[str] = []
    all_ref_sims: list[float] = []
    all_anchor_sims: list[float] = []

    base_seed = 20261221
    cfg_schedule = [2.2, 2.4, 2.0, 2.6, 2.3, 2.1]

    for ch_idx, cues in enumerate(chapters):
        sources: list[str] = []
        filters: list[str] = []

        for part_idx, cue in enumerate(cues):
            raw_text = cue["text"]
            spoken = normalize_en_us(raw_text)
            key = hashlib.sha256(
                f"{VOICE_ID}|locked-v1|{ANCHOR_WAV.name}|{spoken}".encode("utf-8")
            ).hexdigest()[:16]
            out_wav = OUT_CUES_DIR / f"cue-c{ch_idx}-p{part_idx}-{key}.wav"
            meta_json = OUT_CUES_DIR / f"cue-c{ch_idx}-p{part_idx}-{key}.json"

            # Reuse verified cache if already synthesized and saved with its best take
            cached_ok = False
            if out_wav.exists() and meta_json.exists():
                meta = json.loads(meta_json.read_text(encoding="utf-8"))
                if 1.2 <= meta.get("duration", 0) <= 7.5 and meta.get("sim_ref", 0) >= 0.40:
                    dur = meta["duration"]
                    sim_ref = meta["sim_ref"]
                    sim_anchor = meta["sim_anchor"]
                    cached_ok = True

            if not cached_ok:
                best_score = -1.0
                best_bytes: bytes | None = None
                best_meta = {"duration": 0.0, "sim_ref": 0.0, "sim_anchor": 0.0}
                tmp_wav = OUT_CUES_DIR / f"_tmp_c{ch_idx}_p{part_idx}.wav"

                for attempt in range(MAX_ATTEMPTS):
                    attempt_text = spoken if attempt < 3 else spoken.replace(", ", " ")
                    payload = {
                        "input": attempt_text,
                        "voice": VOICE_ID,
                        "voice_mode": "prompt",
                        "prompt_wav_path": str(ANCHOR_WAV.resolve()),
                        "prompt_text": ANCHOR_TEXT,
                        "include_reference_wav": True,
                        "cfg_value": cfg_schedule[attempt % len(cfg_schedule)],
                        "inference_timesteps": 10,
                        "speed": 1.0,
                        "seed": base_seed + attempt * 131,
                    }
                    wav_bytes = synthesize_one(payload)
                    tmp_wav.write_bytes(wav_bytes)
                    cand_dur = ffprobe_duration(tmp_wav)
                    if not (1.2 <= cand_dur <= 7.5):
                        print(
                            f"  [retry {attempt+1}] Ch{ch_idx+1}.{part_idx+1} bad dur={cand_dur:.2f}s",
                            flush=True,
                        )
                        continue
                    cand_ref, cand_anchor = score_speaker(tmp_wav, ref_emb, anchor_emb)
                    combined = 0.45 * cand_ref + 0.55 * cand_anchor
                    if combined > best_score:
                        best_score = combined
                        best_bytes = wav_bytes
                        best_meta = {
                            "duration": round(cand_dur, 3),
                            "sim_ref": round(cand_ref, 4),
                            "sim_anchor": round(cand_anchor, 4),
                        }
                    if cand_ref >= MIN_SIM_REF and cand_anchor >= MIN_SIM_ANCHOR:
                        break
                    print(
                        f"  [retry {attempt+1}] Ch{ch_idx+1}.{part_idx+1} sim_ref={cand_ref:.3f} sim_anchor={cand_anchor:.3f}",
                        flush=True,
                    )

                tmp_wav.unlink(missing_ok=True)
                if best_bytes is None:
                    raise RuntimeError(f"Failed to synthesize valid audio for Ch{ch_idx+1}.{part_idx+1}: {raw_text}")
                out_wav.write_bytes(best_bytes)
                meta_json.write_text(json.dumps(best_meta, indent=2), encoding="utf-8")
                dur = best_meta["duration"]
                sim_ref = best_meta["sim_ref"]
                sim_anchor = best_meta["sim_anchor"]

            all_ref_sims.append(sim_ref)
            all_anchor_sims.append(sim_anchor)

            next_start_ms = cues[part_idx + 1]["startMs"] if part_idx + 1 < len(cues) else 29900
            max_slot_sec = max(1.8, (next_start_ms - cue["startMs"] - 140) / 1000.0)
            target_sec = max(1.6, min(max_slot_sec, (cue["endMs"] - cue["startMs"] - 120) / 1000.0))

            tempo = 1.0
            if dur > max_slot_sec:
                tempo = min(1.38, dur / max_slot_sec)
            elif dur > target_sec:
                tempo = min(1.18, dur / target_sec)

            sources.extend(["-i", str(out_wav)])
            atempo = f"atempo={tempo:.4f}," if abs(tempo - 1.0) > 0.01 else ""
            fade_out_st = max(0.0, dur / tempo - 0.02)
            filters.append(
                f"[{part_idx}:a]{atempo}aresample=48000,afade=in:d=0.01,"
                f"afade=out:st={fade_out_st:.3f}:d=0.015,adelay={cue['startMs']}:all=1[v{part_idx}]"
            )

            done += 1
            print(
                f"[{done:02d}/{total_cues}] Ch{ch_idx+1}.{part_idx+1} "
                f"dur={dur:.2f}s tempo={tempo:.2f} ref={sim_ref:.3f} anchor={sim_anchor:.3f}: {raw_text}",
                flush=True,
            )

        track_path = Path(f"{stem}-chapter-{ch_idx}.wav")
        mix_inputs = "".join(f"[v{i}]" for i in range(len(cues)))
        filters.append(
            f"{mix_inputs}amix=inputs={len(cues)}:normalize=0,"
            f"loudnorm=I=-16:TP=-2:LRA=8,aresample=48000,"
            f"apad=whole_len=1440000,atrim=end_sample=1440000,asetpts=N/SR/TB"
        )
        run_ffmpeg(*sources, "-filter_complex", ";".join(filters), "-ar", "48000", "-ac", "2", str(track_path))
        chapter_tracks.extend(["-i", str(track_path)])
        print(f"==> Chapter {ch_idx+1}/10 mixed: {track_path.name}", flush=True)

    voice_m4a = Path(f"{stem}_voice.m4a")
    run_ffmpeg(
        *chapter_tracks,
        "-filter_complex",
        f"concat=n={len(chapters)}:v=0:a=1",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        str(voice_m4a),
    )

    mix_filter = ";".join(
        [
            "[1:a]aresample=48000,asplit=3[first][second][third]",
            "[first][second]acrossfade=d=3:c1=qsin:c2=qsin[loop]",
            "[loop][third]acrossfade=d=3:c1=qsin:c2=qsin,atrim=duration=300,"
            "loudnorm=I=-28:TP=-5:LRA=7,aresample=48000,afade=in:d=2,afade=out:st=295:d=5[bed]",
            "[0:a]asplit[voice][trigger]",
            "[bed][trigger]sidechaincompress=threshold=0.035:ratio=3:attack=20:release=550[bg]",
            "[voice][bg]amix=inputs=2:duration=first:normalize=0,"
            "alimiter=limit=0.85:level=false:latency=true[mix]",
        ]
    )
    final_mix = ROOT / "public" / "wifi8-demo" / "tutorial" / "kj-formosa-mix.m4a"
    run_ffmpeg(
        "-i",
        str(voice_m4a),
        "-i",
        str(BGM_MP3),
        "-filter_complex",
        mix_filter,
        "-map",
        "[mix]",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        "-t",
        "300",
        str(final_mix),
    )

    print(
        f"==> LOCKED VOICE SUMMARY: "
        f"sim_to_ref min={min(all_ref_sims):.3f} avg={sum(all_ref_sims)/len(all_ref_sims):.3f} | "
        f"sim_to_anchor min={min(all_anchor_sims):.3f} avg={sum(all_anchor_sims)/len(all_anchor_sims):.3f}",
        flush=True,
    )
    print(f"==> Final voice + lofi mix ready: {final_mix}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
