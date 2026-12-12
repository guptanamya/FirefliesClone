"use client";

import { motion } from "framer-motion";
import { fadeUp, spring, stagger } from "@/components/ui/motion";
import { cn, formatTimestamp } from "@/lib/format";
import type { Chapter } from "@/lib/types";

interface Props {
  chapters: Chapter[];
  currentTime: number;
  duration?: number;
  onSeek: (t: number) => void;
}

/** Vertical chapter timeline; the node for the chapter now playing glows. */
export function OutlineTab({ chapters, currentTime, duration = 0, onSeek }: Props) {
  if (!chapters.length) return <p className="text-sm text-muted">No outline yet. Regenerate AI notes to build one.</p>;
  const activeIdx = chapters.reduce((acc, c, i) => (c.start_time <= currentTime ? i : acc), 0);
  const progress = chapters.length > 1 ? activeIdx / (chapters.length - 1) : 1;

  return (
    <motion.ol variants={stagger(0.05)} initial="hidden" animate="show" className="relative">
      {/* rail + progress */}
      <span className="absolute bottom-6 left-[15px] top-6 w-0.5 rounded-full bg-line" />
      <motion.span
        className="brand-gradient absolute left-[15px] top-6 w-0.5 origin-top rounded-full"
        style={{ height: "calc(100% - 48px)" }}
        initial={false}
        animate={{ scaleY: progress }}
        transition={{ duration: 0.4 }}
      />
      {chapters.map((c, i) => {
        const active = i === activeIdx;
        const past = i < activeIdx;
        const next = chapters[i + 1]?.start_time ?? duration;
        const length = next > c.start_time ? next - c.start_time : 0;
        return (
          <motion.li key={c.id} variants={fadeUp} className="relative">
            <button
              onClick={() => onSeek(c.start_time)}
              className={cn(
                "relative flex w-full gap-4 rounded-2xl p-2.5 text-left transition-colors",
                active ? "bg-brand-50/70" : "hover:bg-surface-2/70",
              )}
            >
              <span className="relative z-10 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center">
                {active && (
                  <motion.span
                    layoutId="outline-glow"
                    transition={spring}
                    className="brand-gradient absolute inset-0 rounded-full opacity-40 blur-md"
                  />
                )}
                <span
                  className={cn(
                    "relative flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold tabular-nums transition-colors",
                    active
                      ? "brand-gradient border-transparent text-white"
                      : past
                        ? "border-brand/50 bg-surface text-brand"
                        : "border-line bg-surface text-muted",
                  )}
                >
                  {i + 1}
                </span>
              </span>
              <span className="min-w-0 flex-1 pb-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={cn("text-[14px] font-semibold", active && "text-brand")}>{c.title}</span>
                  <span className="rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-muted">
                    {formatTimestamp(c.start_time)}
                  </span>
                  {length > 0 && <span className="text-[11px] text-muted tabular-nums">{Math.max(1, Math.round(length / 60))} min</span>}
                </span>
                {c.summary && <span className="mt-1 block text-[13px] leading-relaxed text-muted">{c.summary}</span>}
              </span>
            </button>
          </motion.li>
        );
      })}
    </motion.ol>
  );
}
