#!/usr/bin/env python3
"""Audit all 60 locked KJ Formosa cues using locally cached openai/whisper-large-v3-turbo
to detect any gibberish, hallucinations, skipped words, or abnormal durations.
"""

from __future__ import annotations

import difflib
import hashlib
import json
import re
import sys
from pathlib import Path

sys.path = [p for p in sys.path if p not in ("", ".")]

import librosa
import torch
from transformers import AutoModelForSpeechSeq2Seq, AutoProcessor, pipeline

ROOT = Path(__file__).resolve().parents[1]
VOICE_ID = "bm-8c8b18d3ceefbb06"
ANCHOR_NAME = "cue-c1-p0-bc28056a4bdb6f7f.wav"
CUES_JSON = ROOT / "src" / "remotion" / "npca-cues.json"
OUT_CUES_DIR = ROOT / "out" / "kj-formosa-locked-cues"


def normalize_en_us(text: str) -> str:
    text = re.sub(r"\bNPCA\b", "N P C A", text)
    text = re.sub(r"\bWi-Fi 8\b", "Wi-Fi eight", text, flags=re.IGNORECASE)
    text = re.sub(r"\bMHz\b", "megahertz", text)
    text = re.sub(r"\bms\b", "milliseconds", text)
    return text


def canon(text: str) -> str:
    text = text.lower()
    replacements = {
        "wi-fi": "wifi",
        "wi fi": "wifi",
        "n p c a": "npca",
        "n.p.c.a.": "npca",
        "2": "two",
        "3": "three",
        "7": "seven",
        "8": "eight",
        "20": "twenty",
        "49": "forty nine",
        "80": "eighty",
        "100": "one hundred",
        "160": "one hundred sixty",
        "milliseconds": "milliseconds",
        "megahertz": "megahertz",
    }
    for k, v in replacements.items():
        text = re.sub(rf"\b{re.escape(k)}\b", v, text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def word_similarity(expected: str, got: str) -> float:
    ew = canon(expected).split()
    gw = canon(got).split()
    if not ew:
        return 1.0
    return difflib.SequenceMatcher(None, ew, gw).ratio()


def main() -> int:
    model_id = "openai/whisper-large-v3-turbo"
    device = "cpu"
    dtype = torch.float32
    print(f"[audit] loading {model_id} on {device} (local_files_only=True)...", flush=True)
    model = AutoModelForSpeechSeq2Seq.from_pretrained(
        model_id, dtype=dtype, local_files_only=True
    )
    processor = AutoProcessor.from_pretrained(model_id, local_files_only=True)
    asr = pipeline(
        "automatic-speech-recognition",
        model=model,
        tokenizer=processor.tokenizer,
        feature_extractor=processor.feature_extractor,
        device=device,
    )

    chapters = json.loads(CUES_JSON.read_text(encoding="utf-8"))
    flagged = []

    for ch_idx, cues in enumerate(chapters):
        for part_idx, cue in enumerate(cues):
            raw_text = cue["text"]
            spoken = normalize_en_us(raw_text)
            key = hashlib.sha256(
                f"{VOICE_ID}|locked-v1|{ANCHOR_NAME}|{spoken}".encode("utf-8")
            ).hexdigest()[:16]
            wav_path = OUT_CUES_DIR / f"cue-c{ch_idx}-p{part_idx}-{key}.wav"
            audio, sr = librosa.load(str(wav_path), sr=16000, mono=True)
            dur = len(audio) / sr
            res = asr(
                {"array": audio, "sampling_rate": 16000},
                generate_kwargs={"language": "en", "task": "transcribe"},
            )
            transcript = res["text"].strip()
            sim = word_similarity(raw_text, transcript)
            words = len(canon(raw_text).split())
            sec_per_word = dur / max(1, words)
            t_sec = ch_idx * 30 + cue["startMs"] / 1000.0
            status = "OK"
            if sim < 0.80 or sec_per_word > 0.55:
                status = "BAD"
                flagged.append((ch_idx, part_idx, t_sec, dur, sim, raw_text, transcript, wav_path.name))
            print(
                f"[{status:3s}] t={t_sec:5.1f}s Ch{ch_idx+1:02d}.{part_idx+1} dur={dur:.2f}s sim={sim:.2f} | EXP: {raw_text} || GOT: {transcript}",
                flush=True,
            )

    print(f"\n=== FLAGGED CUES: {len(flagged)} / 60 ===", flush=True)
    for item in flagged:
        print(f"  t={item[2]:5.1f}s Ch{item[0]+1}.{item[1]+1} dur={item[3]:.2f}s sim={item[4]:.2f} | EXP: {item[5]} || GOT: {item[6]}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
