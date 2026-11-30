"""Stage 3 - OpenFormosa/BlueMagpie-TTS inference (non-streaming, offline batch).

Voice conditioning modes (config `voice.mode`):
  * reference_wav : documented zero-shot timbre clone from a clean 3-10 s clip.
                    No transcript needed (BlueMagpie README "speaker-reference-audio-only").
  * prompt        : reference clip + its exact transcript (`reference_text`).
                    Uses the inherited VoxCPM `prompt_wav_path` / `prompt_text`
                    continuation path - undocumented in BlueMagpie, so treat as experimental.
  * centroid      : bundled speaker centroid by name (e.g. hung_yi_lee) or a .pt file.

Stability:
  * retry_badcase=True (model-side: regenerates when audio/text length ratio explodes)
  * Fixed seed per sentence (torch/numpy/random + XPU/CUDA) -> consistent pacing & tone.
  * Pipeline-side checks for clipping / too-short / near-silent output; a failed clip
    is regenerated with seed+attempt so the retry is deterministic but not identical.
"""

from __future__ import annotations

import os
import random
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import soundfile as sf


@dataclass
class SynthConfig:
    model_dir: str | None
    device: str = "auto"
    cfg_value: float = 2.8
    inference_timesteps: int = 9
    seed: int = 1234
    retry_badcase: bool = True
    retry_badcase_max_times: int = 3
    max_len: int = 2000
    voice_mode: str = "centroid"
    speaker: str = "hung_yi_lee"
    reference_wav: str | None = None
    reference_text: str = ""
    trim_silence_db: float = -45.0
    trim_keep_ms: int = 40
    max_quality_retries: int = 2

    def signature(self) -> str:
        """Everything that changes the audio; used to invalidate the cache."""
        ref = ""
        if self.reference_wav and Path(self.reference_wav).exists():
            st = Path(self.reference_wav).stat()
            ref = f"{Path(self.reference_wav).name}:{st.st_size}:{int(st.st_mtime)}"
        return (
            f"bm|cfg={self.cfg_value}|ts={self.inference_timesteps}|seed={self.seed}"
            f"|mode={self.voice_mode}|spk={self.speaker}|ref={ref}|reftext={self.reference_text}"
        )


def resolve_device(requested: str = "auto") -> str:
    import torch

    if requested and requested != "auto":
        return requested
    if torch.cuda.is_available():
        return "cuda"
    if hasattr(torch, "xpu") and torch.xpu.is_available():
        return "xpu"
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def _patch_xpu_support() -> None:
    """BlueMagpie/VoxCPM device resolution does not know Intel XPU; allow it."""
    import torch
    import bluemagpie.model as bm_model
    import bluemagpie._vendor.voxcpm.model.utils as vox_utils

    orig = vox_utils.resolve_runtime_device
    if getattr(orig, "_xpu_patched", False):
        return

    def _resolve(device: str | None, configured_device: str = "cuda") -> str:
        explicit = None if device is None else device.strip().lower()
        if explicit and explicit.startswith("xpu"):
            if not (hasattr(torch, "xpu") and torch.xpu.is_available()):
                raise ValueError("Requested XPU, but Intel XPU is not available.")
            return explicit
        return orig(device, configured_device)

    _resolve._xpu_patched = True  # type: ignore[attr-defined]
    vox_utils.resolve_runtime_device = _resolve
    bm_model.resolve_runtime_device = _resolve


def find_model_dir(explicit: str | None) -> Path:
    root = Path(__file__).resolve().parents[1]
    for raw in [
        explicit or "",
        os.environ.get("BLUEMAGPIE_MODEL_DIR", ""),
        str(root.parent / "bluemagpie_project" / "checkpoints" / "BlueMagpie-TTS"),
    ]:
        if raw and (Path(raw) / "pytorch_model.bin").exists() and (Path(raw) / "tokenizer.json").exists():
            return Path(raw)
    from huggingface_hub import snapshot_download

    return Path(snapshot_download("OpenFormosa/BlueMagpie-TTS"))


def set_seed(seed: int) -> None:
    import torch

    random.seed(seed)
    np.random.seed(seed % (2**32))
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    if hasattr(torch, "xpu") and torch.xpu.is_available():
        torch.xpu.manual_seed_all(seed)


def trim_edges(audio: np.ndarray, sr: int, threshold_db: float, keep_ms: int) -> np.ndarray:
    """Remove leading/trailing silence so the stitcher's padding is exact."""
    if audio.size == 0:
        return audio
    frame = max(1, int(sr * 0.01))
    n = len(audio) // frame
    if n == 0:
        return audio
    rms = np.sqrt(np.mean(audio[: n * frame].reshape(n, frame) ** 2, axis=1) + 1e-12)
    voiced = np.where(20 * np.log10(rms) > threshold_db)[0]
    if voiced.size == 0:
        return audio
    keep = int(sr * keep_ms / 1000)
    start = max(0, voiced[0] * frame - keep)
    end = min(len(audio), (voiced[-1] + 1) * frame + keep)
    return audio[start:end]


