"""Render a meeting as Markdown or plain text for download."""
from __future__ import annotations

from .. import models


def fmt_ts(seconds: float) -> str:
    total = int(seconds)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    return f"{h:d}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"


def _header_lines(meeting: models.Meeting) -> list[tuple[str, str]]:
    return [
        ("Date", meeting.scheduled_at.strftime("%a, %b %d, %Y %I:%M %p")),
        ("Duration", f"{max(1, round(meeting.duration_seconds / 60))} min"),
        ("Participants", ", ".join(p.name for p in meeting.participants) or "-"),
        ("Tags", ", ".join(t.name for t in meeting.tags) or "-"),
    ]


def to_markdown(meeting: models.Meeting, include_transcript: bool = True) -> str:
    out = [f"# {meeting.title}", ""]
    out += [f"**{k}:** {v}  " for k, v in _header_lines(meeting)]
    if meeting.summary:
        out += ["", "## Overview", "", meeting.summary.overview, ""]
        if meeting.summary.notes:
            out += ["## Notes", "", meeting.summary.notes, ""]
    if meeting.action_items:
        out += ["## Action items", ""]
        for item in meeting.action_items:
            box = "x" if item.is_completed else " "
            who = f" — *{item.assignee.name}*" if item.assignee else ""
            out.append(f"- [{box}] {item.text}{who}")
        out.append("")
    if meeting.chapters:
        out += ["## Outline", ""]
        out += [f"- `{fmt_ts(c.start_time)}` **{c.title}** — {c.summary}" for c in meeting.chapters]
        out.append("")
    if include_transcript and meeting.segments:
        out += ["## Transcript", ""]
        for seg in meeting.segments:
            speaker = seg.speaker.name if seg.speaker else "Speaker"
            out.append(f"**{speaker}** `{fmt_ts(seg.start_time)}`  \n{seg.text}\n")
    return "\n".join(out).rstrip() + "\n"


def to_text(meeting: models.Meeting, include_transcript: bool = True) -> str:
    out = [meeting.title, "=" * len(meeting.title)]
    out += [f"{k}: {v}" for k, v in _header_lines(meeting)]
    if meeting.summary:
        out += ["", "OVERVIEW", meeting.summary.overview]
        if meeting.summary.notes:
            out += ["", "NOTES", meeting.summary.notes.replace("**", "")]
    if meeting.action_items:
        out += ["", "ACTION ITEMS"]
        for item in meeting.action_items:
            box = "[x]" if item.is_completed else "[ ]"
            who = f" ({item.assignee.name})" if item.assignee else ""
            out.append(f"{box} {item.text}{who}")
    if meeting.chapters:
        out += ["", "OUTLINE"]
        out += [f"{fmt_ts(c.start_time)}  {c.title}" for c in meeting.chapters]
    if include_transcript and meeting.segments:
        out += ["", "TRANSCRIPT"]
        for seg in meeting.segments:
            speaker = seg.speaker.name if seg.speaker else "Speaker"
            out.append(f"[{fmt_ts(seg.start_time)}] {speaker}: {seg.text}")
    return "\n".join(out).rstrip() + "\n"
