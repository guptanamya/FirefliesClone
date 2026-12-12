"use client";

import { AnimatePresence, motion } from "framer-motion";
import { BarChart3, CheckSquare, ListTree, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/layout/AppContext";
import { ActionItemsTab } from "@/components/meeting/ActionItemsTab";
import { MediaPlayer } from "@/components/meeting/MediaPlayer";
import { MeetingHeader } from "@/components/meeting/MeetingHeader";
import { OutlineTab } from "@/components/meeting/OutlineTab";
import { SpeakerAnalyticsTab } from "@/components/meeting/SpeakerAnalyticsTab";
import { SummaryTab } from "@/components/meeting/SummaryTab";
import { TranscriptPanel } from "@/components/meeting/TranscriptPanel";
import { EditMeetingModal } from "@/components/meetings/EditMeetingModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DetailSkeleton, ErrorState } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useAsync } from "@/hooks/useAsync";
import { usePlayer } from "@/hooks/usePlayer";
import { api } from "@/lib/api";
import type { MeetingDetail, Segment } from "@/lib/types";

type NotesTab = "summary" | "actions" | "outline" | "speakers";

/** Index of the segment playing at time t (last segment that started at or before t). */
function findActiveIndex(segments: Segment[], t: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].start_time <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export function MeetingView({ id }: { id: number }) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { invalidate } = useApp();
  const { data: meeting, setData: setMeeting, loading, error, reload } = useAsync(() => api.getMeeting(id), String(id));
  const [tab, setTab] = useState<NotesTab>("summary");
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draft, setDraft] = useState<{ text: string; segmentId: number | null; assignee: string } | null>(null);

  const segments = meeting?.segments ?? [];
  const duration = Math.max(meeting?.duration_seconds ?? 0, segments.at(-1)?.end_time ?? 0);
  const player = usePlayer(duration);
  const activeIndex = findActiveIndex(segments, player.currentTime);
  const activeSpeaker = activeIndex >= 0 ? (segments[activeIndex].speaker?.name ?? null) : null;

  // Deep link from global search: /meetings/1?t=42 starts at that timestamp.
  const startAt = params.get("t");
  useEffect(() => {
    if (meeting && startAt) player.seek(Number(startAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meeting?.id, startAt]);

  // Space toggles playback (unless typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.code === "Space" && !["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName)) {
        e.preventDefault();
        player.toggle();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [player]);

  const patch = useCallback((p: Partial<MeetingDetail>) => setMeeting((m) => (m ? { ...m, ...p } : m)), [setMeeting]);

  const seekTo = (t: number) => {
    player.seek(t);
    player.play();
  };

  const tabs = useMemo(
    () => [
      { id: "summary" as const, label: "AI Summary", icon: Sparkles },
      {
        id: "actions" as const,
        label: "Action Items",
        icon: CheckSquare,
        count: meeting?.action_items.filter((a) => !a.is_completed).length,
      },
      { id: "outline" as const, label: "Outline", icon: ListTree, count: meeting?.chapters.length },
      { id: "speakers" as const, label: "Speakers", icon: BarChart3 },
    ],
    [meeting],
  );

  if (loading && !meeting) return <DetailSkeleton />;
  if (error || !meeting) return <ErrorState message={error ?? "Meeting not found"} onRetry={reload} />;

  const doDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteMeeting(meeting.id);
      toast.success(`Deleted "${meeting.title}"`);
      invalidate();
      router.push("/meetings");
    } catch (e) {
      toast.error((e as Error).message);
      setDeleting(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col">
      <MeetingHeader meeting={meeting} onEdit={() => setEditing(true)} onDelete={() => setConfirmDelete(true)} />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* AI notes */}
        <section className="flex min-h-0 flex-col border-b border-line bg-surface lg:w-[44%] lg:border-b-0 lg:border-r">
          <div className="scroll-thin overflow-x-auto border-b border-line px-3">
            <Tabs layoutId="notes-tab" tabs={tabs} value={tab} onChange={setTab} />
          </div>
          <div className="scroll-thin max-h-[40vh] min-h-0 flex-1 overflow-y-auto bg-surface-2/40 p-5 lg:max-h-none">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.1 } }}
              >
                {tab === "summary" && (
                  <SummaryTab
                    meeting={meeting}
                    onSummaryChange={(summary) => patch({ summary })}
                    onRegenerated={(m) => {
                      setMeeting(m);
                      invalidate();
                    }}
                    onSeek={seekTo}
                  />
                )}
                {tab === "actions" && (
                  <ActionItemsTab
                    key={draft ? `draft-${draft.segmentId}` : "list"}
                    meetingId={meeting.id}
                    items={meeting.action_items}
                    participants={meeting.participants}
                    onChange={(action_items) => patch({ action_items })}
                    onSeek={seekTo}
                    draft={draft}
                    onDraftConsumed={() => setDraft(null)}
                  />
                )}
                {tab === "outline" && (
                  <OutlineTab chapters={meeting.chapters} currentTime={player.currentTime} duration={duration} onSeek={seekTo} />
                )}
                {tab === "speakers" && <SpeakerAnalyticsTab segments={segments} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        {/* Transcript */}
        <section className="flex min-h-0 flex-1 flex-col bg-surface">
          <TranscriptPanel
            segments={segments}
            activeIndex={activeIndex}
            playing={player.playing}
            onSeek={(s) => seekTo(s.start_time)}
            onCreateActionItem={(s) => {
              setDraft({ text: s.text, segmentId: s.id, assignee: s.speaker?.name ?? "" });
              setTab("actions");
            }}
            onCommentsChange={(segmentId, comments) =>
              patch({ segments: segments.map((s) => (s.id === segmentId ? { ...s, comments } : s)) })
            }
          />
        </section>
      </div>

      <MediaPlayer player={player} segments={segments} chapters={meeting.chapters} activeSpeaker={activeSpeaker} />

      <EditMeetingModal
        meeting={editing ? meeting : null}
        onClose={() => setEditing(false)}
        onSaved={(m) => {
          setMeeting(m);
          invalidate();
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete meeting?"
        message={`"${meeting.title}" and its transcript, notes and action items will be permanently deleted.`}
        loading={deleting}
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
