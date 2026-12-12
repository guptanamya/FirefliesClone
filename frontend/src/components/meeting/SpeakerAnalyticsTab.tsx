"use client";

import { motion } from "framer-motion";
import { Gauge, HelpCircle, MessageSquareText, Timer } from "lucide-react";
import { useMemo } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { fadeUp, stagger } from "@/components/ui/motion";
import { formatTimestamp, speakerHex } from "@/lib/format";
import type { Segment } from "@/lib/types";

interface SpeakerStat {
  name: string;
  seconds: number;
  share: number;
  turns: number;
  words: number;
  wpm: number;
  questions: number;
  longest: number;
}

/** Computes talk-time, turns, words-per-minute and questions per speaker from the transcript. */
export function computeSpeakerStats(segments: Segment[]): SpeakerStat[] {
  const map = new Map<string, Omit<SpeakerStat, "share" | "wpm">>();
  for (const s of segments) {
    const name = s.speaker?.name ?? "Unknown";
    const dur = Math.max(0, s.end_time - s.start_time);
    const entry = map.get(name) ?? { name, seconds: 0, turns: 0, words: 0, questions: 0, longest: 0 };
    entry.seconds += dur;
    entry.turns += 1;
    entry.words += s.text.split(/\s+/).filter(Boolean).length;
    entry.questions += (s.text.match(/\?/g) || []).length;
    entry.longest = Math.max(entry.longest, dur);
    map.set(name, entry);
  }
  const total = [...map.values()].reduce((a, b) => a + b.seconds, 0) || 1;
  return [...map.values()]
    .map((e) => ({ ...e, share: e.seconds / total, wpm: e.seconds ? Math.round(e.words / (e.seconds / 60)) : 0 }))
    .sort((a, b) => b.seconds - a.seconds);
}

export function SpeakerAnalyticsTab({ segments }: { segments: Segment[] }) {
  const stats = useMemo(() => computeSpeakerStats(segments), [segments]);
  if (!stats.length) return <p className="text-sm text-muted">No transcript to analyse yet.</p>;

  const totalWords = stats.reduce((a, s) => a + s.words, 0);
  const totalSeconds = stats.reduce((a, s) => a + s.seconds, 0);
  const totalQuestions = stats.reduce((a, s) => a + s.questions, 0);
  const avgWpm = totalSeconds ? Math.round(totalWords / (totalSeconds / 60)) : 0;

  const kpis = [
    { label: "Speakers", value: stats.length, icon: MessageSquareText },
    { label: "Talk time", value: formatTimestamp(totalSeconds), icon: Timer },
    { label: "Avg. pace", value: `${avgWpm} wpm`, icon: Gauge },
    { label: "Questions", value: totalQuestions, icon: HelpCircle },
  ];

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5">
        {kpis.map(({ label, value, icon: Icon }) => (
          <motion.div key={label} variants={fadeUp} className="rounded-2xl border border-line bg-surface p-3.5 shadow-card">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <Icon className="h-3.5 w-3.5 text-brand" /> {label}
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
          </motion.div>
        ))}
      </div>

      <motion.section variants={fadeUp} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted">Talk-time distribution</h3>
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-3">
          {stats.map((s, i) => (
            <motion.span
              key={s.name}
              title={`${s.name} · ${Math.round(s.share * 100)}%`}
              initial={{ width: 0 }}
              animate={{ width: `${s.share * 100}%` }}
              transition={{ duration: 0.7, delay: 0.1 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              style={{ background: speakerHex(s.name) }}
            />
          ))}
        </div>
      </motion.section>

      <motion.ul variants={stagger(0.05)} className="space-y-2.5">
        {stats.map((s, i) => {
          const color = speakerHex(s.name);
          return (
            <motion.li key={s.name} variants={fadeUp} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center gap-3">
                <Avatar name={s.name} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold">{s.name}</span>
                    <span className="text-lg font-semibold tabular-nums" style={{ color }}>
                      {Math.round(s.share * 100)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${s.share * 100}%` }}
                      transition={{ duration: 0.7, delay: 0.15 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  ["Talk time", formatTimestamp(s.seconds)],
                  ["Turns", s.turns],
                  ["Pace", `${s.wpm} wpm`],
                  ["Questions", s.questions],
                ].map(([label, value]) => (
                  <div key={label as string} className="rounded-lg bg-surface-2/70 px-1 py-1.5">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</dt>
                    <dd className="mt-0.5 text-[13px] font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </motion.li>
          );
        })}
      </motion.ul>
      <p className="text-[11px] text-muted">Computed from transcript timestamps. Pace is words per minute while speaking.</p>
    </motion.div>
  );
}
