"use client";

import { motion } from "framer-motion";
import { ArrowRight, ClipboardPaste, FileJson, FileText, FileUp, Subtitles } from "lucide-react";
import Link from "next/link";
import { useApp } from "@/components/layout/AppContext";
import { fadeUp, stagger } from "@/components/ui/motion";
import { RowSkeleton } from "@/components/ui/States";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";
import { formatDate, formatDuration } from "@/lib/format";

const FORMATS = [
  { icon: FileText, name: ".txt", example: "[00:01:05] Priya: Let's start with the roadmap." },
  { icon: Subtitles, name: ".vtt", example: "00:00:01.000 --> 00:00:04.000\n<v Priya>Let's start.</v>" },
  { icon: FileJson, name: ".json", example: '[{"speaker":"Priya","start":1.0,"end":4.0,"text":"Let\'s start."}]' },
];

export default function UploadsPage() {
  const { openNewMeeting, dataVersion } = useApp();
  const { data, loading } = useAsync(() => api.listMeetings({ sort: "recent" }), String(dataVersion));
  const uploads = (data?.items ?? []).filter((m) => m.source !== "seed");

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="mx-auto max-w-5xl space-y-6 px-4 py-8 lg:px-8">
      <motion.div variants={fadeUp}>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Import</p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Uploads</h1>
        <p className="mt-1 text-sm text-muted">Turn an existing transcript into searchable notes with AI summaries and action items.</p>
      </motion.div>

      <motion.div variants={fadeUp} className="grid gap-4 sm:grid-cols-2">
        <button
          onClick={() => openNewMeeting("upload")}
          className="group relative overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-surface p-6 text-left transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-pop"
        >
          <span className="brand-gradient glow-brand mb-3 flex h-11 w-11 items-center justify-center rounded-xl text-white">
            <FileUp className="h-5 w-5" />
          </span>
          <div className="font-semibold group-hover:text-brand">Upload a transcript file</div>
          <p className="mt-1 text-sm text-muted">.txt, .vtt or .json, up to 2 MB</p>
        </button>
        <button
          onClick={() => openNewMeeting("paste")}
          className="group relative overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-surface p-6 text-left transition-all hover:-translate-y-0.5 hover:border-brand hover:shadow-pop"
        >
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand">
            <ClipboardPaste className="h-5 w-5" />
          </span>
          <div className="font-semibold group-hover:text-brand">Paste transcript text</div>
          <p className="mt-1 text-sm text-muted">Copy from any tool. “Speaker: text” per line.</p>
        </button>
      </motion.div>

      <motion.section variants={fadeUp} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
        <h2 className="mb-3 text-sm font-semibold">Supported formats</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {FORMATS.map(({ icon: Icon, name, example }) => (
            <div key={name} className="rounded-xl border border-line bg-surface-2/60 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <Icon className="h-4 w-4 text-brand" /> {name}
              </div>
              <pre className="whitespace-pre-wrap break-all font-mono text-[11px] text-muted">{example}</pre>
            </div>
          ))}
        </div>
      </motion.section>

      <motion.section variants={fadeUp} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <h2 className="border-b border-line px-5 py-4 text-sm font-semibold">Your uploads</h2>
        {loading && !data ? (
          <RowSkeleton count={3} />
        ) : uploads.length ? (
          <ul className="divide-y divide-line">
            {uploads.map((m) => (
              <li key={m.id}>
                <Link href={`/meetings/${m.id}`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-surface-2">
                  <span className="font-medium">{m.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted">
                    {formatDate(m.scheduled_at)} · {formatDuration(m.duration_seconds)} · {m.source}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-muted">No uploads yet. Sample meetings are listed under Meetings.</p>
        )}
      </motion.section>
    </motion.div>
  );
}
