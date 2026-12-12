"""/api/meetings — meeting CRUD, upload, summary regeneration and export."""
from __future__ import annotations

import re
from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..services import exporter
from ..services import meetings as svc
from ..services.transcript_parser import TranscriptParseError, parse_transcript

router = APIRouter(prefix="/api/meetings", tags=["meetings"])

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
ALLOWED_EXTENSIONS = (".txt", ".vtt", ".json")


def _get_or_404(db: Session, meeting_id: int) -> models.Meeting:
    meeting = svc.get_meeting_detail(db, meeting_id)
    if meeting is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found")
    return meeting


def _split_csv(value: str | None) -> list[str]:
    return [v.strip() for v in (value or "").split(",") if v.strip()]


@router.get("", response_model=schemas.MeetingList)
def list_meetings(
    q: str | None = Query(None, description="Case-insensitive title search"),
    participant: str | None = Query(None, description="Participant name (partial) or id"),
    tag: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    sort: str = Query("recent", pattern="^(recent|oldest|longest|title)$"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    meetings, total = svc.filter_meetings(
        db, q=q, participant=participant, tag=tag, date_from=date_from, date_to=date_to,
        sort=sort, limit=limit, offset=offset,
    )
    return schemas.MeetingList(items=[svc.to_list_item(m) for m in meetings], total=total)


@router.post("", response_model=schemas.MeetingDetail, status_code=status.HTTP_201_CREATED)
def create_meeting(payload: schemas.MeetingCreate, db: Session = Depends(get_db)):
    try:
        segments = svc.segments_from_payload(payload)
    except TranscriptParseError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    meeting = svc.create_meeting(
        db,
        title=payload.title,
        scheduled_at=payload.scheduled_at,
        participants=payload.participants,
        tags=payload.tags,
        platform=payload.platform,
        source="paste" if payload.transcript_text else "form",
        segments=segments,
        generate_summary=payload.generate_summary,
    )
    return svc.to_detail(_get_or_404(db, meeting.id))


@router.post("/upload", response_model=schemas.MeetingDetail, status_code=status.HTTP_201_CREATED)
async def upload_meeting(
    file: UploadFile = File(...),
    title: str | None = Form(None),
    scheduled_at: datetime | None = Form(None),
    participants: str | None = Form(None, description="Comma-separated names"),
    tags: str | None = Form(None, description="Comma-separated tags"),
    db: Session = Depends(get_db),
):
    filename = file.filename or "transcript.txt"
    if not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Upload a .txt, .vtt or .json transcript")
    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Transcript file is larger than 2 MB")
    try:
        segments = parse_transcript(raw.decode("utf-8-sig"), filename)
    except UnicodeDecodeError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "File must be UTF-8 text") from exc
    except TranscriptParseError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc

    default_title = re.sub(r"[_\-]+", " ", filename.rsplit(".", 1)[0]).strip().title()
    meeting = svc.create_meeting(
        db,
        title=(title or "").strip() or default_title or "Uploaded meeting",
        scheduled_at=scheduled_at,
        participants=_split_csv(participants),
        tags=_split_csv(tags),
        platform="upload",
        source="upload",
        segments=segments,
    )
    return svc.to_detail(_get_or_404(db, meeting.id))


@router.get("/{meeting_id}", response_model=schemas.MeetingDetail)
def get_meeting(meeting_id: int, db: Session = Depends(get_db)):
    return svc.to_detail(_get_or_404(db, meeting_id))


@router.patch("/{meeting_id}", response_model=schemas.MeetingDetail)
def update_meeting(meeting_id: int, payload: schemas.MeetingUpdate, db: Session = Depends(get_db)):
    meeting = _get_or_404(db, meeting_id)
    if payload.title is not None:
        meeting.title = payload.title.strip()
    if payload.scheduled_at is not None:
        meeting.scheduled_at = payload.scheduled_at
    if payload.participants is not None:
        host = next((l.person.name for l in meeting.participant_links if l.role == "host"), None)
        svc.set_participants(db, meeting, payload.participants, host=host)
    if payload.tags is not None:
        svc.set_tags(db, meeting, payload.tags)
    meeting.updated_at = models.utcnow()
    db.commit()
    db.expire_all()
    return svc.to_detail(_get_or_404(db, meeting_id))


@router.delete("/{meeting_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_meeting(meeting_id: int, db: Session = Depends(get_db)):
    meeting = _get_or_404(db, meeting_id)
    db.delete(meeting)
    db.commit()


# --------------------------------------------------------------------------- AI notes


@router.post("/{meeting_id}/summary/regenerate", response_model=schemas.MeetingDetail)
def regenerate_summary(
    meeting_id: int,
    replace_action_items: bool = False,
    db: Session = Depends(get_db),
):
    meeting = _get_or_404(db, meeting_id)
    if not meeting.segments:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Meeting has no transcript to summarise")
    svc.regenerate_notes(db, meeting, replace_action_items=replace_action_items)
    db.commit()
    db.expire_all()
    return svc.to_detail(_get_or_404(db, meeting_id))


@router.put("/{meeting_id}/summary", response_model=schemas.SummaryOut)
def update_summary(meeting_id: int, payload: schemas.SummaryUpdate, db: Session = Depends(get_db)):
    meeting = _get_or_404(db, meeting_id)
    if meeting.summary is None:
        meeting.summary = models.Summary(overview="", notes="")
    if payload.overview is not None:
        meeting.summary.overview = payload.overview
    if payload.notes is not None:
        meeting.summary.notes = payload.notes
    meeting.summary.generated_by = "manual"
    db.commit()
    return meeting.summary


# --------------------------------------------------------------------------- export


@router.get("/{meeting_id}/export", response_class=PlainTextResponse)
def export_meeting(
    meeting_id: int,
    format: str = Query("md", pattern="^(md|txt)$"),
    include_transcript: bool = True,
    db: Session = Depends(get_db),
):
    meeting = _get_or_404(db, meeting_id)
    if format == "md":
        body, media_type = exporter.to_markdown(meeting, include_transcript), "text/markdown"
    else:
        body, media_type = exporter.to_text(meeting, include_transcript), "text/plain"
    slug = re.sub(r"[^a-z0-9]+", "-", meeting.title.lower()).strip("-") or "meeting"
    return PlainTextResponse(
        body,
        media_type=f"{media_type}; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{slug}.{format}"'},
    )
