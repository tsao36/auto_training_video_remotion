"""Stage 4 - Automated ASR quality control.

Transcribes every generated sentence clip with MediaTek-Research/Breeze-ASR-25
(Whisper-large-v2 fine-tuned for Taiwanese Mandarin + code-switching) through
transformers, falling back to faster-whisper if Breeze cannot be loaded.

CER is computed against `normalized_text`. The ASR transcript is passed through the
SAME Stage-1 normalizer (numbers, acronyms, pronunciation map) first, so "35.8%"
heard back is compared as "百分之三十五點八", and a 破音字 respelling such as
重播 -> 蟲播 is not counted as an error.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf

from preprocess import normalize_text

_KEEP = re.compile(r"[0-9a-z" + chr(0x3400) + "-" + chr(0x9FFF) + chr(0xF900) + "-" + chr(0xFAFF) + "]")


def canonical(text: str) -> str:
    """Lowercase, keep only CJK + alphanumerics (spaces/punctuation do not count)."""
    return "".join(_KEEP.findall(text.lower()))


def levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if not a:
        return len(b)
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def cer(reference: str, hypothesis: str) -> float:
    ref, hyp = canonical(reference), canonical(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    return levenshtein(ref, hyp) / len(ref)


class AsrChecker:
    def __init__(self, model_id: str = "MediaTek-Research/Breeze-ASR-25", device: str = "auto",
                 fallback_model: str = "large-v3", language: str = "zh"):
        self.model_id = model_id
        self.device = device
        self.fallback_model = fallback_model
        self.language = language
        self.backend: str | None = None
        self._pipe = None
        self._fw = None

    def load(self) -> None:
        if self.backend:
            return
        try:
            import torch
            from transformers import pipeline

            from synthesizer import resolve_device

            dev = resolve_device(self.device)
            dtype = torch.float16 if dev in ("cuda", "xpu") else torch.float32
            print(f"[qa] loading {self.model_id} on {dev}", flush=True)
            self._pipe = pipeline("automatic-speech-recognition", model=self.model_id, device=dev, dtype=dtype)
            self.backend = f"breeze:{self.model_id}"
            return
        except Exception as exc:  # noqa: BLE001 - fall back on any load failure
            print(f"[qa] Breeze-ASR-25 unavailable ({exc}); trying faster-whisper", file=sys.stderr)
        try:
            from faster_whisper import WhisperModel

            self._fw = WhisperModel(self.fallback_model, device="cpu", compute_type="int8")
            self.backend = f"faster-whisper:{self.fallback_model}"
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(
                "No ASR backend available. Install faster-whisper (pip install faster-whisper) "
                f"or make Breeze-ASR-25 downloadable. Last error: {exc}"
            ) from exc

    def unload(self) -> None:
        import gc

        self._pipe = None
        self._fw = None
        self.backend = None
        gc.collect()

    def transcribe(self, wav_path: Path) -> str:
        self.load()
        audio, sr = sf.read(str(wav_path), dtype="float32", always_2d=False)
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != 16000:
            # Linear resample is adequate for ASR scoring.
            n = int(round(len(audio) * 16000 / sr))
            audio = np.interp(np.linspace(0, len(audio) - 1, n), np.arange(len(audio)), audio).astype(np.float32)
        if self._pipe is not None:
            out = self._pipe(
                {"raw": audio, "sampling_rate": 16000},
                generate_kwargs={"language": self.language, "task": "transcribe"},
            )
            return str(out.get("text", "")).strip()
        segments, _ = self._fw.transcribe(audio, language=self.language, beam_size=5)
        return "".join(seg.text for seg in segments).strip()


def check_sentences(
    manifest: dict[str, Any],
    out_dir: Path,
    checker: AsrChecker,
    pronunciation_map: dict[str, str],
    threshold: float,
    only_ids: set[str] | None = None,
) -> list[str]:
    """Scores clips in place on the manifest; returns sentence_ids over the threshold."""
    flagged = []
    for s in manifest["sentences"]:
        if only_ids is not None and s["sentence_id"] not in only_ids:
            continue
        wav = out_dir / s["audio_path"]
        if not wav.exists():
            continue
        hyp_raw = checker.transcribe(wav)
        hyp = normalize_text(hyp_raw, pronunciation_map)
        score = cer(s["normalized_text"], hyp)
        s["asr_text"] = hyp_raw
        s["cer"] = round(score, 4)
        s["qa_backend"] = checker.backend
        s["qa_flagged"] = score > threshold
        mark = "FLAG" if s["qa_flagged"] else "ok  "
        print(f"[qa] {mark} {s['sentence_id']} CER={score:.3f}  {hyp_raw}", flush=True)
        if s["qa_flagged"]:
            flagged.append(s["sentence_id"])
    return flagged
