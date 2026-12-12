"""Business logic for meetings: creation, updates, filtering and serialisation.

Routers stay thin and delegate here so the same logic is shared by the API,
the upload endpoint and the seed script.
"""
from __future__ import annotations

from datetime import datetime
from typing import Iterable, Sequence

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from .summarizer import generate_notes
from .transcript_parser import ParsedSegment, fill_timings, parse_transcript

TAG_COLORS = ["violet", "blue", "emerald", "amber", "rose", "cyan", "fuchsia", "lime"]


# --------------------------------------------------------------------------- lookups


def get_default_user(db: Session) -> models.User:
    """Authentication is out of scope: every request acts as the first user."""
    user = db.scalar(select(models.User).order_by(models.User.id))
    if user is None:
        user = models.User(name="Alex Morgan", email="alex@acme.io")
        db.add(user)
        db.flush()
    return user


def get_or_create_person(db: Session, name: str) -> models.Person:
    name = " ".join(name.split())
    person = db.scalar(select(models.Person).where(func.lower(models.Person.name) == name.lower()))
    if person is None:
        person = models.Person(name=name)
        db.add(person)
        db.flush()
    return person


def get_or_create_tag(db: Session, name: str) -> models.Tag:
    name = " ".join(name.split()).lower()
    tag = db.scalar(select(models.Tag).where(models.Tag.name == name))
    if tag is None:
        count = db.scalar(select(func.count(models.Tag.id))) or 0
        tag = models.Tag(name=name, color=TAG_COLORS[count % len(TAG_COLORS)])
        db.add(tag)
        db.flush()
    return tag


def meeting_query() -> Select:
    """Base select with every relationship the API serialises eagerly loaded."""
    return select(models.Meeting).options(
        selectinload(models.Meeting.participant_links).selectinload(models.MeetingParticipant.person),
        selectinload(models.Meeting.tags),
        selectinload(models.Meeting.summary),
        selectinload(models.Meeting.action_items),
    )


def get_meeting_detail(db: Session, meeting_id: int) -> models.Meeting | None:
    stmt = (
        meeting_query()
        .where(models.Meeting.id == meeting_id)
        .options(
            selectinload(models.Meeting.segments).selectinload(models.TranscriptSegment.speaker),
            selectinload(models.Meeting.segments)
            .selectinload(models.TranscriptSegment.comments)
            .selectinload(models.Comment.author),
            selectinload(models.Meeting.chapters),
            selectinload(models.Meeting.action_items).selectinload(models.ActionItem.assignee),
            selectinload(models.Meeting.action_items).selectinload(models.ActionItem.segment),
        )
    )
    return db.scalar(stmt)


# --------------------------------------------------------------------------- mutations


def set_participants(
    db: Session, meeting: models.Meeting, names: Iterable[str], host: str | None = None
) -> None:
    unique = list(dict.fromkeys(n.strip() for n in names if n and n.strip()))
    host_name = (host or (unique[0] if unique else "")).lower()
    meeting.participant_links.clear()
    db.flush()
    for name in unique:
        person = get_or_create_person(db, name)
        meeting.participant_links.append(
            models.MeetingParticipant(
                person=person, role="host" if person.name.lower() == host_name else "attendee"
            )
        )


def set_tags(db: Session, meeting: models.Meeting, names: Iterable[str]) -> None:
    unique = list(dict.fromkeys(n.strip().lower() for n in names if n and n.strip()))
    meeting.tags = [get_or_create_tag(db, n) for n in unique]


def replace_segments(db: Session, meeting: models.Meeting, parsed: Sequence[ParsedSegment]) -> None:
    """Replace the transcript; speakers are added as participants automatically."""
    meeting.segments.clear()
    db.flush()
    existing = {p.name.lower() for p in meeting.participants}
    for position, seg in enumerate(parsed):
        speaker = get_or_create_person(db, seg.speaker)
        if speaker.name.lower() not in existing:
            role = "host" if not meeting.participant_links else "attendee"
            meeting.participant_links.append(models.MeetingParticipant(person=speaker, role=role))
            existing.add(speaker.name.lower())
        meeting.segments.append(
            models.TranscriptSegment(
                position=position,
                speaker=speaker,
                start_time=round(seg.start_time or 0, 2),
                end_time=round(seg.end_time or 0, 2),
                text=seg.text,
            )
        )
    meeting.duration_seconds = int(round(parsed[-1].end_time or 0)) if parsed else 0


