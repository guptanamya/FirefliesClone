/**
 * Thin typed client for the FastAPI backend. Every network call in the app
 * goes through here so error handling and the base URL live in one place.
 */
import type {
  ActionItem,
  ActionItemInput,
  ActionItemWithMeeting,
  Comment,
  DashboardStats,
  MeetingCreateInput,
  MeetingDetail,
  MeetingFilters,
  MeetingList,
  MeetingUpdateInput,
  PersonWithCount,
  SearchResults,
  Summary,
  TagWithCount,
  User,
} from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: isForm ? init.headers : { "Content-Type": "application/json", ...init.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the API server. Is the backend running?", 0);
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail)) message = body.detail.map((d: { msg: string }) => d.msg).join(", ");
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function qs(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  // meetings
  listMeetings: (filters: MeetingFilters = {}) => request<MeetingList>(`/api/meetings${qs(filters)}`),
  getMeeting: (id: number) => request<MeetingDetail>(`/api/meetings/${id}`),
  createMeeting: (input: MeetingCreateInput) => request<MeetingDetail>("/api/meetings", { method: "POST", body: json(input) }),
  uploadMeeting: (file: File, meta: { title?: string; participants?: string; tags?: string; scheduled_at?: string }) => {
    const form = new FormData();
    form.append("file", file);
    Object.entries(meta).forEach(([k, v]) => v && form.append(k, v));
    return request<MeetingDetail>("/api/meetings/upload", { method: "POST", body: form });
  },
  updateMeeting: (id: number, input: MeetingUpdateInput) =>
    request<MeetingDetail>(`/api/meetings/${id}`, { method: "PATCH", body: json(input) }),
  deleteMeeting: (id: number) => request<void>(`/api/meetings/${id}`, { method: "DELETE" }),

  // AI notes
  regenerateSummary: (id: number, replaceActionItems = false) =>
    request<MeetingDetail>(`/api/meetings/${id}/summary/regenerate${qs({ replace_action_items: replaceActionItems })}`, {
      method: "POST",
    }),
  updateSummary: (id: number, input: { overview?: string; notes?: string }) =>
    request<Summary>(`/api/meetings/${id}/summary`, { method: "PUT", body: json(input) }),
  exportUrl: (id: number, format: "md" | "txt", includeTranscript = true) =>
    `${API_URL}/api/meetings/${id}/export${qs({ format, include_transcript: includeTranscript })}`,

  // action items
  listActionItems: (completed?: boolean) => request<ActionItemWithMeeting[]>(`/api/action-items${qs({ completed })}`),
  createActionItem: (meetingId: number, input: ActionItemInput & { text: string }) =>
    request<ActionItem>(`/api/meetings/${meetingId}/action-items`, { method: "POST", body: json(input) }),
  updateActionItem: (id: number, input: ActionItemInput) =>
    request<ActionItem>(`/api/action-items/${id}`, { method: "PATCH", body: json(input) }),
  deleteActionItem: (id: number) => request<void>(`/api/action-items/${id}`, { method: "DELETE" }),

  // comments
  addComment: (segmentId: number, body: string) =>
    request<Comment>(`/api/segments/${segmentId}/comments`, { method: "POST", body: json({ body }) }),
  deleteComment: (id: number) => request<void>(`/api/comments/${id}`, { method: "DELETE" }),

  // meta
  me: () => request<User>("/api/me"),
  people: () => request<PersonWithCount[]>("/api/people"),
  tags: () => request<TagWithCount[]>("/api/tags"),
  stats: () => request<DashboardStats>("/api/stats"),
  search: (q: string) => request<SearchResults>(`/api/search${qs({ q })}`),
};
