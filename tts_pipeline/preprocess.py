"""Stage 1 - Text normalization & pronunciation guardrails.

Turns a raw zh-TW script sentence into a TTS-safe "reading script":

  1. Custom pronunciation dictionary (pronunciation_map.json) - applied FIRST and
     protected from every later rule, so brand names / 破音字 fixes are never mangled.
  2. Numbers & symbols -> Traditional Chinese spoken form
     (35.8% -> 百分之三十五點八, 1,200萬 -> 一千兩百萬, -65 -> 負六十五, 2026年 -> 二零二六年).
  3. Uppercase acronyms (2+ letters) spelled out: LLM -> L L M.
  4. Single half-width space between CJK and English words: 用Python寫 -> 用 Python 寫.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

_DIGITS = "零一二三四五六七八九"
_SMALL_UNITS = ["", "十", "百", "千"]
_BIG_UNITS = ["", "萬", "億", "兆"]

# Dictionary output is swapped for a 3-char private-use token so later rules
# (numbers, acronyms, spacing) can never touch it. The index is encoded as a
# single private-use char, so the token contains no digits or letters.
_PH_OPEN = chr(0xE000)
_PH_CLOSE = chr(0xE001)
_PH_BASE = 0xE100

# CJK Unified Ideographs (+ Ext A, compatibility)
_CJK = f"{chr(0x3400)}-{chr(0x4DBF)}{chr(0x4E00)}-{chr(0x9FFF)}{chr(0xF900)}-{chr(0xFAFF)}"
_HYPHENS = {chr(0x2010): "-", chr(0x2011): "-", chr(0x2012): "-", chr(0x2013): "-", chr(0x2212): "-"}


# ---------------------------------------------------------------------------
# Number reading
# ---------------------------------------------------------------------------
def _section_to_cn(n: int) -> str:
    """0 < n < 10000 -> Chinese."""
    out = []
    zero_pending = False
    for pos in range(3, -1, -1):
        d = (n // 10**pos) % 10
        if d == 0:
            if out:
                zero_pending = True
            continue
        if zero_pending:
            out.append("零")
            zero_pending = False
        digit = _DIGITS[d]
        if d == 2 and pos >= 2:  # Taiwan usage: 兩百, 兩千
            digit = "兩"
        out.append(digit + _SMALL_UNITS[pos])
    return "".join(out)


def int_to_cn(n: int) -> str:
    """Integer -> Traditional Chinese reading as spoken in Taiwan."""
    if n == 0:
        return "零"
    if n < 0:
        return "負" + int_to_cn(-n)

    sections = []
    while n > 0:
        sections.append(n % 10000)
        n //= 10000

    out = ""
    need_zero = False
    for idx in range(len(sections) - 1, -1, -1):
        sec = sections[idx]
        if sec == 0:
            need_zero = bool(out)
            continue
        if out and (need_zero or sec < 1000):
            out += "零"
        text = "兩" if (idx > 0 and sec == 2) else _section_to_cn(sec)  # 兩萬, 兩億
        out += text + _BIG_UNITS[idx]
        need_zero = False

    if out.startswith("一十"):  # 十五, not 一十五
        out = out[1:]
    return out


def digits_to_cn(s: str) -> str:
    """Digit-by-digit reading (years, versions, IDs): 2026 -> 二零二六."""
    return "".join(_DIGITS[int(c)] for c in s if c.isdigit())


def decimal_to_cn(num: str) -> str:
    """'35.8' -> 三十五點八, '-0.42' -> 負零點四二."""
    neg = num.startswith("-")
    num = num.lstrip("-+")
    if "." in num:
        ip, fp = num.split(".", 1)
        text = int_to_cn(int(ip or "0")) + "點" + digits_to_cn(fp)
    else:
        text = int_to_cn(int(num)) if len(num) <= 12 else digits_to_cn(num)
    return ("負" + text) if neg else text


# ---------------------------------------------------------------------------
# Pronunciation dictionary
# ---------------------------------------------------------------------------
def load_pronunciation_map(path: str | Path | None) -> dict[str, str]:
    if not path:
        return {}
    p = Path(path)
    if not p.exists():
        return {}
    data = json.loads(p.read_text(encoding="utf-8"))
    entries = data.get("entries", data) if isinstance(data, dict) else {}
    return {str(k): str(v) for k, v in entries.items() if not str(k).startswith("_")}


def _edge(ch: str, behind: bool) -> str:
    """Boundary guard: Latin-edged keys ("ms") must not match inside words ("items"),
    but may follow digits ("10ms"); digit-edged keys must not split numbers."""
    look = "(?<!" if behind else "(?!"
    if ch.isascii() and ch.isalpha():
        return look + "[A-Za-z])"
    if ch.isdigit():
        return look + ("[0-9.])" if behind else "[0-9])")
    return ""


def _protect_map(text: str, mapping: dict[str, str], protected: list[str]) -> str:
    for key in sorted(mapping, key=len, reverse=True):  # longest key wins
        if not key or key not in text:
            continue
        pattern = re.compile(_edge(key[0], True) + re.escape(key) + _edge(key[-1], False))
        if not pattern.search(text):
            continue
        protected.append(mapping[key])
        token = _PH_OPEN + chr(_PH_BASE + len(protected) - 1) + _PH_CLOSE
        text = pattern.sub(lambda _m, t=token: t, text)
    return text


def _restore(text: str, protected: list[str]) -> str:
    return re.sub(
        re.escape(_PH_OPEN) + "(.)" + re.escape(_PH_CLOSE),
        lambda m: f" {protected[ord(m.group(1)) - _PH_BASE]} ",
        text,
    )


def apply_pronunciation_map(text: str, mapping: dict[str, str]) -> str:
    """Dictionary-only pass (used by QA so the ASR transcript is compared in the same spelling)."""
    protected: list[str] = []
    return _tidy(_restore(_protect_map(text, mapping, protected), protected))


# ---------------------------------------------------------------------------
# Rules
# ---------------------------------------------------------------------------
def _normalize_symbols(text: str) -> str:
    # Inline list markers "1) ... 2) ..." -> "一、... 二、..."
    text = re.sub(r"(?<![\w.])(\d{1,2})[)）]\s*", r"\1、", text)
    # Arrows read as a sequence
    text = re.sub(r"\s*(?:→|->|=>|⇒)\s*", "，再", text)
    # snake_case identifiers -> spaced words
    text = re.sub(r"(?<=[A-Za-z0-9])_(?=[A-Za-z0-9])", " ", text)
    # "A/B" between terms (not numbers/units like km/h handled by the map) -> 與
    # (dictionary tokens count as terms too, e.g. ANonce/SNonce)
    text = re.sub(
        "(?<=[A-Za-z" + _CJK + _PH_CLOSE + "])" + r"\s*/\s*" + "(?=[A-Za-z" + _CJK + _PH_OPEN + "])",
        "與",
        text,
    )
    return text


def _normalize_numbers(text: str) -> str:
    # Thousands separators: 1,200 -> 1200
    text = re.sub(r"(?<=\d)[,，](?=\d{3}(?!\d))", "", text)

    # Numeric ranges: 3-5 秒 / 3~5 -> 3到5
    text = re.sub(r"(?<=\d)\s*[-~～]\s*(?=\d)", "到", text)

    # Percentages: 35.8% -> 百分之三十五點八
    text = re.sub(
        r"(?<![\d.])([-+]?\d+(?:\.\d+)?)\s*[%％]",
        lambda m: "百分之" + decimal_to_cn(m.group(1)),
        text,
    )

    # Years: 2026年 -> 二零二六年
    text = re.sub(r"(?<![\d.])(\d{4})(?=\s*年)", lambda m: digits_to_cn(m.group(1)), text)

    # Version-like numbers (1.2.3, 802.11) -> digit-by-digit joined by 點
    def _version(m: re.Match[str]) -> str:
        return "點".join(digits_to_cn(part) for part in m.group(0).split("."))

    text = re.sub(r"(?<![\d.])\d+(?:\.\d+){2,}(?![\d.])", _version, text)
    text = re.sub(r"(?<![\d.])\d{3,}\.\d{2,}(?![\d.])", _version, text)

    # Negative values (-65dBm), but not hyphens inside words/ranges (Wi-Fi, 3-5)
    text = re.sub(r"(?<![A-Za-z0-9.])-(\d+(?:\.\d+)?)", lambda m: decimal_to_cn("-" + m.group(1)), text)

    # Remaining decimals and integers
    text = re.sub(r"(?<![\d.])\d+\.\d+(?![\d.])", lambda m: decimal_to_cn(m.group(0)), text)
    text = re.sub(r"\d+", lambda m: decimal_to_cn(m.group(0)), text)
    return text


def _space_acronyms(text: str) -> str:
    # Uppercase runs of 2+ that are not the head of a CamelCase word (keeps "SNonce" intact).
    return re.sub(r"(?<![A-Za-z])[A-Z]{2,}(?![a-z])", lambda m: " ".join(m.group(0)), text)


def _pad_mixed_script(text: str) -> str:
    text = re.sub(f"([{_CJK}])([A-Za-z])", r"\1 \2", text)
    text = re.sub(f"([A-Za-z])([{_CJK}])", r"\1 \2", text)
    return text


def _tidy(text: str) -> str:
    text = re.sub(r"[ \t" + chr(0x3000) + r"]+", " ", text)
    text = re.sub(r" +([，。！？、；：」』）,.!?;:])", r"\1", text)  # no space before punctuation
    text = re.sub(r"([「『（]) +", r"\1", text)
    text = re.sub(r"(?<=[，。！？、；：]) +", "", text)
    text = re.sub(f"(?<=[{_CJK}]) +(?=[{_CJK}])", "", text)  # 十 毫秒 -> 十毫秒
    return text.strip()


def normalize_text(text: str, pronunciation_map: dict[str, str] | None = None) -> str:
    """Full Stage-1 normalization for one sentence."""
    # Full-width ASCII letters/digits -> half-width; keep Chinese punctuation (，。％) untouched.
    text = re.sub("[０-９Ａ-Ｚａ-ｚ]", lambda m: chr(ord(m.group(0)) - 0xFEE0), text)
    for bad, good in _HYPHENS.items():  # e.g. non-breaking hyphen in "4‑Way"
        text = text.replace(bad, good)

    protected: list[str] = []
    text = _protect_map(text, pronunciation_map or {}, protected)
    text = _normalize_symbols(text)
    text = _normalize_numbers(text)
    text = _space_acronyms(text)
    text = _pad_mixed_script(text)
    text = _restore(text, protected)
    return _tidy(text)


if __name__ == "__main__":  # quick manual check
    import sys

    sys.stdout.reconfigure(encoding="utf-8")
    samples = [
        "用Python寫LLM的API",
        "成長35.8%，營收1,200萬",
        "訊號強度-65dBm，延遲10ms，Wi-Fi 7 items",
        "EAPOL 4" + chr(0x2011) + "Way 握手在2026年",
        "802.11ax 與 1.2.3 版，3-5 秒",
        "ANonce 與 SNonce 為 32 bytes 隨機數，PTK 與 GTK",
    ]
    m = load_pronunciation_map(Path(__file__).with_name("pronunciation_map.json"))
    for s in samples:
        print(f"{s}\n  -> {normalize_text(s, m)}")
