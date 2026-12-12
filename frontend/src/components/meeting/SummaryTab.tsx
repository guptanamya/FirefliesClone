"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlignLeft, Check, Hash, ListChecks, Pencil, Play, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Input";
import { fadeUp, stagger } from "@/components/ui/motion";
import { TagChip } from "@/components/ui/TagChip";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn, formatTimestamp } from "@/lib/format";
import type { MeetingDetail, Summary } from "@/lib/types";
import { MarkdownLite } from "./MarkdownLite";

interface Props {
  meeting: MeetingDetail;
  onSummaryChange: (s: Summary) => void;
  onRegenerated: (m: MeetingDetail) => void;
  onSeek: (t: number) => void;
}

const SOURCE_LABEL: Record<string, string> = {
  seed: "AI Super Summary",
  heuristic: "AI Super Summary",
  manual: "Edited by you",
};

function Block({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: typeof AlignLeft;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <motion.section variants={fadeUp} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-brand-50 text-brand">
            <Icon className="h-3.5 w-3.5" />
          </span>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

export function SummaryTab({ meeting, onSummaryChange, onRegenerated, onSeek }: Props) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [overview, setOverview] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const summary = meeting.summary;

  const startEdit = () => {
    setOverview(summary?.overview ?? "");
    setNotes(summary?.notes ?? "");
    setEditing(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      onSummaryChange(await api.updateSummary(meeting.id, { overview, notes }));
      setEditing(false);
      toast.success("Summary saved");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const regenerate = async () => {
    setRegenerating(true);
    try {
      onRegenerated(await api.regenerateSummary(meeting.id));
      toast.success("AI notes regenerated from the transcript");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold">
          <Sparkles className="spark h-3.5 w-3.5 text-brand" />
          <span className="brand-gradient-text">{SOURCE_LABEL[summary?.generated_by ?? ""] ?? "AI Super Summary"}</span>
        </span>
        <div className="flex gap-1">
          {!editing && (
            <Button variant="ghost" size="sm" onClick={startEdit}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={regenerate} disabled={regenerating || !meeting.segments.length}>
            <RefreshCw className={cn("h-3.5 w-3.5", regenerating && "animate-spin-slow text-brand")} />
            {regenerating ? "Regenerating…" : "Regenerate"}
          </Button>
        </div>
      </div>

      <div className="relative">
        {/* shimmer veil while regenerating */}
        <AnimatePresence>
          {regenerating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="skeleton absolute inset-0 z-10 flex items-center justify-center rounded-2xl !bg-surface/70 backdrop-blur-[2px]"
            >
              <span className="relative z-10 flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-brand shadow-pop">
                <Sparkles className="spark h-3.5 w-3.5" /> Reading the transcript…
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.section
              key="edit"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="space-y-4 rounded-2xl border border-brand/30 bg-surface p-4 shadow-[0_0_0_4px_var(--ring)]"
            >
              <div>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Overview</h3>
                <Textarea rows={6} value={overview} onChange={(e) => setOverview(e.target.value)} />
              </div>
              <div>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Key notes (markdown bullets)</h3>
                <Textarea rows={8} value={notes} onChange={(e) => setNotes(e.target.value)} className="font-mono text-xs" />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button variant="gradient" size="sm" onClick={save} loading={saving}>
                  <Check className="h-3.5 w-3.5" /> Save
                </Button>
              </div>
            </motion.section>
          ) : (
            <motion.div key="view" variants={stagger(0.06)} initial="hidden" animate="show" exit={{ opacity: 0 }} className="space-y-4">
              {summary ? (
                <>
                  <Block icon={AlignLeft} title="Overview">
                    <p className="selectable-content text-[14px] leading-relaxed text-ink/85">{summary.overview || "No overview yet."}</p>
                  </Block>
                  {summary.notes && (
                   <Block icon={ListChecks} title="Key bullet notes">
  <div className="selectable-content">
    <MarkdownLite source={summary.notes} />
  </div>
</Block>
                  )}
                </>
              ) : (
                <Block icon={Sparkles} title="No AI notes yet">
                  <p className="text-sm text-muted">Add a transcript and click Regenerate.</p>
                </Block>
              )}

              {(meeting.tags.length > 0 || meeting.chapters.length > 0) && (
                <Block icon={Hash} title="Topics & keywords">
                  {meeting.tags.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {meeting.tags.map((t) => (
                        <TagChip key={t.id} name={t.name} color={t.color} />
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {meeting.chapters.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => onSeek(c.start_time)}
                        className="group flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2 py-1 text-xs transition-all hover:-translate-y-px hover:border-brand/40 hover:bg-brand-50 hover:text-brand"
                      >
                        <Play className="h-2.5 w-2.5 text-muted group-hover:text-brand" fill="currentColor" />
                        <span className="font-mono tabular-nums text-muted group-hover:text-brand">{formatTimestamp(c.start_time)}</span>
                        {c.title}
                      </button>
                    ))}
                  </div>
                </Block>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
