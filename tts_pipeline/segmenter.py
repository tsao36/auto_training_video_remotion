"""Stage 2 - Structure-aware sentence segmentation + manifest.

Inputs:
  * .txt / .md  - paragraphs are separated by blank lines; Markdown headings,
                  list markers and emphasis are stripped (a heading is its own paragraph).
  * .json       - a Remotion_Training project file (projects/proj-*.json);
                  every scene becomes one paragraph (keeps scene_id for re-syncing).

Output: manifest.json with one entry per sentence, so each clip can be cached,
inspected, or regenerated independently.
"""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

from preprocess import normalize_text

_TERMINAL = "。！？!?"
_CLOSERS = "」』）)\"'”’"
_SENTENCE_RE = re.compile(f"[^{_TERMINAL}]+(?:[{_TERMINAL}]+[{_CLOSERS}]*|$)")


@dataclass
class SentenceEntry:
    sentence_id: str
    paragraph_id: str
    raw_text: str
    normalized_text: str
    audio_path: str
    scene_id: str | None = None
    status: str = "pending"  # pending | generated | failed
    text_hash: str = ""
    duration_sec: float | None = None
    attempts: int = 0
    asr_text: str | None = None
    cer: float | None = None
    qa_flagged: bool = False
    qa_backend: str | None = None
    error: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)


def _clean_markdown_line(line: str) -> str:
    line = re.sub(r"^\s{0,3}#{1,6}\s*", "", line)  # headings
    line = re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", line)  # list markers
    line = re.sub(r"^\s*>\s?", "", line)  # quotes
    line = re.sub(r"(\*\*|__|\*|_|`)(.+?)\1", r"\2", line)  # emphasis / code
    line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)  # images
    line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line)  # links
    return line.strip()


def read_paragraphs(path: Path) -> list[tuple[str | None, str]]:
    """Returns [(scene_id_or_None, paragraph_text)]."""
    if path.suffix.lower() == ".json":
        data = json.loads(path.read_text(encoding="utf-8"))
        project = data.get("project", data)
        scenes = sorted(project.get("scenes", []), key=lambda s: s.get("index", 0))
        return [(s.get("id"), (s.get("script") or "").strip()) for s in scenes if (s.get("script") or "").strip()]

    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    is_md = path.suffix.lower() in (".md", ".markdown")
    paragraphs: list[tuple[str | None, str]] = []
    buf: list[str] = []

    def flush() -> None:
        if buf:
            paragraphs.append((None, "".join(buf).strip()))
            buf.clear()

    for raw_line in text.split("\n"):
        if not raw_line.strip():
            flush()
            continue
        if is_md and re.match(r"^\s*(```|---+\s*$|\|)", raw_line):
            continue  # skip fences, rules, tables
        is_heading = is_md and re.match(r"^\s{0,3}#{1,6}\s", raw_line)
        line = _clean_markdown_line(raw_line) if is_md else raw_line.strip()
        if not line:
            continue
        if is_heading:
            flush()
            if not re.search(f"[{_TERMINAL}]$", line):
                line += "。"
            paragraphs.append((None, line))
            continue
        # Join wrapped lines: no space between CJK, a space between Latin words.
        if buf and re.search(r"[A-Za-z0-9]$", buf[-1]) and re.match(r"[A-Za-z0-9]", line):
            buf.append(" ")
        buf.append(line)
    flush()
    return [p for p in paragraphs if p[1]]


def split_sentences(paragraph: str) -> list[str]:
    paragraph = re.sub(r"\s*\n\s*", " ", paragraph).strip()
    return [m.group(0).strip() for m in _SENTENCE_RE.finditer(paragraph) if m.group(0).strip()]


def synthesis_hash(normalized_text: str, synth_signature: str) -> str:
    return hashlib.sha1(f"{synth_signature}|{normalized_text}".encode("utf-8")).hexdigest()[:16]


def build_manifest(
    script_path: Path,
    out_dir: Path,
    pronunciation_map: dict[str, str],
    synth_signature: str,
    previous: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Builds (or refreshes) the manifest. Previous QA/generation state is kept for
    sentences whose normalized text + synthesis settings are unchanged."""
    prev_by_id = {s["sentence_id"]: s for s in (previous or {}).get("sentences", [])}
    sentences: list[dict[str, Any]] = []

    for p_idx, (scene_id, paragraph) in enumerate(read_paragraphs(script_path), start=1):
        paragraph_id = f"p{p_idx:03d}"
        for s_idx, raw in enumerate(split_sentences(paragraph), start=1):
            sentence_id = f"{paragraph_id}_s{s_idx:03d}"
            normalized = normalize_text(raw, pronunciation_map)
            entry = SentenceEntry(
                sentence_id=sentence_id,
                paragraph_id=paragraph_id,
                scene_id=scene_id,
                raw_text=raw,
                normalized_text=normalized,
                audio_path=str(Path("sentences") / f"{sentence_id}.wav").replace("\\", "/"),
                text_hash=synthesis_hash(normalized, synth_signature),
            )
            prev = prev_by_id.get(sentence_id)
            if prev and prev.get("text_hash") == entry.text_hash:
                for key in ("status", "duration_sec", "attempts", "asr_text", "cer", "qa_flagged", "qa_backend", "error", "extra"):
                    if key in prev:
                        setattr(entry, key, prev[key])
            sentences.append(asdict(entry))

    return {
        "source": str(script_path),
        "output_dir": str(out_dir),
        "synth_signature": synth_signature,
        "sentences": sentences,
    }


def load_manifest(path: Path) -> dict[str, Any] | None:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def save_manifest(manifest: dict[str, Any], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)
