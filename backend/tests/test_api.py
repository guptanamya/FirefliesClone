"""API smoke tests. Run from backend/: `pytest -q`."""
import os
import tempfile

import pytest

# Use an isolated database for tests (must be set before importing the app).
_tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp.name}"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

TXT = (
    "[00:00] Alice: Welcome, let's review the budget for the marketing launch.\n"
    "[00:10] Bob: I'll send the updated budget spreadsheet by Friday.\n"
    "Alice: We need to finalize the vendor list for the launch too.\n"
)
VTT = "WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n<v Carol>We need to ship the dashboard.</v>\n\n00:00:05.000 --> 00:00:09.000\nDave: I'll take the charts work.\n"


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # lifespan creates tables and seeds
        yield c


def test_seeded_library(client):
    data = client.get("/api/meetings").json()
    assert data["total"] >= 7
    titles = [m["title"] for m in data["items"]]
    assert titles[0] == "Q1 Product Roadmap Planning"  # sorted by recency


def test_filters(client):
    assert client.get("/api/meetings", params={"participant": "Ravi"}).json()["total"] == 3
    assert client.get("/api/meetings", params={"tag": "engineering"}).json()["total"] == 3
    assert client.get("/api/meetings", params={"q": "standup"}).json()["total"] == 1


def test_meeting_detail(client):
    m = client.get("/api/meetings/1").json()
    assert m["segments"] and m["summary"] and m["chapters"] and m["action_items"]
    starts = [s["start_time"] for s in m["segments"]]
    assert starts == sorted(starts)


def test_create_from_text_generates_notes(client):
    r = client.post("/api/meetings", json={"title": "Budget", "transcript_text": TXT})
    assert r.status_code == 201
    m = r.json()
    assert {p["name"] for p in m["participants"]} == {"Alice", "Bob"}
    assert m["summary"]["overview"]
    assert any("spreadsheet" in a["text"] for a in m["action_items"])


def test_upload_vtt_and_reject_bad_type(client):
    r = client.post("/api/meetings/upload", files={"file": ("team_sync.vtt", VTT, "text/vtt")})
    assert r.status_code == 201
    assert r.json()["title"] == "Team Sync"
    bad = client.post("/api/meetings/upload", files={"file": ("x.pdf", "x", "application/pdf")})
    assert bad.status_code == 415


def test_update_and_delete_meeting(client):
    mid = client.post("/api/meetings", json={"title": "Temp", "transcript_text": TXT}).json()["id"]
    r = client.patch(f"/api/meetings/{mid}", json={"title": "Renamed", "participants": ["Alice", "Zoe"], "tags": ["finance"]})
    assert r.json()["title"] == "Renamed"
    assert [t["name"] for t in r.json()["tags"]] == ["finance"]
    assert client.delete(f"/api/meetings/{mid}").status_code == 204
    assert client.get(f"/api/meetings/{mid}").status_code == 404


def test_action_item_crud(client):
    r = client.post("/api/meetings/1/action-items", json={"text": "Follow up", "assignee_name": "Mei Lin"})
    assert r.status_code == 201
    item = r.json()
    r = client.patch(f"/api/action-items/{item['id']}", json={"is_completed": True})
    assert r.json()["is_completed"] and r.json()["completed_at"]
    assert client.delete(f"/api/action-items/{item['id']}").status_code == 204


def test_global_search_and_export(client):
    res = client.get("/api/search", params={"q": "pricing"}).json()
    assert res["total_hits"] > 0
    md = client.get("/api/meetings/1/export", params={"format": "md"})
    assert md.status_code == 200 and md.text.startswith("# Q1 Product Roadmap Planning")


def test_comments(client):
    seg_id = client.get("/api/meetings/2").json()["segments"][0]["id"]
    c = client.post(f"/api/segments/{seg_id}/comments", json={"body": "Nice"}).json()
    assert client.delete(f"/api/comments/{c['id']}").status_code == 204
