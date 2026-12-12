"""Parse uploaded transcript files into speaker-attributed segments.

Supported formats
-----------------
* ``.json`` – a list of ``{"speaker", "text", "start", "end"}`` objects, or an
  object with a ``segments`` list. ``start_time``/``end_time``/``name`` are
  accepted as aliases.
* ``.vtt`` – WebVTT. Speakers come from ``<v Name>`` voice tags or a
  ``Name: text`` prefix inside the cue.
* ``.txt`` / pasted text – one utterance per line as ``Speaker: text``, with an
  optional leading timestamp such as ``[00:01:23]``, ``00:01:23`` or ``1:23``.
  Lines without a speaker are appended to the previous utterance.

When a format carries no timing, timings are estimated from word count so the
player and transcript still line up.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

WORDS_PER_SECOND = 2.6  # ~155 wpm, a typical speaking rate
GAP_SECONDS = 0.6
UNKNOWN_SPEAKER = "Speaker"


class TranscriptParseError(ValueError):
    pass


@dataclass
class ParsedSegment:
    speaker: str
    text: str
    start_time: float | None = None
    end_time: float | None = None


def parse_timestamp(value: str) -> float:
    """'01:02:03.500', '02:03', '2:03,5' -> seconds."""
    value = value.strip().replace(",", ".")
    parts = value.split(":")
    if not 1 <= len(parts) <= 3:
        raise TranscriptParseError(f"Invalid timestamp: {value!r}")
    seconds = 0.0
    for part in parts:
        seconds = seconds * 60 + float(part)
    return seconds


def estimate_duration(text: str) -> float:
    return max(1.5, len(text.split()) / WORDS_PER_SECOND)


def fill_timings(segments: list[ParsedSegment]) -> list[ParsedSegment]:
    """Ensure every segment has a start and end time, monotonically increasing."""
    cursor = 0.0
    for i, seg in enumerate(segments):
        if seg.start_time is None:
            seg.start_time = cursor
        if seg.end_time is None or seg.end_time <= seg.start_time:
            next_start = segments[i + 1].start_time if i + 1 < len(segments) else None
            estimated = seg.start_time + estimate_duration(seg.text)
            seg.end_time = min(estimated, next_start) if next_start and next_start > seg.start_time else estimated
        cursor = seg.end_time + GAP_SECONDS
    return segments


# --------------------------------------------------------------------------- formats


def parse_json(content: str) -> list[ParsedSegment]:
    try:
        data = json.loads(content)
    except json.JSONDecodeError as exc:
        raise TranscriptParseError(f"Invalid JSON: {exc.msg}") from exc
    if isinstance(data, dict):
        data = data.get("segments") or data.get("transcript") or []
    if not isinstance(data, list):
        raise TranscriptParseError("JSON transcript must be a list of segments")

    segments: list[ParsedSegment] = []
    for item in data:
        if not isinstance(item, dict):
            continue
        text = str(item.get("text", "")).strip()
        if not text:
            continue
        speaker = str(item.get("speaker") or item.get("name") or UNKNOWN_SPEAKER).strip()
        start = item.get("start", item.get("start_time"))
        end = item.get("end", item.get("end_time"))
        segments.append(
            ParsedSegment(
                speaker=speaker,
                text=text,
                start_time=_to_seconds(start),
                end_time=_to_seconds(end),
            )
        )
    return segments


def _to_seconds(value) -> float | None:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        return float(value)
    return parse_timestamp(str(value))


_VTT_CUE_TIME = re.compile(r"^\s*([\d:.,]+)\s+-->\s+([\d:.,]+)")
_VTT_VOICE = re.compile(r"^<v(?:\.[^ >]+)?\s+([^>]+)>(.*?)(?:</v>)?$")
_SPEAKER_PREFIX = re.compile(r"^([A-Z][\w .'\-]{0,60}?):\s+(.+)$")


def parse_vtt(content: str) -> list[ParsedSegment]:
    segments: list[ParsedSegment] = []
    blocks = re.split(r"\n\s*\n", content.replace("\r\n", "\n").strip())
    for block in blocks:
        lines = [ln for ln in block.split("\n") if ln.strip()]
        time_idx = next((i for i, ln in enumerate(lines) if _VTT_CUE_TIME.match(ln)), None)
        if time_idx is None:
            continue  # header, NOTE or STYLE block
        match = _VTT_CUE_TIME.match(lines[time_idx])
        start, end = parse_timestamp(match.group(1)), parse_timestamp(match.group(2))
        raw = " ".join(lines[time_idx + 1 :]).strip()
        if not raw:
            continue
        speaker, text = UNKNOWN_SPEAKER, raw
        if voice := _VTT_VOICE.match(raw):
            speaker, text = voice.group(1).strip(), voice.group(2).strip()
        elif prefix := _SPEAKER_PREFIX.match(raw):
            speaker, text = prefix.group(1).strip(), prefix.group(2).strip()
        text = re.sub(r"<[^>]+>", "", text).strip()
        # Merge consecutive cues from the same speaker into one utterance.
        if segments and segments[-1].speaker == speaker and start - (segments[-1].end_time or 0) < 1.5:
            segments[-1].text += " " + text
            segments[-1].end_time = end
        else:
            segments.append(ParsedSegment(speaker, text, start, end))
    return segments


_TXT_LINE = re.compile(
    r"^\s*(?:\[?(?P<ts>\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?)\]?\s*[-–]?\s*)?"
    r"(?P<speaker>[A-Za-z][\w .'\-]{0,60}?):\s*(?P<text>.+)$"
)


def parse_txt(content: str) -> list[ParsedSegment]:
    segments: list[ParsedSegment] = []
    for line in content.replace("\r\n", "\n").split("\n"):
        line = line.strip()
        if not line:
            continue
        match = _TXT_LINE.match(line)
        if match:
            ts = match.group("ts")
            segments.append(
                ParsedSegment(
                    speaker=match.group("speaker").strip(),
                    text=match.group("text").strip(),
                    start_time=parse_timestamp(ts) if ts else None,
                )
            )
        elif segments:
            segments[-1].text += " " + line
        else:
            segments.append(ParsedSegment(UNKNOWN_SPEAKER, line))
    return segments


def _looks_like_json(content: str) -> bool:
    try:
        json.loads(content)
    except json.JSONDecodeError:
        return False
    return True


def parse_transcript(content: str, filename: str | None = None) -> list[ParsedSegment]:
    """Detect the format from the filename (or content) and parse it."""
    name = (filename or "").lower()
    stripped = content.lstrip()
    if name.endswith(".json"):
        segments = parse_json(content)
    elif not name and stripped[:1] in "[{" and _looks_like_json(stripped):
        segments = parse_json(content)
    elif name.endswith(".vtt") or stripped.startswith("WEBVTT"):
        segments = parse_vtt(content)
    else:
        segments = parse_txt(content)

    if not segments:
        raise TranscriptParseError("No transcript lines found. Expected lines like 'Speaker: text'.")
    return fill_timings(segments)
