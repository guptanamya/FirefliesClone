"""Supporting endpoints: current user, people, tags, dashboard stats, comments."""
from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..database import get_db
from ..services import meetings as svc

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/me", response_model=schemas.UserOut)
def current_user(db: Session = Depends(get_db)):
    user = svc.get_default_user(db)
    db.commit()
    return user


@router.get("/people", response_model=list[schemas.PersonWithCount])
def list_people(db: Session = Depends(get_db)):
    count = func.count(models.MeetingParticipant.meeting_id)
    rows = db.execute(
        select(models.Person, count.label("n"))
        .join(models.MeetingParticipant, isouter=True)
        .group_by(models.Person.id)
        .having(count > 0)
        .order_by(count.desc(), models.Person.name)
    )
    return [schemas.PersonWithCount(id=p.id, name=p.name, email=p.email, meeting_count=n) for p, n in rows]


@router.get("/tags", response_model=list[schemas.TagWithCount])
def list_tags(db: Session = Depends(get_db)):
    count = func.count(models.meeting_tags.c.meeting_id)
    rows = db.execute(
        select(models.Tag, count.label("n"))
        .join(models.meeting_tags, isouter=True)
        .group_by(models.Tag.id)
        .having(count > 0)
        .order_by(count.desc(), models.Tag.name)
    )
    return [schemas.TagWithCount(id=t.id, name=t.name, color=t.color, meeting_count=n) for t, n in rows]


@router.get("/stats", response_model=schemas.DashboardStats)
def dashboard_stats(db: Session = Depends(get_db)):
    now = models.utcnow()
    week_ago = now - timedelta(days=7)
    return schemas.DashboardStats(
        meeting_count=db.scalar(select(func.count(models.Meeting.id))) or 0,
        total_minutes=round((db.scalar(select(func.sum(models.Meeting.duration_seconds))) or 0) / 60),
        open_action_items=db.scalar(
            select(func.count(models.ActionItem.id)).where(models.ActionItem.is_completed.is_(False))
        ) or 0,
        completed_action_items=db.scalar(
            select(func.count(models.ActionItem.id)).where(models.ActionItem.is_completed.is_(True))
        ) or 0,
        people_count=db.scalar(select(func.count(func.distinct(models.MeetingParticipant.person_id)))) or 0,
        meetings_this_week=db.scalar(
            select(func.count(models.Meeting.id)).where(models.Meeting.scheduled_at >= week_ago)
        ) or 0,
    )


# --------------------------------------------------------------------------- comments


@router.post(
    "/segments/{segment_id}/comments",
    response_model=schemas.CommentOut,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(segment_id: int, payload: schemas.CommentCreate, db: Session = Depends(get_db)):
    if db.get(models.TranscriptSegment, segment_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Transcript segment not found")
    comment = models.Comment(segment_id=segment_id, author=svc.get_default_user(db), body=payload.body.strip())
    db.add(comment)
    db.commit()
    return db.scalar(
        select(models.Comment).where(models.Comment.id == comment.id).options(selectinload(models.Comment.author))
    )


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(comment_id: int, db: Session = Depends(get_db)):
    comment = db.get(models.Comment, comment_id)
    if comment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Comment not found")
    db.delete(comment)
    db.commit()
