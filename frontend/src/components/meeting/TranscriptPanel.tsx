"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ChevronUp, Copy, ListPlus, LocateFixed, MessageSquare, Search, Send, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { countMatches, Highlight } from "@/components/ui/Highlight";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn, formatTimestamp, speakerHex } from "@/lib/format";
import type { Comment, Segment } from "@/lib/types";

interface Props {
  segments: Segment[];
  activeIndex: number;
  playing: boolean;
  onSeek: (segment: Segment) => void;
  onCreateActionItem: (segment: Segment) => void;
  onCommentsChange: (segmentId: number, comments: Comment[]) => void;
}

function Equalizer({ playing, color }: { playing: boolean; color: string }) {
  return (
    <span className={cn("eq", !playing && "paused")} style={{ color }} aria-label={playing ? "Now playing" : "Current line"}>
      <span />
      <span />
      <span />
    </span>
  );
}

export function TranscriptPanel({ segments, activeIndex, playing, onSeek, onCreateActionItem, onCommentsChange }: Props) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [matchCursor, setMatchCursor] = useState(0);
  const [speakerFilter, setSpeakerFilter] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [commentingId, setCommentingId] = useState<number | null>(null);
  const [commentText, setCommentText] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  // Talk-time per speaker for the stacked bar and filter pills.
  const speakers = useMemo(() => {
    const totals = new Map<string, number>();
    segments.forEach((s) => {
      const name = s.speaker?.name ?? "Unknown";
      totals.set(name, (totals.get(name) ?? 0) + (s.end_time - s.start_time));
    });
    const sum = [...totals.values()].reduce((a, b) => a + b, 0) || 1;
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, t]) => ({ name, share: t / sum, pct: Math.round((t / sum) * 100) }));
  }, [segments]);

  // Flat list of every match: [segment index, match number inside that segment].
  const matches = useMemo(() => {
    const out: [number, number][] = [];
    if (!query.trim()) return out;
    segments.forEach((s, i) => {
      for (let m = 0; m < countMatches(s.text, query); m++) out.push([i, m]);
    });
    return out;
  }, [segments, query]);

  const current = matches[matchCursor];

  // Scroll the current search match into view.
  useEffect(() => {
    if (!current) return;
    listRef.current?.querySelector("mark[data-active]")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [current]);

  // Follow playback: keep the active line visible.
  useEffect(() => {
    if (!autoScroll || !playing || activeIndex < 0 || query) return;
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex, autoScroll, playing, query]);

  const step = (delta: number) => {
    if (!matches.length) return;
    setMatchCursor((c) => (c + delta + matches.length) % matches.length);
  };

  const jumpToActive = () => {
    setAutoScroll(true);
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const submitComment = async (segment: Segment) => {
    if (!commentText.trim()) return;
    try {
      const c = await api.addComment(segment.id, commentText.trim());
      onCommentsChange(segment.id, [...segment.comments, c]);
      setCommentText("");
      setCommentingId(null);
      toast.success("Comment added");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const removeComment = async (segment: Segment, id: number) => {
    try {
      await api.deleteComment(id);
      onCommentsChange(
        segment.id,
        segment.comments.filter((c) => c.id !== id),
      );
      toast.success("Comment deleted");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* header: search + speakers */}
      <div className="space-y-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setMatchCursor(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") step(e.shiftKey ? -1 : 1);
                if (e.key === "Escape") setQuery("");
              }}
              placeholder="Search in transcript"
              className="h-9 w-full rounded-lg border border-line bg-surface-2 pl-9 pr-32 text-[13px] transition-all focus:border-brand/50 focus:bg-surface focus:shadow-[0_0_0_3px_var(--ring)] focus:outline-none"
            />
            <AnimatePresence>
              {query && (
                <motion.div
                  initial={{ opacity: 0, x: 6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 6 }}
                  className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5 text-xs text-muted"
                >
                  <span
                    className={cn(
                      "mr-1 overflow-hidden rounded-md px-1.5 py-0.5 font-semibold tabular-nums",
                      matches.length ? "bg-brand-50 text-brand" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10",
                    )}
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={matches.length ? matchCursor : -1}
                        className="inline-block"
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -8, opacity: 0 }}
                        transition={{ duration: 0.14 }}
                      >
                        {matches.length ? `${matchCursor + 1}/${matches.length}` : "0"}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                  <button onClick={() => step(-1)} className="rounded p-0.5 hover:bg-surface-3" aria-label="Previous match">
                    <ChevronUp className="h-4 w-4" />
                  </button>
                  <button onClick={() => step(1)} className="rounded p-0.5 hover:bg-surface-3" aria-label="Next match">
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  <button onClick={() => setQuery("")} className="rounded p-0.5 hover:bg-surface-3" aria-label="Clear search">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button
            onClick={jumpToActive}
            title="Jump to the current line and follow playback"
            className={cn(
              "flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-all",
              autoScroll ? "border-brand/30 bg-brand-50 text-brand" : "border-line text-muted hover:bg-surface-2",
            )}
          >
            <LocateFixed className="h-4 w-4" />
            <span className="hidden sm:inline">Follow</span>
          </button>
        </div>

        {/* talk-time stacked bar */}
        <div>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-surface-3">
            {speakers.map((s) => (
              <motion.span
                key={s.name}
                title={`${s.name} · ${s.pct}%`}
                initial={{ width: 0 }}
                animate={{ width: `${s.share * 100}%`, opacity: speakerFilter && speakerFilter !== s.name ? 0.25 : 1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                style={{ background: speakerHex(s.name) }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {speakers.map((s) => (
              <button
                key={s.name}
                onClick={() => setSpeakerFilter((f) => (f === s.name ? null : s.name))}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                  speakerFilter === s.name
                    ? "border-brand/40 bg-brand-50 text-brand shadow-sm"
                    : "border-line text-muted hover:border-line-strong hover:text-ink",
                  speakerFilter && speakerFilter !== s.name && "opacity-50",
                )}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: speakerHex(s.name) }} />
                {s.name}
                <span className="font-semibold tabular-nums">{s.pct}%</span>
              </button>
            ))}
            {speakerFilter && (
              <button onClick={() => setSpeakerFilter(null)} className="px-1.5 text-xs font-semibold text-brand hover:underline">
                Show all
              </button>
            )}
          </div>
        </div>
      </div>

      {/* turns */}
      <div ref={listRef} onWheel={() => playing && setAutoScroll(false)} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {segments.map((seg, i) => {
          const name = seg.speaker?.name ?? "Unknown";
          if (speakerFilter && name !== speakerFilter) return null;
          const isActive = i === activeIndex;
          const color = speakerHex(name);
          return (
            <div
              key={seg.id}
              data-index={i}
              className={cn(
                "group relative mb-0.5 flex gap-3 rounded-xl py-3 pl-4 pr-3 transition-colors duration-200",
                isActive ? "bg-brand-50/80" : "hover:bg-surface-2/70",
              )}
            >
              {/* speaker colour rail */}
              <span
                className={cn(
                  "absolute bottom-3 left-1 top-3 w-[3px] rounded-full transition-opacity",
                  isActive ? "opacity-100" : "opacity-40 group-hover:opacity-80",
                )}
                style={{ background: color }}
              />
              <Avatar name={name} size="md" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold" style={{ color }}>
                    {name}
                  </span>
                  <button
                    onClick={() => onSeek(seg)}
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums transition-colors",
                      isActive ? "bg-brand text-white" : "bg-surface-2 text-muted hover:bg-brand-50 hover:text-brand",
                    )}
                    title="Play from here"
                  >
                    {formatTimestamp(seg.start_time)}
                  </button>
                  {isActive && <Equalizer playing={playing} color={color} />}
                </div>
                <p
                  onClick={() => onSeek(seg)}
                  className={cn("selectable-content mt-1 cursor-pointer text-[14px] leading-relaxed transition-colors", isActive ? "text-ink" : "text-ink/80")}
                >
                  <Highlight text={seg.text} query={query} activeIndex={current && current[0] === i ? current[1] : -1} />
                </p>

                <AnimatePresence initial={false}>
                  {seg.comments.map((c) => (
                    <motion.div
                      key={c.id}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="group/c mt-2 flex items-start gap-2.5 rounded-xl border border-amber-200/70 bg-amber-50/80 px-3 py-2 text-xs dark:border-amber-500/25 dark:bg-amber-500/10">
                        <Avatar name={c.author.name} size="xs" className="mt-px" />
                        <span className="flex-1 leading-relaxed">
                          <span className="font-semibold">{c.author.name}</span>
                          <span className="ml-1.5 text-muted">commented</span>
                          <span className="block text-ink/90">{c.body}</span>
                        </span>
                        <button
                          onClick={() => removeComment(seg, c.id)}
                          className="rounded p-0.5 text-muted opacity-0 transition-opacity hover:text-rose-600 group-hover/c:opacity-100"
                          aria-label="Delete comment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                <AnimatePresence>
                  {commentingId === seg.id && (
                    <motion.form
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        submitComment(seg);
                      }}
                      className="mt-2 flex items-center gap-2 rounded-xl border border-brand/30 bg-surface p-1 pl-3 shadow-[0_0_0_3px_var(--ring)]"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-brand" />
                      <input
                        autoFocus
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && setCommentingId(null)}
                        placeholder="Add a comment…"
                        className="h-7 flex-1 bg-transparent text-xs focus:outline-none"
                      />
                      <button
                        disabled={!commentText.trim()}
                        className="brand-gradient flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <Send className="h-3 w-3" /> Post
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>

              {/* floating hover toolbar */}
              <div className="absolute -top-3 right-3 z-10 flex translate-y-1 items-center gap-0.5 rounded-lg border border-line bg-surface p-0.5 opacity-0 shadow-pop transition-all duration-150 pointer-events-none group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100">
                <button
                  onClick={() => {
                    setCommentingId(seg.id);
                    setCommentText("");
                  }}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface-2 hover:text-ink"
                  title="Comment"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Comment
                </button>
                <button
                  onClick={() => onCreateActionItem(seg)}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-muted hover:bg-surface-2 hover:text-ink"
                  title="Create action item"
                >
                  <ListPlus className="h-3.5 w-3.5" /> Task
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(`[${formatTimestamp(seg.start_time)}] ${name}: ${seg.text}`);
                    toast.success("Copied to clipboard");
                  }}
                  className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
                  title="Copy"
                  aria-label="Copy line"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
        {!segments.length && <p className="py-12 text-center text-sm text-muted">This meeting has no transcript yet.</p>}
      </div>
    </div>
  );
}
