"""Action items: nested create/list under a meeting, flat update/delete."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..database import get_db
from ..services import meetings as svc

router = APIRouter(prefix="/api", tags=["action items"])


def _load_item(db: Session, item_id: int) -> models.ActionItem:
    item = db.scalar(
        select(models.ActionItem)
        .where(models.ActionItem.id == item_id)
        .options(selectinload(models.ActionItem.assignee), selectinload(models.ActionItem.segment))
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Action item not found")
    return item


@router.get("/action-items", response_model=list[schemas.ActionItemWithMeeting])
def list_all_action_items(
    completed: bool | None = Query(None, description="Filter by completion state"),
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Cross-meeting task list (used by the Home dashboard)."""
    stmt = (
        select(models.ActionItem)
        .join(models.Meeting)
        .options(
            selectinload(models.ActionItem.assignee),
            selectinload(models.ActionItem.segment),
            selectinload(models.ActionItem.meeting),
        )
        .order_by(models.Meeting.scheduled_at.desc(), models.ActionItem.position)
        .limit(limit)
    )
    if completed is not None:
        stmt = stmt.where(models.ActionItem.is_completed == completed)
    return [
        schemas.ActionItemWithMeeting(**svc.action_item_out(i).model_dump(), meeting_title=i.meeting.title)
        for i in db.scalars(stmt)
    ]


@router.post(
    "/meetings/{meeting_id}/action-items",
    response_model=schemas.ActionItemOut,
    status_code=status.HTTP_201_CREATED,
)
def create_action_item(meeting_id: int, payload: schemas.ActionItemCreate, db: Session = Depends(get_db)):
    meeting = db.get(models.Meeting, meeting_id)
    if meeting is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Meeting not found")
    if payload.segment_id is not None:
        segment = db.get(models.TranscriptSegment, payload.segment_id)
        if segment is None or segment.meeting_id != meeting_id:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Segment does not belong to this meeting")
    next_pos = db.scalar(
        select(func.coalesce(func.max(models.ActionItem.position), -1) + 1).where(
            models.ActionItem.meeting_id == meeting_id
        )
    )
    item = models.ActionItem(
        meeting_id=meeting_id,
        position=next_pos,
        text=payload.text.strip(),
        due_date=payload.due_date,
        segment_id=payload.segment_id,
        assignee=svc.get_or_create_person(db, payload.assignee_name) if payload.assignee_name else None,
    )
    db.add(item)
    db.commit()
    return svc.action_item_out(_load_item(db, item.id))


@router.patch("/action-items/{item_id}", response_model=schemas.ActionItemOut)
def update_action_item(item_id: int, payload: schemas.ActionItemUpdate, db: Session = Depends(get_db)):
    item = _load_item(db, item_id)
    fields = payload.model_fields_set
    if payload.text is not None:
        item.text = payload.text.strip()
    if "due_date" in fields:
        item.due_date = payload.due_date
    if "assignee_name" in fields:
        name = (payload.assignee_name or "").strip()
        item.assignee = svc.get_or_create_person(db, name) if name else None
    if payload.is_completed is not None and payload.is_completed != item.is_completed:
        item.is_completed = payload.is_completed
        item.completed_at = models.utcnow() if payload.is_completed else None
    db.commit()
    return svc.action_item_out(_load_item(db, item_id))


@router.delete("/action-items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_action_item(item_id: int, db: Session = Depends(get_db)):
    item = _load_item(db, item_id)
    db.delete(item)
    db.commit()
