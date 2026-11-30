"""BlueMagpie-TTS batch voiceover pipeline - CLI entry point.

Subcommands:
  prepare  Stage 1-2 only: normalize + segment, write manifest.json (no GPU needed)
  synth    Stage 3: synthesize missing/stale sentence clips (--force to redo all)
  qa       Stage 4: ASR CER check (+ auto-regenerate flagged clips, up to max_retries)
  stitch   Stage 5: concat + silence padding + -16 LUFS master
  run      prepare -> synth -> qa -> stitch
  regen    regenerate specific sentence ids (then re-QA them); run `stitch` afterwards
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path
from typing import Any

import yaml

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from preprocess import load_pronunciation_map  # noqa: E402
from segmenter import build_manifest, load_manifest, save_manifest  # noqa: E402
from synthesizer import BlueMagpieSynthesizer, SynthConfig  # noqa: E402


def _resolve(path: str | None, base: Path) -> str | None:
    if not path:
        return None
    p = Path(path)
    return str(p if p.is_absolute() else (base / p).resolve())


def load_config(path: Path, args: argparse.Namespace) -> dict[str, Any]:
    cfg = yaml.safe_load(path.read_text(encoding="utf-8")) if path.exists() else {}
    base = path.parent
    tts = cfg.setdefault("tts", {})
    voice = cfg.setdefault("voice", {})
    qa = cfg.setdefault("qa", {})
    # CLI overrides
    for key in ("cfg_value", "inference_timesteps", "seed", "device"):
        val = getattr(args, key, None)
        if val is not None:
            tts[key] = val
    if getattr(args, "cer_threshold", None) is not None:
        qa["cer_threshold"] = args.cer_threshold
    if getattr(args, "max_retries", None) is not None:
        qa["max_retries"] = args.max_retries
    for key in ("voice_mode", "speaker", "reference_wav", "reference_text"):
        val = getattr(args, key, None)
        if val is not None:
            voice[key.replace("voice_", "") if key == "voice_mode" else key] = val
    tts["model_dir"] = _resolve(tts.get("model_dir"), base)
    voice["reference_wav"] = _resolve(voice.get("reference_wav"), base)
    cfg["pronunciation_map"] = _resolve(cfg.get("pronunciation_map", "pronunciation_map.json"), base)
    return cfg


def synth_config(cfg: dict[str, Any]) -> SynthConfig:
    t, v = cfg["tts"], cfg["voice"]
    return SynthConfig(
        model_dir=t.get("model_dir"),
        device=t.get("device", "auto"),
        cfg_value=float(t.get("cfg_value", 2.8)),
        inference_timesteps=int(t.get("inference_timesteps", 9)),
        seed=int(t.get("seed", 1234)),
        retry_badcase=bool(t.get("retry_badcase", True)),
        retry_badcase_max_times=int(t.get("retry_badcase_max_times", 3)),
        max_len=int(t.get("max_len", 2000)),
        voice_mode=v.get("mode", "centroid"),
        speaker=v.get("speaker", "hung_yi_lee"),
        reference_wav=v.get("reference_wav"),
        reference_text=v.get("reference_text", "") or "",
        trim_silence_db=float(t.get("trim_silence_db", -45)),
        trim_keep_ms=int(t.get("trim_keep_ms", 40)),
        max_quality_retries=int(t.get("max_quality_retries", 2)),
    )


def out_dir_for(script: Path, args: argparse.Namespace, cfg: dict[str, Any]) -> Path:
    if args.out:
        return Path(args.out).resolve()
    root = Path(_resolve(cfg.get("output_root", "output"), HERE) or HERE / "output")
    return root / script.stem


# ---------------------------------------------------------------------------
def cmd_prepare(script: Path, out: Path, cfg: dict[str, Any], sc: SynthConfig) -> dict[str, Any]:
    pmap = load_pronunciation_map(cfg["pronunciation_map"])
    manifest_path = out / "manifest.json"
    manifest = build_manifest(script, out, pmap, sc.signature(), load_manifest(manifest_path))
    save_manifest(manifest, manifest_path)
    n_par = len({s["paragraph_id"] for s in manifest["sentences"]})
    print(f"[prepare] {len(manifest['sentences'])} sentences in {n_par} paragraphs -> {manifest_path}")
    return manifest


def _needs_synth(s: dict[str, Any], out: Path, force: bool) -> bool:
    if force:
        return True
    return not ((out / s["audio_path"]).exists() and s.get("status") == "generated")


def cmd_synth(manifest: dict[str, Any], out: Path, synth: BlueMagpieSynthesizer, force: bool,
              only_ids: set[str] | None = None, attempt_offset: int = 0) -> None:
    todo = [s for s in manifest["sentences"]
            if (only_ids is None or s["sentence_id"] in only_ids)
            and (only_ids is not None or _needs_synth(s, out, force))]
    skipped = len(manifest["sentences"]) - len(todo) if only_ids is None else 0
    print(f"[synth] {len(todo)} to generate, {skipped} cached")
    t_start = time.time()
    for i, s in enumerate(todo, 1):
        t0 = time.time()
        try:
            # Normal runs use the fixed batch seed. Regenerations shift it deterministically
            # (and further on every repeat) so a retry never reproduces the same bad clip.
            seed_shift = attempt_offset + int(s.get("attempts", 0)) if attempt_offset else 0
            res = synth.synthesize(s["normalized_text"], out / s["audio_path"], attempt_offset=seed_shift)
            s.update(status="generated", duration_sec=res["duration_sec"], error=None,
                     attempts=int(s.get("attempts", 0)) + res["attempts"], qa_flagged=False, cer=None, asr_text=None)
            s.setdefault("extra", {})["synth_issues"] = res["issues"]
            note = f" issues={res['issues']}" if res["issues"] else ""
            print(f"[synth] {i}/{len(todo)} {s['sentence_id']} {res['duration_sec']:.2f}s "
                  f"(took {time.time() - t0:.1f}s){note} | {s['normalized_text']}", flush=True)
        except Exception as exc:  # noqa: BLE001 - keep going, record failure
            s.update(status="failed", error=str(exc))
            print(f"[synth] {i}/{len(todo)} {s['sentence_id']} FAILED: {exc}", file=sys.stderr, flush=True)
        save_manifest(manifest, out / "manifest.json")  # checkpoint after every clip
    if todo:
        print(f"[synth] done in {time.time() - t_start:.0f}s")


def cmd_qa(manifest: dict[str, Any], out: Path, cfg: dict[str, Any], synth: BlueMagpieSynthesizer | None,
           only_ids: set[str] | None = None, auto_regen: bool = True) -> list[str]:
    from qa_check import AsrChecker, check_sentences

    q = cfg["qa"]
    if not q.get("enabled", True):
        print("[qa] disabled in config")
        return []
    pmap = load_pronunciation_map(cfg["pronunciation_map"])
    threshold = float(q.get("cer_threshold", 0.15))
    max_retries = int(q.get("max_retries", 2))
    checker = AsrChecker(q.get("asr_model", "MediaTek-Research/Breeze-ASR-25"), q.get("device", "auto"),
                         q.get("fallback_model", "large-v3"))

    if synth is not None:
        synth.unload()  # free GPU memory for the ASR model
    flagged = check_sentences(manifest, out, checker, pmap, threshold, only_ids)
    save_manifest(manifest, out / "manifest.json")

    for retry in range(1, max_retries + 1):
        if not flagged or not auto_regen or synth is None:
            break
        print(f"[qa] retry {retry}/{max_retries}: regenerating {len(flagged)} flagged clips")
        checker.unload()
        cmd_synth(manifest, out, synth, force=True, only_ids=set(flagged), attempt_offset=retry * 100)
        synth.unload()
        flagged = check_sentences(manifest, out, checker, pmap, threshold, set(flagged))
        save_manifest(manifest, out / "manifest.json")

    if flagged:
        print(f"[qa] {len(flagged)} clips still over CER {threshold}: {', '.join(flagged)}")
        print("     inspect manifest.json (asr_text / cer), fix pronunciation_map.json, then `regen --ids ...`")
    else:
        print(f"[qa] all checked clips within CER {threshold}")
    return flagged


def cmd_stitch(manifest: dict[str, Any], out: Path, cfg: dict[str, Any]) -> None:
    from postprocess import stitch

    p = cfg.get("postprocess", {})
    res = stitch(
        manifest, out,
        sentence_gap_ms=int(p.get("sentence_gap_ms", 350)),
        paragraph_gap_ms=int(p.get("paragraph_gap_ms", 900)),
        target_lufs=float(p.get("target_lufs", -16)),
        true_peak=float(p.get("true_peak_db", -1.5)),
        export_mp3=bool(p.get("export_mp3", True)),
        export_scene_wavs=bool(p.get("export_scene_wavs", True)),
    )
    ld = res["loudness"]
    print(f"[stitch] {res['wav']} ({res['duration_sec']:.1f}s) loudness {ld['input_i']} -> {ld['output_i']} LUFS, "
          f"TP {ld['output_tp']} dBTP")
    if res.get("mp3"):
        print(f"[stitch] {res['mp3']}")


# ---------------------------------------------------------------------------
def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("command", choices=["prepare", "synth", "qa", "stitch", "run", "regen"])
    ap.add_argument("script", help="script .txt/.md or a projects/proj-*.json file")
    ap.add_argument("--config", default=str(HERE / "config.yaml"))
    ap.add_argument("--out", help="output dir (default: tts_pipeline/output/<script name>)")
    ap.add_argument("--force", action="store_true", help="regenerate clips even if cached")
    ap.add_argument("--ids", help="comma-separated sentence ids for `regen` (e.g. p003_s002,p007_s001)")
    ap.add_argument("--no-qa", action="store_true", help="skip Stage 4 in `run`")
    ap.add_argument("--no-auto-regen", action="store_true", help="QA flags only, no automatic regeneration")
    ap.add_argument("--cfg-value", dest="cfg_value", type=float)
    ap.add_argument("--inference-timesteps", dest="inference_timesteps", type=int)
    ap.add_argument("--seed", type=int)
    ap.add_argument("--device", choices=["auto", "cuda", "xpu", "mps", "cpu"])
    ap.add_argument("--voice-mode", dest="voice_mode", choices=["centroid", "reference_wav", "prompt"])
    ap.add_argument("--speaker")
    ap.add_argument("--reference-wav", dest="reference_wav")
    ap.add_argument("--reference-text", dest="reference_text")
    ap.add_argument("--cer-threshold", dest="cer_threshold", type=float)
    ap.add_argument("--max-retries", dest="max_retries", type=int)
    args = ap.parse_args()

    script = Path(args.script).resolve()
    if not script.exists():
        ap.error(f"script not found: {script}")
    cfg = load_config(Path(args.config).resolve(), args)
    sc = synth_config(cfg)
    out = out_dir_for(script, args, cfg)
    out.mkdir(parents=True, exist_ok=True)

    manifest = cmd_prepare(script, out, cfg, sc)
    if args.command == "prepare":
        return 0

    synth = BlueMagpieSynthesizer(sc) if args.command in ("synth", "run", "regen", "qa") else None

    if args.command in ("synth", "run"):
        cmd_synth(manifest, out, synth, args.force)

    if args.command == "regen":
        if not args.ids:
            ap.error("regen needs --ids")
        ids = {i.strip() for i in args.ids.split(",") if i.strip()}
        unknown = ids - {s["sentence_id"] for s in manifest["sentences"]}
        if unknown:
            ap.error(f"unknown sentence ids: {sorted(unknown)}")
        cmd_synth(manifest, out, synth, force=True, only_ids=ids, attempt_offset=1000)
        if not args.no_qa:
            cmd_qa(manifest, out, cfg, synth, only_ids=ids, auto_regen=not args.no_auto_regen)
        print("[regen] done - run `stitch` to rebuild the master track")
        return 0

    if args.command == "qa" or (args.command == "run" and not args.no_qa):
        cmd_qa(manifest, out, cfg, synth, auto_regen=not args.no_auto_regen)

    if args.command in ("stitch", "run"):
        failed = [s["sentence_id"] for s in manifest["sentences"] if s["status"] != "generated"]
        if failed:
            print(f"[stitch] skipped: {len(failed)} clips not generated ({failed[:5]})", file=sys.stderr)
            return 1
        cmd_stitch(manifest, out, cfg)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
