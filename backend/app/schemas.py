"""Pydantic request / response models (the public API contract)."""
from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------------------------------- people / tags


class PersonOut(ORMModel):
    id: int
    name: str
    email: str | None = None


class PersonWithCount(PersonOut):
    meeting_count: int


class TagOut(ORMModel):
    id: int
    name: str
    color: str


class TagWithCount(TagOut):
    meeting_count: int


class UserOut(ORMModel):
    id: int
    name: str
    email: str


# --------------------------------------------------------------------------- transcript


class CommentOut(ORMModel):
    id: int
    body: str
    created_at: datetime
    author: UserOut


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class SegmentOut(ORMModel):
    id: int
    position: int
    start_time: float
    end_time: float
    text: str
    speaker: PersonOut | None = None
    comments: list[CommentOut] = []


# --------------------------------------------------------------------------- AI notes


class SummaryOut(ORMModel):
    overview: str
    notes: str
    generated_by: str
    updated_at: datetime


class SummaryUpdate(BaseModel):
    overview: str | None = None
    notes: str | None = None


class ChapterOut(ORMModel):
    id: int
    position: int
    title: str
    start_time: float
    summary: str


# --------------------------------------------------------------------------- action items


class ActionItemOut(ORMModel):
    id: int
    meeting_id: int
    text: str
    is_completed: bool
    completed_at: datetime | None
    due_date: date | None
    assignee: PersonOut | None = None
    segment_id: int | None
    start_time: float | None = None
    created_at: datetime


class ActionItemWithMeeting(ActionItemOut):
    meeting_title: str


class ActionItemCreate(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    assignee_name: str | None = None
    due_date: date | None = None
    segment_id: int | None = None


class ActionItemUpdate(BaseModel):
    text: str | None = Field(default=None, min_length=1, max_length=1000)
    assignee_name: str | None = None  # "" clears the assignee
    due_date: date | None = None
    is_completed: bool | None = None


# --------------------------------------------------------------------------- meetings


class MeetingListItem(ORMModel):
    id: int
    title: str
    scheduled_at: datetime
    duration_seconds: int
    platform: str
    source: str
    participants: list[PersonOut]
    tags: list[TagOut]
    overview: str = ""
    action_item_count: int = 0
    open_action_item_count: int = 0


class MeetingList(BaseModel):
    items: list[MeetingListItem]
    total: int


class MeetingDetail(MeetingListItem):
    media_url: str | None
    created_at: datetime
    updated_at: datetime
    host: PersonOut | None = None
    segments: list[SegmentOut]
    summary: SummaryOut | None
    chapters: list[ChapterOut]
    action_items: list[ActionItemOut]


class SegmentIn(BaseModel):
    speaker: str = Field(min_length=1, max_length=120)
    text: str = Field(min_length=1)
    start_time: float | None = Field(default=None, ge=0)
    end_time: float | None = Field(default=None, ge=0)


class MeetingCreate(BaseModel):
    """Create from a form. Provide either raw transcript text or segments."""

    title: str = Field(min_length=1, max_length=255)
    scheduled_at: datetime | None = None
    participants: list[str] = []
    tags: list[str] = []
    platform: str = "upload"
    transcript_text: str | None = None
    segments: list[SegmentIn] | None = None
    generate_summary: bool = True


class MeetingUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=255)
    scheduled_at: datetime | None = None
    participants: list[str] | None = None
    tags: list[str] | None = None


# --------------------------------------------------------------------------- search / dashboard


class SearchHit(BaseModel):
    meeting_id: int
    meeting_title: str
    scheduled_at: datetime
    segment_id: int
    start_time: float
    speaker: str | None
    text: str


class SearchResults(BaseModel):
    query: str
    title_matches: list[MeetingListItem]
    transcript_hits: list[SearchHit]
    total_hits: int


class DashboardStats(BaseModel):
    meeting_count: int
    total_minutes: int
    open_action_items: int
    completed_action_items: int
    people_count: int
    meetings_this_week: int
