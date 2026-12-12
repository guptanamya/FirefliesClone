"""Seed the database with sample meetings.

Usage (from the backend/ folder):

    python -m app.seed           # seed only if the DB is empty
    python -m app.seed --reset   # drop all tables and reseed
"""
from __future__ import annotations

import random
import sys
from datetime import timedelta

from sqlalchemy.orm import Session

from . import models
from .database import Base, SessionLocal, engine
from .seed_data import MEETINGS
from .services import meetings as svc
from .services.transcript_parser import ParsedSegment

WORDS_PER_SECOND = 2.5


def _timed_segments(lines: list[tuple[str, str]], rng: random.Random) -> list[ParsedSegment]:
    """Give seeded lines realistic, deterministic timings."""
    cursor = rng.uniform(1.0, 3.0)
    segments = []
    for speaker, text in lines:
        duration = max(2.0, len(text.split()) / WORDS_PER_SECOND * rng.uniform(0.9, 1.15))
        segments.append(ParsedSegment(speaker, text, round(cursor, 2), round(cursor + duration, 2)))
        cursor += duration + rng.uniform(0.4, 1.8)
    return segments


def seed_database(db: Session) -> int:
    rng = random.Random(42)
    user = svc.get_default_user(db)
    svc.get_or_create_person(db, user.name).email = user.email
    now = models.utcnow().replace(minute=0, second=0, microsecond=0)

    for spec in MEETINGS:
        segments = _timed_segments(spec["transcript"], rng)
        scheduled = (now - timedelta(days=spec["days_ago"])).replace(hour=spec["hour"])
        meeting = models.Meeting(
            owner=user,
            title=spec["title"],
            scheduled_at=scheduled,
            platform=spec["platform"],
            source="seed",
        )
        db.add(meeting)
        svc.set_participants(db, meeting, spec["participants"], host=spec["host"])
        svc.set_tags(db, meeting, spec["tags"])
        svc.replace_segments(db, meeting, segments)
        db.flush()

        meeting.summary = models.Summary(
            overview=spec["overview"], notes=spec["notes"], generated_by="seed"
        )
        for pos, (seg_idx, title, summary) in enumerate(spec["chapters"]):
            meeting.chapters.append(
                models.Chapter(
                    position=pos, title=title, summary=summary,
                    start_time=meeting.segments[seg_idx].start_time,
                )
            )
        for pos, (text, assignee, seg_idx, done, due_in) in enumerate(spec["action_items"]):
            meeting.action_items.append(
                models.ActionItem(
                    position=pos,
                    text=text,
                    assignee=svc.get_or_create_person(db, assignee),
                    segment=meeting.segments[seg_idx],
                    is_completed=done,
                    completed_at=scheduled + timedelta(days=1) if done else None,
                    due_date=(scheduled + timedelta(days=due_in)).date(),
                )
            )

    # One sample comment so the feature is discoverable.
    first = db.query(models.Meeting).filter_by(title=MEETINGS[0]["title"]).one()
    first.segments[3].comments.append(
        models.Comment(author=user, body="Key stat for the board deck: 9 of 12 advisory accounts want search.")
    )
    db.commit()
    return len(MEETINGS)


def main() -> None:
    if "--reset" in sys.argv:
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.query(models.Meeting).count() and "--reset" not in sys.argv:
            print("Database already has meetings; use --reset to reseed.")
            return
        count = seed_database(db)
        print(f"Seeded {count} meetings.")


if __name__ == "__main__":
    main()
