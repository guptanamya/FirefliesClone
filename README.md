# Fireflies Clone: AI Meeting Notes & Transcripts

A full-stack clone of the **Fireflies.ai** post-meeting workspace. You can browse a meeting library, open an interactive transcript that stays in sync with a media player, read AI summaries, outlines and action items, search across every meeting, and create, edit and delete meetings by uploading or pasting transcripts.

## Live demo & repository

| | Link |
|---|---|
| Live demo (frontend) | `https://<your-app>.vercel.app` *(add after deploying, see section 6)* |
| Backend API | `https://<your-render-service>.onrender.com/docs` |
| GitHub repository | `https://github.com/<your-username>/FirefliesClone` *(public)* |

### Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | **Next.js 16 (App Router) + TypeScript**, Tailwind CSS v4, framer-motion, lucide-react icons |
| Backend  | **Python 3.12+ / FastAPI**, SQLAlchemy 2 ORM, Pydantic v2 |
| Database | **SQLite** (foreign keys enforced, cascade rules in the schema) |
| Tests    | pytest + FastAPI TestClient |

![Meeting detail](docs/screenshots/meeting-detail.png)

| Home | Meetings library | Dark mode |
|------|------------------|-----------|
| ![Home](docs/screenshots/home.png) | ![Meetings](docs/screenshots/meetings.png) | ![Dark mode](docs/screenshots/dark-mode.png) |

```
FirefliesClone/
├── backend/            FastAPI app, SQLite schema, seed data, tests
├── frontend/           Next.js (TypeScript) app
├── samples/            Example transcripts to upload (.txt, .vtt, .json)
├── docs/screenshots/   UI screenshots
├── render.yaml         Render blueprint for the backend
└── README.md
```

---

## 1. Quick start (local)

**Prerequisites:** Python 3.10+ and Node.js 20+.

### Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m app.seed --reset           # optional: the API also auto-seeds an empty DB on startup
uvicorn app.main:app --reload --port 8000
```

Interactive API docs: **http://localhost:8000/docs**

Run the tests:

```bash
cd backend && pytest -q
```

### Frontend (http://localhost:3000)

```bash
cd frontend
cp .env.example .env.local           # NEXT_PUBLIC_API_URL=http://localhost:8000
npm install
npm run dev                          # or: npm run build && npm start
```

Open http://localhost:3000. Seven sample meetings with full transcripts, summaries, chapters and action items are ready to use. To try the create flow, upload any file from `samples/` with **Upload** or **Capture meeting**.

---

## 2. Features

### Core (must have)
| Area | What's implemented |
|------|--------------------|
| **Meetings library** | Meetings grouped by day with title, time, duration, participant avatars, tags, task progress and an AI overview preview. **Search** by title (debounced), **filter** by participant, topic/tag and date range, and **sort** by most recent, oldest, longest or title. Filters are stored in the URL so views can be shared. |
| **Transcript view** | Speaker-labelled lines with avatars, colours and timestamps. Talk-time % per speaker, which you can click to filter by speaker. |
| **Media player** | A bottom-docked player with play/pause, ±15 s, speed (0.75–2x) and a draggable seek bar. The seek bar doubles as a **speaker timeline** with **chapter markers**. Audio is simulated by a playback clock (see Assumptions). An `<audio>` element can be plugged in through `usePlayer`. |
| **Two-way sync** | Clicking a line or timestamp seeks the player. As the player runs, the active line is highlighted and auto-scrolled into view (**Follow** mode, which pauses when you scroll manually). Action items, outline chapters, topics and search results all jump to their moment. |
| **In-transcript search** | Highlights every match, shows an `n / total` counter, moves between matches with ↑/↓ or Enter/Shift+Enter, and scrolls to the active match. |
| **AI notes** | Keywords, Overview, Notes (bullets) and Topics. The summary can be **edited** or **regenerated** from the transcript. |
| **Action items** | Add, edit (double-click), complete, delete, set assignee and due date. Each item links to the transcript line it came from. You can also create an item from any transcript line with the hover action. |
| **Outline / chapters** | A timeline of chapters. The current chapter is highlighted during playback, and clicking one seeks to it. |
| **CRUD** | Create a meeting by **uploading** (.txt / .vtt / .json, drag-and-drop), **pasting** a transcript, or a **manual form**. Edit the title, date, participants and tags. Delete with a confirmation dialog. All data persists in SQLite. |
| **Speaker analytics** | A Speakers tab computed on the client from the transcript: talk-time share, turns, words per minute and questions per speaker. |
| **Fireflies experience** | Left sidebar with a purple brand accent, top search bar, Home dashboard, modals, dropdown menus, toast notifications, settings with tabs, and "Coming soon" placeholders for the live bot, integrations, analytics and team. |

### Bonus
- **Global search** across all transcripts (`/search`, or press `/` in the top bar). Results are grouped by meeting and deep-link to the exact timestamp (`/meetings/:id?t=42`).
- **Tags / topics**, with filtering from the library, Home and the tag chips themselves.
- **Export** as Markdown, plain text, or notes only (`.md` without the transcript), plus copy summary to clipboard.
- **Comments** on transcript segments (add and delete).
- **Dark mode**, persisted, applied before first paint with no flash, and following the OS preference by default.
- **Cross-meeting Action Items page** with open/completed/all and assignee filters.
- **Keyboard shortcuts:** `Space` play/pause, `/` opens the command palette (`↑/↓` to move, `Enter` to run), `←/→` seek on the waveform, `Esc` closes modals and popovers.

### Design system
- **Colors.** A dark midnight-indigo navigation rail (`#121024`) next to an airy light canvas (`#F7F8FC`, white cards, `#EAE8F4` borders). Dark mode switches to an obsidian-violet palette (`#0B0A14` / `#141222`). The brand gradient (`#7C3AED → #A855F7 → #EC4899`) is used on primary buttons, the playhead and AI accents. All tokens are CSS variables in `src/app/globals.css`, exposed to Tailwind with `@theme`.
- **Motion.** framer-motion drives the sliding tab indicators, modals, dropdowns, toasts, staggered list entrances, task check animations and the outline timeline. CSS keyframes drive the shimmer skeletons, the transcript equalizer and the waveform pulse. `MotionConfig reducedMotion="user"` and a `prefers-reduced-motion` CSS rule turn animation off for people who ask for it.
- **Reusable primitives** live in `components/ui/`: `Tabs`, `Modal`, `Dropdown`, `Toast`, `TaskCheckbox`, `Skeleton`, `AvatarStack`, `MiniWaveform` and `ComingSoon`.
- **Shell.** The sidebar collapses to an icon rail on desktop, and the choice is saved in `localStorage`. The top bar is a command palette: press `/`, use the arrow keys, and press Enter to open a meeting, run a quick action or search every transcript.

---

## 3. Architecture

```
┌─────────────────────────── Next.js (browser) ───────────────────────────┐
│ app/ (routes)            components/                hooks/              │
│  /            Home        layout/  Sidebar, Topbar,  useAsync  (fetch +   │
│  /meetings    Library              AppContext         stale-guard)       │
│  /meetings/id Detail      meetings/ Row, Filters,    usePlayer (playback │
│  /tasks       Tasks                 New/Edit modals   clock)             │
│  /search      Global      meeting/ Transcript, Player,useDebounce        │
│  /uploads, /settings,              Summary, Actions,                     │
│  /integrations, ...                Outline, Header   lib/api.ts (typed   │
│                           ui/      Modal, Toast, ...  REST client)       │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ JSON over HTTP (CORS)
┌──────────────────────────── FastAPI ─────────────────┴──────────────────┐
│ routers/   meetings · action_items · search · meta   (thin HTTP layer)   │
│ services/  meetings.py          business logic, filtering, serialisation │
│            transcript_parser.py .txt / .vtt / .json → segments           │
│            summarizer.py        extractive "AI" notes (pluggable)        │
│            exporter.py          Markdown / TXT rendering                 │
│ schemas.py (Pydantic contract) · models.py (SQLAlchemy) · database.py    │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   ▼
                              SQLite file
```

