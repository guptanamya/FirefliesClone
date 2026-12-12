// Mirrors backend/app/schemas.py

export interface Person {
  id: number;
  name: string;
  email: string | null;
}

export interface PersonWithCount extends Person {
  meeting_count: number;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface TagWithCount extends Tag {
  meeting_count: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
}

export interface Comment {
  id: number;
  body: string;
  created_at: string;
  author: User;
}

export interface Segment {
  id: number;
  position: number;
  start_time: number;
  end_time: number;
  text: string;
  speaker: Person | null;
  comments: Comment[];
}

export interface Summary {
  overview: string;
  notes: string;
  generated_by: "seed" | "heuristic" | "manual" | string;
  updated_at: string;
}

export interface Chapter {
  id: number;
  position: number;
  title: string;
  start_time: number;
  summary: string;
}

export interface ActionItem {
  id: number;
  meeting_id: number;
  text: string;
  is_completed: boolean;
  completed_at: string | null;
  due_date: string | null;
  assignee: Person | null;
  segment_id: number | null;
  start_time: number | null;
  created_at: string;
}

export interface ActionItemWithMeeting extends ActionItem {
  meeting_title: string;
}

export interface MeetingListItem {
  id: number;
  title: string;
  scheduled_at: string;
  duration_seconds: number;
  platform: string;
  source: string;
  participants: Person[];
  tags: Tag[];
  overview: string;
  action_item_count: number;
  open_action_item_count: number;
}

export interface MeetingDetail extends MeetingListItem {
  media_url: string | null;
  created_at: string;
  updated_at: string;
  host: Person | null;
  segments: Segment[];
  summary: Summary | null;
  chapters: Chapter[];
  action_items: ActionItem[];
}

export interface MeetingList {
  items: MeetingListItem[];
  total: number;
}

export interface SearchHit {
  meeting_id: number;
  meeting_title: string;
  scheduled_at: string;
  segment_id: number;
  start_time: number;
  speaker: string | null;
  text: string;
}

export interface SearchResults {
  query: string;
  title_matches: MeetingListItem[];
  transcript_hits: SearchHit[];
  total_hits: number;
}

export interface DashboardStats {
  meeting_count: number;
  total_minutes: number;
  open_action_items: number;
  completed_action_items: number;
  people_count: number;
  meetings_this_week: number;
}

export type SortOption = "recent" | "oldest" | "longest" | "title";

export interface MeetingFilters {
  q?: string;
  participant?: string;
  tag?: string;
  date_from?: string;
  date_to?: string;
  sort?: SortOption;
}

export interface MeetingCreateInput {
  title: string;
  scheduled_at?: string | null;
  participants: string[];
  tags: string[];
  transcript_text?: string;
  segments?: { speaker: string; text: string; start_time?: number | null }[];
}

export interface MeetingUpdateInput {
  title?: string;
  scheduled_at?: string;
  participants?: string[];
  tags?: string[];
}

export interface ActionItemInput {
  text?: string;
  assignee_name?: string | null;
  due_date?: string | null;
  is_completed?: boolean;
  segment_id?: number | null;
}
