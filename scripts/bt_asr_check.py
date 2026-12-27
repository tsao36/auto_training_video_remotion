"""ASR QA for the Bluetooth Classic vs LE narration clips.

Transcribes public/bluetooth-classic-le/<lang>/vo/*.wav with the locally cached
openai/whisper-large-v3-turbo and flags clips whose transcript diverges from the
expected text (repetition, babble, truncation) or whose speech rate is abnormal.

Usage: .venv312/Scripts/python.exe scripts/bt_asr_check.py [--lang zh|en] [prefix]
Writes public/bluetooth-classic-le/<lang>/vo/asr-report.json
"""
from __future__ import annotations

import difflib
import json
import os
import re
import sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")

import numpy as np
import soundfile as sf
import torch
from transformers import pipeline

ROOT = Path.cwd()
args = sys.argv[1:]
LANG = "zh"
if "--lang" in args:
    i = args.index("--lang")
    LANG = args[i + 1]
    del args[i : i + 2]
VO = ROOT / "public" / "bluetooth-classic-le" / LANG / "vo"
manifest = json.loads((VO / "manifest.json").read_text(encoding="utf-8"))
prefix = args[0] if args else ""

device = "xpu" if hasattr(torch, "xpu") and torch.xpu.is_available() else "cpu"
asr = pipeline(
    "automatic-speech-recognition",
    model="openai/whisper-large-v3-turbo",
    device=device,
    torch_dtype=torch.float16 if device != "cpu" else torch.float32,
)

DIGITS = {"0": "零", "1": "一", "2": "二", "3": "三", "4": "四", "5": "五", "6": "六", "7": "七", "8": "八", "9": "九"}


def norm(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[\s，。、；：？！,.;:?!「」（）()\-/·'\"]", "", text)
    return text


def cjk_only(text: str) -> str:
    return "".join(ch for ch in text if "\u4e00" <= ch <= "\u9fff")


report = {}
flagged = 0
for clip_id in sorted(manifest):
    if ("," in prefix and clip_id not in prefix.split(",")) or ("," not in prefix and not clip_id.startswith(prefix)):
        continue
    entry = manifest[clip_id]
    audio, sr = sf.read(VO / f"{clip_id}.wav", dtype="float32")
    if audio.ndim > 1:
        audio = audio.mean(axis=1)
    if sr != 16000:
        idx = np.linspace(0, len(audio) - 1, int(len(audio) * 16000 / sr))
        audio = np.interp(idx, np.arange(len(audio)), audio).astype(np.float32)
    out = asr(
        {"array": audio, "sampling_rate": 16000},
        generate_kwargs={"language": LANG, "task": "transcribe"},
        return_timestamps=True,
    )
    hyp = out["text"].strip()
    expected = entry["spoken"]
    # Compare CJK characters only (Whisper may emit simplified chars / digits for numbers);
    # the ratio of transcript CJK length to expected is the key repetition/babble signal.
    if LANG == "en":
        # Word-level comparison; numbers may come back as digits, so similarity is lenient.
        words = lambda t: re.findall(r"[a-z0-9]+", t.lower())
        exp_w, hyp_w = words(expected), words(hyp)
        sim = difflib.SequenceMatcher(None, exp_w, hyp_w).ratio()
        length_ratio = len(hyp_w) / max(len(exp_w), 1)
        rate = len(exp_w) / max(entry["durationSec"], 0.1)  # words per second
        flag = length_ratio > 1.3 or length_ratio < 0.7 or sim < 0.6 or rate < 2.0
    else:
        exp_cjk, hyp_cjk = cjk_only(expected), cjk_only(hyp)
        sim = difflib.SequenceMatcher(None, norm(expected), norm(hyp)).ratio()
        length_ratio = (len(hyp_cjk) / len(exp_cjk)) if exp_cjk else 1.0
        rate = len(norm(expected)) / max(entry["durationSec"], 0.1)
        flag = length_ratio > 1.35 or length_ratio < 0.65 or rate < 2.6 or sim < 0.45
    flagged += int(flag)
    report[clip_id] = {
        "expected": expected,
        "transcript": hyp,
        "similarity": round(sim, 3),
        "cjkLengthRatio": round(length_ratio, 2),
        "charsPerSec": round(rate, 2),
        "durationSec": entry["durationSec"],
        "flag": flag,
    }
    print(f"{'FLAG' if flag else 'ok  '} {clip_id} sim={sim:.2f} len={length_ratio:.2f} rate={rate:.1f} | {hyp}")

existing = VO / "asr-report.json"
merged = json.loads(existing.read_text(encoding="utf-8")) if existing.exists() else {}
merged.update(report)
existing.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"checked={len(report)} flagged={flagged} device={device}")