**Design decisions**
- **Thin routers, fat services.** Routers only validate input and map errors to HTTP codes. The logic lives in `services/` so the API, the upload path and the seed script share it.
- **A pluggable summariser.** `summarizer.generate_notes()` is the seam for AI. The default implementation is deterministic and needs no dependencies: keyword frequency, sentence scoring, time-balanced chapters, and commitment-phrase action items. An LLM call could replace it without touching routes or schema.
- **N+1-safe queries.** `selectinload` eagerly loads every relationship that a response serialises.
- **Client-side data fetching.** All pages fetch from the API. `useAsync` keys requests and ignores stale responses, so fast filter changes never show out-of-order results. Mutations call `invalidate()` from `AppContext` to refresh lists app-wide.
- **Optimistic UI** for toggling and deleting action items, with rollback and an error toast on failure.
- **Transcript sync.** The active segment is found by **binary search** over segment start times on every clock tick, which is O(log n).

---

## 4. Database schema

```mermaid
erDiagram
    users ||--o{ meetings : owns
    users ||--o{ comments : writes
    meetings ||--o{ meeting_participants : has
    people   ||--o{ meeting_participants : attends
    meetings ||--o{ meeting_tags : tagged
    tags     ||--o{ meeting_tags : labels
    meetings ||--o| summaries : "has one"
    meetings ||--o{ chapters : "outline"
    meetings ||--o{ transcript_segments : contains
    people   ||--o{ transcript_segments : speaks
    transcript_segments ||--o{ comments : "commented on"
    meetings ||--o{ action_items : yields
    people   ||--o{ action_items : "assigned to"
    transcript_segments ||--o{ action_items : "source line"
```

| Table | Key columns | Notes |
|-------|-------------|-------|
| `users` | id, name, email (unique) | Account that owns meetings. Auth is mocked, so the first user is "logged in". |
| `people` | id, name (unique, indexed), email | Attendees and speakers. They are kept separate from `users` because most call participants never have an account. |
| `meetings` | id, owner_id → users, title, scheduled_at (idx), duration_seconds, platform, source, media_url, created_at, updated_at | `duration_seconds` is denormalised from the last segment so the library list doesn't aggregate. |
| `meeting_participants` | **PK (meeting_id, person_id)**, role (`host`/`attendee`) | Association object for the M:N relationship, with a role. |
| `tags` | id, name (unique), color | Topics and keywords. |
| `meeting_tags` | **PK (meeting_id, tag_id)** | M:N join table. |
| `transcript_segments` | id, meeting_id, speaker_id → people, position, start_time, end_time, text | `UNIQUE(meeting_id, position)` and an index on `(meeting_id, start_time)` for ordered reads and seeks. |
| `summaries` | id, meeting_id (**unique**: 1:1), overview, notes (markdown), generated_by (`seed`/`heuristic`/`manual`), updated_at | Kept in its own table so AI output can be regenerated independently of the meeting. |
| `chapters` | id, meeting_id, position, title, start_time, summary | `UNIQUE(meeting_id, position)`. |
| `action_items` | id, meeting_id (idx), assignee_id → people, segment_id → transcript_segments, position, text, due_date, is_completed (idx), completed_at, created_at | `segment_id` links each task to the moment it was said. |
| `comments` | id, segment_id (idx) → transcript_segments, author_id → users, body, created_at | Bonus: comments on transcript lines. |

**Integrity rules**
- `PRAGMA foreign_keys=ON` is set on every connection.
- Deleting a meeting cascades to its participants links, tags links, segments, summary, chapters, action items and (through segments) comments, with `ON DELETE CASCADE` and ORM `delete-orphan`.
- Deleting a person or segment that a task references sets the reference to NULL (`ON DELETE SET NULL`), so tasks are never lost.
- Names of people and tags are de-duplicated case-insensitively in the service layer.

---

## 5. API overview