def regenerate_notes(db: Session, meeting: models.Meeting, replace_action_items: bool = False) -> None:
    """(Re)build summary + chapters (+ action items) from the transcript."""
    db.flush()
    segments = meeting.segments
    notes = generate_notes(
        segments,
        [s.speaker.name if s.speaker else None for s in segments],
        [p.name for p in meeting.participants],
    )

    if meeting.summary is None:
        meeting.summary = models.Summary(overview=notes.overview, notes=notes.notes, generated_by="heuristic")
    else:
        meeting.summary.overview = notes.overview
        meeting.summary.notes = notes.notes
        meeting.summary.generated_by = "heuristic"

    meeting.chapters.clear()
    db.flush()
    for i, ch in enumerate(notes.chapters):
        meeting.chapters.append(
            models.Chapter(position=i, title=ch.title, start_time=ch.start_time, summary=ch.summary)
        )

    if replace_action_items or not meeting.action_items:
        meeting.action_items.clear()
        db.flush()
        for i, item in enumerate(notes.action_items):
            meeting.action_items.append(
                models.ActionItem(
                    position=i,
                    text=item.text,
                    segment=segments[item.segment_index],
                    assignee=get_or_create_person(db, item.assignee) if item.assignee else None,
                )
            )

    if not meeting.tags:
        set_tags(db, meeting, notes.keywords[:3])


def create_meeting(
    db: Session,
    *,
    title: str,
    scheduled_at: datetime | None,
    participants: Sequence[str],
    tags: Sequence[str],
    platform: str,
    source: str,
    segments: Sequence[ParsedSegment],
    generate_summary: bool = True,
) -> models.Meeting:
    meeting = models.Meeting(
        owner=get_default_user(db),
        title=title.strip(),
        scheduled_at=scheduled_at or models.utcnow(),
        platform=platform,
        source=source,
    )
    db.add(meeting)
    set_participants(db, meeting, participants)
    set_tags(db, meeting, tags)
    if segments:
        replace_segments(db, meeting, segments)
        if generate_summary:
            regenerate_notes(db, meeting)
    db.commit()
    return meeting


def segments_from_payload(payload: schemas.MeetingCreate) -> list[ParsedSegment]:
    if payload.segments:
        return fill_timings(
            [ParsedSegment(s.speaker, s.text, s.start_time, s.end_time) for s in payload.segments]
        )
    if payload.transcript_text and payload.transcript_text.strip():
        return parse_transcript(payload.transcript_text)
    return []


# --------------------------------------------------------------------------- listing


def filter_meetings(
    db: Session,
    *,
    q: str | None = None,
    participant: str | None = None,
    tag: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    sort: str = "recent",
    limit: int = 100,
    offset: int = 0,
) -> tuple[list[models.Meeting], int]:
    stmt = meeting_query()
    if q:
        stmt = stmt.where(models.Meeting.title.ilike(f"%{q}%"))
    if participant:
        stmt = stmt.where(
            models.Meeting.participant_links.any(
                models.MeetingParticipant.person.has(
                    or_(
                        models.Person.name.ilike(f"%{participant}%"),
                        models.Person.id == (int(participant) if participant.isdigit() else -1),
                    )
                )
            )
        )
    if tag:
        stmt = stmt.where(models.Meeting.tags.any(models.Tag.name == tag.lower()))
    if date_from:
        stmt = stmt.where(models.Meeting.scheduled_at >= date_from)
    if date_to:
        stmt = stmt.where(models.Meeting.scheduled_at <= date_to)

    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    order = {
        "recent": models.Meeting.scheduled_at.desc(),
        "oldest": models.Meeting.scheduled_at.asc(),
        "longest": models.Meeting.duration_seconds.desc(),
        "title": models.Meeting.title.asc(),
    }.get(sort, models.Meeting.scheduled_at.desc())
    meetings = list(db.scalars(stmt.order_by(order).limit(limit).offset(offset)))
    return meetings, total


# --------------------------------------------------------------------------- serialisation


def action_item_out(item: models.ActionItem) -> schemas.ActionItemOut:
    out = schemas.ActionItemOut.model_validate(item)
    out.start_time = item.segment.start_time if item.segment else None
    return out


def to_list_item(meeting: models.Meeting) -> schemas.MeetingListItem:
    return schemas.MeetingListItem(
        id=meeting.id,
        title=meeting.title,
        scheduled_at=meeting.scheduled_at,
        duration_seconds=meeting.duration_seconds,
        platform=meeting.platform,
        source=meeting.source,
        participants=[schemas.PersonOut.model_validate(p) for p in meeting.participants],
        tags=[schemas.TagOut.model_validate(t) for t in meeting.tags],
        overview=meeting.summary.overview if meeting.summary else "",
        action_item_count=len(meeting.action_items),
        open_action_item_count=sum(1 for a in meeting.action_items if not a.is_completed),
    )


def to_detail(meeting: models.Meeting) -> schemas.MeetingDetail:
    base = to_list_item(meeting)
    host = next((link.person for link in meeting.participant_links if link.role == "host"), None)
    return schemas.MeetingDetail(
        **base.model_dump(),
        media_url=meeting.media_url,
        created_at=meeting.created_at,
        updated_at=meeting.updated_at,
        host=schemas.PersonOut.model_validate(host) if host else None,
        segments=[schemas.SegmentOut.model_validate(s) for s in meeting.segments],
        summary=schemas.SummaryOut.model_validate(meeting.summary) if meeting.summary else None,
        chapters=[schemas.ChapterOut.model_validate(c) for c in meeting.chapters],
        action_items=[action_item_out(a) for a in meeting.action_items],
    )
