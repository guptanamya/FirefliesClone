"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Play, Search as SearchIcon, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PlatformIcon } from "@/components/meetings/PlatformIcon";
import { Highlight } from "@/components/ui/Highlight";
import { fadeUp, stagger } from "@/components/ui/motion";
import { ErrorState, Skeleton } from "@/components/ui/States";
import { useDebounce } from "@/hooks/useDebounce";
import { api } from "@/lib/api";
import { cn, formatDate, formatTimestamp, speakerHex } from "@/lib/format";
import type { SearchHit, SearchResults } from "@/lib/types";

export function SearchView() {
  const router = useRouter();
  const params = useSearchParams();
  const paramQ = params.get("q") ?? "";
  const [q, setQ] = useState(paramQ);
  const [prevParamQ, setPrevParamQ] = useState(paramQ);
  const debounced = useDebounce(q.trim(), 300);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [error, setError] = useState<{ query: string; message: string } | null>(null);

  // The top bar can navigate here with a new ?q= while this page is open.
  if (paramQ !== prevParamQ) {
    setPrevParamQ(paramQ);
    if (paramQ !== debounced) setQ(paramQ);
  }

  useEffect(() => {
    router.replace(debounced ? `/search?q=${encodeURIComponent(debounced)}` : "/search", { scroll: false });
    if (!debounced) return;
    let cancelled = false;
    api
      .search(debounced)
      .then((r) => !cancelled && setResults(r))
      .catch((e: Error) => !cancelled && setError({ query: debounced, message: e.message }));
    return () => {
      cancelled = true;
    };
  }, [debounced, router]);

  const errorMessage = error?.query === debounced ? error.message : null;
  const loading = !!debounced && results?.query !== debounced && !errorMessage;

  // Group transcript hits by meeting.
  const grouped = useMemo(() => {
    const map = new Map<number, { title: string; date: string; hits: SearchHit[] }>();
    for (const h of results?.transcript_hits ?? []) {
      const g = map.get(h.meeting_id) ?? { title: h.meeting_title, date: h.scheduled_at, hits: [] };
      g.hits.push(h);
      map.set(h.meeting_id, g);
    }
    return [...map.entries()];
  }, [results]);

  const SUGGESTIONS = ["pricing", "migration", "calendar", "security", "roadmap"];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_65%)]" />
        <div className="brand-gradient pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-20 blur-3xl" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand">
            <Sparkles className="h-3 w-3" /> Global search
          </span>
          <h1 className="mt-3 text-[26px] font-semibold tracking-tight">Find anything anyone said</h1>
          <p className="mt-1 text-sm text-muted">Search every transcript and jump straight to the moment in the recording.</p>
          <div className="relative mt-5">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Try “pricing”, “migration” or “calendar”"
              className="h-14 w-full rounded-2xl border border-line bg-surface pl-12 pr-4 text-base shadow-card transition-all placeholder:text-muted/70 focus:border-brand/50 focus:shadow-[0_0_0_4px_var(--ring)] focus:outline-none"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted">Popular:</span>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setQ(s)}
                className="rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-muted transition-colors hover:border-brand/40 hover:text-brand"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMessage && <ErrorState message={errorMessage} />}

      {loading && !results && (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      )}

      {results && debounced && (
        <motion.div
          key={results.query}
          variants={stagger(0.05)}
          initial="hidden"
          animate="show"
          className={cn("mt-6 space-y-6 transition-opacity", loading && "opacity-50")}
        >
          {results.title_matches.length > 0 && (
            <motion.section variants={fadeUp}>
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Meetings · {results.title_matches.length}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {results.title_matches.map((m) => (
                  <Link
                    key={m.id}
                    href={`/meetings/${m.id}`}
                    className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop"
                  >
                    <PlatformIcon platform={m.platform} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold">
                        <Highlight text={m.title} query={debounced} />
                      </div>
                      <div className="text-xs text-muted">{formatDate(m.scheduled_at)}</div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Link>
                ))}
              </div>
            </motion.section>
          )}

          <motion.section variants={fadeUp}>
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
              Transcript mentions · <span className="tabular-nums">{results.total_hits}</span>
            </h2>
            {grouped.length === 0 ? (
              <p className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
                No one said “{debounced}” in any meeting.
              </p>
            ) : (
              <motion.div variants={stagger(0.06)} className="space-y-3">
                <AnimatePresence>
                  {grouped.map(([meetingId, g]) => (
                    <motion.div
                      key={meetingId}
                      variants={fadeUp}
                      layout
                      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card"
                    >
                      <Link
                        href={`/meetings/${meetingId}`}
                        className="flex items-center justify-between border-b border-line bg-surface-2/60 px-4 py-3 transition-colors hover:text-brand"
                      >
                        <span className="text-[13px] font-semibold">{g.title}</span>
                        <span className="flex items-center gap-2 text-xs text-muted">
                          {formatDate(g.date)}
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 font-semibold tabular-nums text-brand">
                            {g.hits.length} mention{g.hits.length > 1 ? "s" : ""}
                          </span>
                        </span>
                      </Link>
                      <ul className="divide-y divide-line">
                        {g.hits.map((h) => (
                          <li key={h.segment_id}>
                            <Link
                              href={`/meetings/${meetingId}?t=${h.start_time}`}
                              className="group flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60"
                            >
                              <span className="flex h-6 shrink-0 items-center gap-1 rounded-md bg-surface-2 px-1.5 font-mono text-[11px] tabular-nums text-muted transition-colors group-hover:bg-brand group-hover:text-white">
                                <Play className="h-2.5 w-2.5" fill="currentColor" />
                                {formatTimestamp(h.start_time)}
                              </span>
                              <p className="text-[13.5px] leading-relaxed text-ink/85">
                                <span className="font-semibold" style={{ color: speakerHex(h.speaker ?? "?") }}>
                                  {h.speaker}:{" "}
                                </span>
                                <Highlight text={h.text} query={debounced} />
                              </p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
