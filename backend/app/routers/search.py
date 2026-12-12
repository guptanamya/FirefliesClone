"""/api/search — global search across meeting titles and transcript text."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .. import models, schemas
from ..database import get_db
from ..services import meetings as svc

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("", response_model=schemas.SearchResults)
def global_search(
    q: str = Query(..., min_length=1),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    pattern = f"%{q.strip()}%"
    title_matches, _ = svc.filter_meetings(db, q=q.strip(), limit=10)

    hit_filter = models.TranscriptSegment.text.ilike(pattern)
    total_hits = db.scalar(select(func.count(models.TranscriptSegment.id)).where(hit_filter)) or 0
    segments = db.scalars(
        select(models.TranscriptSegment)
        .join(models.Meeting)
        .where(hit_filter)
        .options(selectinload(models.TranscriptSegment.speaker), selectinload(models.TranscriptSegment.meeting))
        .order_by(models.Meeting.scheduled_at.desc(), models.TranscriptSegment.position)
        .limit(limit)
    )
    hits = [
        schemas.SearchHit(
            meeting_id=s.meeting_id,
            meeting_title=s.meeting.title,
            scheduled_at=s.meeting.scheduled_at,
            segment_id=s.id,
            start_time=s.start_time,
            speaker=s.speaker.name if s.speaker else None,
            text=s.text,
        )
        for s in segments
    ]
    return schemas.SearchResults(
        query=q,
        title_matches=[svc.to_list_item(m) for m in title_matches],
        transcript_hits=hits,
        total_hits=total_hits,
    )
