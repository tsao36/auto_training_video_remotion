# BlueMagpie-TTS batch voiceover pipeline

Offline, broadcast-ready zh-TW voiceover from a script, using
[`OpenFormosa/BlueMagpie-TTS`](https://huggingface.co/OpenFormosa/BlueMagpie-TTS) in
non-streaming mode. Stability, pronunciation and pacing are prioritized over latency.

| Stage | File | What it does |
|---|---|---|
| 1 | `preprocess.py` | Pronunciation map → symbols (`1)`, `→`, `A/B`, `snake_case`) → numbers (`35.8%`→百分之三十五點八, `1,200萬`→一千兩百萬, `-65`→負六十五, `2026年`→二零二六年, `3-5`→三到五) → acronym spelling (`LLM`→`L L M`) → CJK/English spacing |
| 2 | `segmenter.py` | `.txt` / `.md` / project `.json` → paragraphs → sentences (`。！？!?`) → `manifest.json` |
| 3 | `synthesizer.py` | BlueMagpie inference, fixed seed, `retry_badcase=True`, `cfg_value=2.8`, `inference_timesteps=9`, extra checks for clipping, too-short, too-long and silent clips, edge-silence trim, per-sentence cache |
| 4 | `qa_check.py` | Breeze-ASR-25 (fallback: faster-whisper) → CER vs `normalized_text` → flag > 0.15 → auto-regenerate up to 2× |
| 5 | `postprocess.py` | Gaps of 350 ms (same paragraph) and 900 ms (new paragraph) → two-pass ffmpeg `loudnorm` to −16 LUFS / −1.5 dBTP → WAV + MP3 + per-scene WAVs + `timeline.json` |

## Requirements

Use the repo's Python 3.12 venv, which already has `bluemagpie`, `torch` (XPU),
`transformers`, `soundfile` and `PyYAML`. You also need `ffmpeg` on `PATH`.
Nothing else is required. CER is computed in-house and loudness uses ffmpeg, so
`pydub`, `jiwer` and `pyloudnorm` are not needed.

```bat
REM optional: only needed if Breeze-ASR-25 cannot be downloaded/loaded
.venv312\Scripts\python.exe -m pip install faster-whisper
```

The first QA run downloads Breeze-ASR-25 weights (~6 GB) into the Hugging Face cache.

> The pipeline loads BlueMagpie itself (~8 GB). Don't synthesize from the web app
> (port 8001 server) at the same time, or both copies compete for GPU memory.

## Commands

Run from the repo root (`Remotion_Training/`). `SCRIPT` can be a `.txt`, a `.md`, or a
project file such as `projects/proj-1795943510567.json` (one paragraph per scene).

```bat
set PY=.venv312\Scripts\python.exe
set SCRIPT=projects\proj-1795943510567.json

REM Full pipeline: prepare -> synth -> QA (+auto regen) -> stitch
%PY% tts_pipeline\pipeline.py run %SCRIPT%

REM Dry run: normalize + segment only, inspect manifest.json (no GPU)
%PY% tts_pipeline\pipeline.py prepare %SCRIPT%

REM Individual stages
%PY% tts_pipeline\pipeline.py synth  %SCRIPT%            REM only missing/stale clips
%PY% tts_pipeline\pipeline.py synth  %SCRIPT% --force    REM redo every clip
%PY% tts_pipeline\pipeline.py qa     %SCRIPT%            REM CER check + auto regen
%PY% tts_pipeline\pipeline.py qa     %SCRIPT% --no-auto-regen
%PY% tts_pipeline\pipeline.py stitch %SCRIPT%

REM Regenerate single failed sentences (new deterministic seed), re-QA them, then re-stitch
%PY% tts_pipeline\pipeline.py regen  %SCRIPT% --ids p005_s001,p020_s001
%PY% tts_pipeline\pipeline.py stitch %SCRIPT%
```

Useful overrides (all also in `config.yaml`):

```bat
--cfg-value 2.0 --inference-timesteps 10 --seed 42 --device xpu
--voice-mode reference_wav --reference-wav voice-samples\bluemagpie\bm-9109de08f22ebeeb.wav
--voice-mode prompt --reference-wav my_ref.wav --reference-text "參考音檔的逐字稿。"
--cer-threshold 0.1 --max-retries 2 --no-qa --out D:\vo\episode01
```

## Output (`tts_pipeline/output/<script name>/`)

```
manifest.json      per sentence: sentence_id, paragraph_id, scene_id, raw_text, normalized_text,
                   audio_path, status, duration_sec, attempts, asr_text, cer, qa_flagged
sentences/*.wav    one clip per sentence (48 kHz / 24-bit), e.g. p003_s002.wav
scenes/pNNN.wav    one clip per paragraph/scene at master loudness (for Remotion scenes)
timeline.json      start/end of every sentence in the master track (for captions)
voiceover.wav/mp3  final stitched, -16 LUFS master
run.log            log of the last `run`, if you redirected it there
```

## Caching rules

A clip is skipped when its WAV exists **and** its `text_hash` still matches. The hash
covers the normalized text, cfg, timesteps, seed and voice. Editing one sentence, the
pronunciation map, or any synthesis setting therefore regenerates only the affected
clips. `--force` ignores the cache.

## Workflow for a mispronounced word

1. `qa` flags it, or you hear it. Look at `asr_text` / `cer` in `manifest.json`.
2. Add a respelling to `pronunciation_map.json` (e.g. `"重播": "蟲播"`, `"RADIUS": "Radius"`).
   Map output is protected from all other rules, and QA applies the same map to the
   ASR transcript, so a respelling is not counted as an error.
3. Run `synth` again. Only sentences whose normalized text changed are regenerated. Then run `stitch`.

## Voice modes

| `voice.mode` | Inputs | Notes |
|---|---|---|
| `centroid` (default) | `speaker: hung_yi_lee` or a `.pt` path | Bundled speaker; this app's default voice. Most stable. |
| `reference_wav` | 5–10 s clean `reference_wav` | Documented BlueMagpie zero-shot clone. **No transcript needed.** |
| `prompt` | `reference_wav` + exact `reference_text` | Uses inherited VoxCPM `prompt_wav_path`/`prompt_text`. Undocumented by BlueMagpie, so treat as experimental. |

Only clone voices you have permission to use.
