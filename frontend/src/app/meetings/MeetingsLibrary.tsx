"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckSquare, FileUp, Layers, Upload, Video } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/layout/AppContext";
import { EditMeetingModal } from "@/components/meetings/EditMeetingModal";
import { MeetingFiltersBar } from "@/components/meetings/MeetingFiltersBar";
import { MeetingRow } from "@/components/meetings/MeetingRow";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { stagger } from "@/components/ui/motion";
import { EmptyState, ErrorState, RowSkeleton } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { useDebounce } from "@/hooks/useDebounce";
import { api } from "@/lib/api";
import { formatDuration, relativeDay } from "@/lib/format";
import type { MeetingFilters, MeetingListItem, PersonWithCount, TagWithCount } from "@/lib/types";

const FILTER_KEYS = ["q", "participant", "tag", "date_from", "date_to", "sort"] as const;
type View = "all" | "uploaded" | "open";

const VIEW_FILTERS: Record<View, (m: MeetingListItem) => boolean> = {
  all: () => true,
  uploaded: (m) => m.source !== "seed",
  open: (m) => m.open_action_item_count > 0,
};

export function MeetingsLibrary() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { dataVersion, invalidate, openNewMeeting } = useApp();

  // Filters live in the URL so views are shareable and survive refresh.
  const [filters, setFilters] = useState<MeetingFilters>(() =>
    Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) ?? undefined]).filter(([, v]) => v)),
  );
  const [view, setView] = useState<View>(() =>
    ["uploaded", "open"].includes(params.get("view") ?? "") ? (params.get("view") as View) : "all",
  );
  const debouncedQ = useDebounce(filters.q, 250);
  const [people, setPeople] = useState<PersonWithCount[]>([]);
  const [tags, setTags] = useState<TagWithCount[]>([]);
  const [editing, setEditing] = useState<MeetingListItem | null>(null);
  const [deleting, setDeleting] = useState<MeetingListItem | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  useEffect(() => {
    const search = new URLSearchParams();
    FILTER_KEYS.forEach((k) => filters[k] && search.set(k, String(filters[k])));
    if (view !== "all") search.set("view", view);
    router.replace(`/meetings${search.size ? `?${search}` : ""}`, { scroll: false });
  }, [filters, view, router]);

  useEffect(() => {
    api
      .people()
      .then(setPeople)
      .catch(() => {});
    api
      .tags()
      .then(setTags)
      .catch(() => {});
  }, [dataVersion]);

  const query = { ...filters, q: debouncedQ, date_to: filters.date_to ? `${filters.date_to}T23:59:59` : undefined };
  const queryKey = `${JSON.stringify(query)}|${dataVersion}`;
  const { data, loading, error, reload } = useAsync(() => api.listMeetings(query), queryKey);

  const all = useMemo(() => data?.items ?? [], [data]);
  const visible = useMemo(() => all.filter(VIEW_FILTERS[view]), [all, view]);
  const counts = {
    all: all.length,
    uploaded: all.filter(VIEW_FILTERS.uploaded).length,
    open: all.filter(VIEW_FILTERS.open).length,
  };
  const totalMinutes = Math.round(visible.reduce((s, m) => s + m.duration_seconds, 0) / 60);

  // Group rows by day, like a meeting notebook.
  const groups = useMemo(() => {
    const map = new Map<string, MeetingListItem[]>();
    const grouped = !filters.sort || filters.sort === "recent" || filters.sort === "oldest";
    for (const m of visible) {
      const key = grouped ? relativeDay(m.scheduled_at) : "All meetings";
      map.set(key, [...(map.get(key) ?? []), m]);
    }
    return [...map.entries()];
  }, [visible, filters.sort]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeletePending(true);
    try {
      await api.deleteMeeting(deleting.id);
      toast.success(`Deleted "${deleting.title}"`);
      setDeleting(null);
      invalidate();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Notebook</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">My Meetings</h1>
          <p className="mt-1 text-sm text-muted tabular-nums">
            {data
              ? `${visible.length} meeting${visible.length === 1 ? "" : "s"} · ${formatDuration(totalMinutes * 60)} of conversations`
              : "Transcripts, AI notes and action items"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => openNewMeeting("paste")}>
            <Upload className="h-4 w-4" /> Paste transcript
          </Button>
          <Button variant="gradient" onClick={() => openNewMeeting("upload")}>
            <FileUp className="h-4 w-4" /> Add meeting
          </Button>
        </div>
      </div>

      <div className="mb-4">
        <Tabs
          layoutId="notebook-view"
          variant="pill"
          className="inline-flex"
          value={view}
          onChange={setView}
          tabs={[
            { id: "all", label: "All Meetings", icon: Layers, count: counts.all },
            { id: "uploaded", label: "Uploaded", icon: Upload, count: counts.uploaded },
            { id: "open", label: "With Open Tasks", icon: CheckSquare, count: counts.open },
          ]}
        />
      </div>

      <div className="mb-5">
        <MeetingFiltersBar filters={filters} onChange={setFilters} people={people} tags={tags} />
      </div>

      <div className="rounded-2xl border border-line bg-surface shadow-card">
        {loading && !data ? (
          <RowSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !visible.length ? (
          <EmptyState
            icon={Video}
            title="No meetings found"
            description="Try adjusting your filters, or upload a transcript to create a meeting."
            action={
              <Button variant="gradient" onClick={() => openNewMeeting("upload")}>
                Upload transcript
              </Button>
            }
          />
        ) : (
          <motion.div
            key={view}
            variants={stagger(0.03)}
            initial="hidden"
            animate="show"
            className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}
          >
            {groups.map(([day, meetings], gi) => (
              <section key={day}>
                <div
                  className={`sticky top-16 z-20 flex items-center justify-between border-b border-line bg-surface-2/90 px-5 py-2 backdrop-blur ${gi === 0 ? "rounded-t-2xl" : ""}`}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted">{day}</span>
                  <span className="text-[11px] text-muted tabular-nums">
                    {meetings.length} meeting{meetings.length > 1 ? "s" : ""}
                  </span>
                </div>
                <AnimatePresence initial={false}>
                  {meetings.map((m) => (
                    <MeetingRow
                      key={m.id}
                      meeting={m}
                      onEdit={setEditing}
                      onDelete={setDeleting}
                      onTagClick={(tag) => setFilters((f) => ({ ...f, tag }))}
                    />
                  ))}
                </AnimatePresence>
              </section>
            ))}
          </motion.div>
        )}
      </div>

      <EditMeetingModal meeting={editing} onClose={() => setEditing(null)} onSaved={() => invalidate()} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete meeting?"
        message={`"${deleting?.title}" and its transcript, notes and action items will be permanently deleted.`}
        loading={deletePending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