def quality_issues(audio: np.ndarray, sr: int, text: str) -> list[str]:
    issues = []
    if audio.size == 0:
        return ["empty"]
    dur = len(audio) / sr
    spoken_units = max(1, len([c for c in text if not c.isspace() and c not in "，。！？、；：,.!?;:「」"]))
    if np.mean(np.abs(audio) >= 0.999) > 0.001:
        issues.append("clipping")
    if np.sqrt(np.mean(audio**2)) < 0.005:
        issues.append("near-silent")
    if dur < spoken_units / 12.0:  # >12 chars/s is implausibly fast for zh-TW narration
        issues.append(f"too-short({dur:.2f}s)")
    if dur > spoken_units / 1.5 + 2.0:  # <1.5 chars/s suggests babbling / long pauses
        issues.append(f"too-long({dur:.2f}s)")
    return issues


class BlueMagpieSynthesizer:
    def __init__(self, cfg: SynthConfig):
        self.cfg = cfg
        self.device = resolve_device(cfg.device)
        self.model = None
        self.sample_rate: int | None = None
        self._voice_kwargs: dict[str, Any] | None = None

    # -- model -------------------------------------------------------------
    def load(self) -> None:
        if self.model is not None:
            return
        import torch
        from transformers import PreTrainedTokenizerFast
        from bluemagpie import BlueMagpieModel

        if self.device.startswith("xpu"):
            _patch_xpu_support()
        model_dir = find_model_dir(self.cfg.model_dir)
        print(f"[synth] loading BlueMagpie-TTS from {model_dir} on {self.device} (non-streaming)", flush=True)
        t0 = time.time()
        tokenizer = PreTrainedTokenizerFast(tokenizer_file=str(model_dir / "tokenizer.json"))
        self.model = BlueMagpieModel.from_local(str(model_dir), tokenizer=tokenizer, training=False, device=self.device)
        self.sample_rate = int(self.model.sample_rate)
        self._model_dir = model_dir
        print(f"[synth] ready in {time.time() - t0:.1f}s, sample_rate={self.sample_rate}", flush=True)
        self._voice_kwargs = self._build_voice_kwargs(torch)

    def unload(self) -> None:
        if self.model is None:
            return
        import gc
        import torch

        self.model = None
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
        if hasattr(torch, "xpu") and torch.xpu.is_available():
            torch.xpu.empty_cache()

    def _build_voice_kwargs(self, torch: Any) -> dict[str, Any]:
        mode = self.cfg.voice_mode
        if mode in ("reference_wav", "prompt"):
            ref = Path(self.cfg.reference_wav or "")
            if not ref.exists():
                raise FileNotFoundError(f"voice.reference_wav not found: {ref}")
            info = sf.info(str(ref))
            if info.duration < 3.0:
                raise ValueError(f"reference clip is {info.duration:.1f}s; BlueMagpie needs >= 3 s")
            if info.duration > 12.0:
                print(f"[synth] WARNING reference clip is {info.duration:.1f}s (recommended 5-10 s)", file=sys.stderr)
            if mode == "prompt":
                if not self.cfg.reference_text.strip():
                    raise ValueError("voice.mode=prompt requires voice.reference_text (exact transcript)")
                return {"prompt_wav_path": str(ref), "prompt_text": self.cfg.reference_text.strip()}
            return {"reference_wav_path": str(ref)}

        # centroid mode: explicit .pt path or bundled speaker name
        spk = self.cfg.speaker
        if spk.endswith(".pt") and Path(spk).exists():
            return {"speaker_centroid": torch.load(spk, map_location="cpu", weights_only=True)}
        table_path = self._model_dir / "checkpoints" / "speaker_centroids.pt"
        table = torch.load(str(table_path), map_location="cpu", weights_only=True)
        ids = list(table.get("speaker_ids", []))
        if spk not in ids:
            raise ValueError(f"speaker '{spk}' not in bundled centroids: {ids}")
        return {"speaker_centroid": table["centroids"][ids.index(spk)]}

    # -- inference ---------------------------------------------------------
    def synthesize(self, text: str, out_path: Path, attempt_offset: int = 0) -> dict[str, Any]:
        """Generate one sentence to out_path. Returns {duration_sec, attempts, issues}."""
        self.load()
        assert self.model is not None and self.sample_rate is not None
        issues: list[str] = []
        audio = np.zeros(0, dtype=np.float32)
        attempts = 0
        for attempt in range(self.cfg.max_quality_retries + 1):
            attempts += 1
            set_seed(self.cfg.seed + attempt_offset + attempt)
            wav = self.model.generate(
                target_text=text,
                cfg_value=self.cfg.cfg_value,
                inference_timesteps=self.cfg.inference_timesteps,
                retry_badcase=self.cfg.retry_badcase,
                retry_badcase_max_times=self.cfg.retry_badcase_max_times,
                max_len=self.cfg.max_len,
                **(self._voice_kwargs or {}),
            )
            audio = np.asarray(wav.squeeze().detach().cpu().float().numpy(), dtype=np.float32)
            audio = np.nan_to_num(audio, nan=0.0, posinf=0.0, neginf=0.0)
            audio = trim_edges(audio, self.sample_rate, self.cfg.trim_silence_db, self.cfg.trim_keep_ms)
            issues = quality_issues(audio, self.sample_rate, text)
            if not issues:
                break
            print(f"[synth]   attempt {attempts} rejected: {', '.join(issues)}", file=sys.stderr, flush=True)

        out_path.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(out_path), np.clip(audio, -1.0, 1.0), self.sample_rate, subtype="PCM_24")
        return {"duration_sec": round(len(audio) / self.sample_rate, 3), "attempts": attempts, "issues": issues}