Base URL: `http://localhost:8000`. Full OpenAPI docs are at `/docs`.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/meetings` | List meetings. Query: `q`, `participant`, `tag`, `date_from`, `date_to`, `sort` (`recent`/`oldest`/`longest`/`title`), `limit`, `offset`. |
| POST | `/api/meetings` | Create from JSON: `{title, scheduled_at?, participants[], tags[], transcript_text? or segments[]?}`. Generates AI notes. |
| POST | `/api/meetings/upload` | Multipart upload: `file` (.txt/.vtt/.json ≤ 2 MB), plus optional `title`, `participants`, `tags`, `scheduled_at`. |
| GET | `/api/meetings/{id}` | Full detail: segments (with comments), summary, chapters, action items. |
| PATCH | `/api/meetings/{id}` | Update the title, date, participants or tags. |
| DELETE | `/api/meetings/{id}` | Delete the meeting and everything that belongs to it. |
| POST | `/api/meetings/{id}/summary/regenerate` | Rebuild the summary and chapters from the transcript (`?replace_action_items=true` to also rebuild tasks). |
| PUT | `/api/meetings/{id}/summary` | Manually edit the overview and notes. |
| GET | `/api/meetings/{id}/export?format=md\|txt&include_transcript=` | Download the meeting as Markdown or text. |
| GET | `/api/action-items?completed=` | Cross-meeting task list. |
| POST | `/api/meetings/{id}/action-items` | Add a task `{text, assignee_name?, due_date?, segment_id?}`. |
| PATCH | `/api/action-items/{id}` | Edit the text, assignee or due date, or complete the task. |
| DELETE | `/api/action-items/{id}` | Delete a task. |
| POST | `/api/segments/{id}/comments` | Comment on a transcript line. |
| DELETE | `/api/comments/{id}` | Delete a comment. |
| GET | `/api/search?q=` | Global search: title matches plus transcript hits with timestamps. |
| GET | `/api/people`, `/api/tags` | Filter options, with meeting counts. |
| GET | `/api/stats` | Numbers for the Home dashboard. |
| GET | `/api/me` | The default (mock) user. |
| GET | `/api/health` | Health check. |

Errors use standard codes: `404` not found, `415` wrong file type, `413` file too large, `422` validation or parse error. Each comes with a JSON `detail` message that the UI shows in a toast.

### Transcript upload formats
```text
# .txt: "Speaker: text" per line, timestamps optional
[00:01:05] Priya Sharma: Let's start with the roadmap.
Daniel: Sounds good.

# .vtt: WebVTT with <v Speaker> voice tags or "Speaker: text" cues
00:00:01.000 --> 00:00:04.000
<v Priya>Let's start.</v>

# .json: a list, or {"segments": [...]}
[{"speaker": "Priya", "start": 1.0, "end": 4.0, "text": "Let's start."}]
```
When a format has no timings, they are estimated from word count (about 155 wpm). Speakers are added as participants automatically.

---

## 6. Deployment

### Backend on Render
1. Push the repo to GitHub.
2. In Render, choose **New → Blueprint** and select the repo. `render.yaml` configures the service with `rootDir: backend`. Or create a **Web Service** by hand:
   - Root directory: `backend`
   - Build: `pip install -r requirements.txt`
   - Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Env: `PYTHON_VERSION=3.12.7`, `AUTO_SEED=true`, `CORS_ORIGINS=https://<your-app>.vercel.app` (or `*`)
3. Note the URL, for example `https://fireflies-clone-api.onrender.com`.

> On Render's free tier the disk is ephemeral, so the SQLite file resets on redeploys and restarts. `AUTO_SEED=true` re-seeds the sample data on boot so the demo always works. For durable data, attach a Render Disk and set `DATABASE_URL=sqlite:////var/data/fireflies.db`.

### Frontend on Vercel
1. Import the repo in Vercel and set **Root Directory** to `frontend`. Vercel detects Next.js.
2. Add the environment variable `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`.
3. Deploy. If you restricted `CORS_ORIGINS`, make sure it includes the Vercel domain.

---

## 7. Assumptions & trade-offs
- **No real audio or speech-to-text.** The player is driven by a simulated playback clock (`hooks/usePlayer.ts`) that runs for the transcript's length, so seeking, speed, sync and the timeline all behave as they would with audio. If `media_url` were set, the same hook can drive a real `<audio>` element.
- **AI notes are extractive and run locally** (no API keys needed). The seeded meetings have hand-written summaries. Uploaded and pasted transcripts get heuristic summaries, chapters, keywords and action items. They are clearly labelled and can be edited or regenerated.
- **Single default user.** Authentication, sharing, integrations, analytics and the live meeting bot are "Coming soon" placeholders, as the brief allows.
- **Sample meetings are short** (2–4 minutes of dialogue each), so the transcripts stay readable in a demo. Timings are derived from word counts.
- **Search** uses SQL `LIKE`, which is plenty for a demo dataset. In production, SQLite FTS5 or a search engine would add ranking.
- **Original work.** All code, the logo mark and the sample content (people, companies, dialogue) were written for this project. The UI follows Fireflies' layout and patterns (left nav, notebook list, AI notes beside the transcript, a docked player) without using any of its assets.
