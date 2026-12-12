"use client";

import { motion } from "framer-motion";
import { ArrowRight, Bot, CheckSquare, ClipboardPaste, Clock, FileUp, Link2, Play, Sparkles, Users, Video } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TaskList } from "@/components/home/TaskList";
import { useApp } from "@/components/layout/AppContext";
import { PlatformBadge, PlatformIcon } from "@/components/meetings/PlatformIcon";
import { AvatarStack } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { MiniWaveform } from "@/components/ui/MiniWaveform";
import { fadeUp, stagger } from "@/components/ui/motion";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { TAG_STYLES, cn, formatDuration, relativeDay } from "@/lib/format";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { ActionItemWithMeeting, DashboardStats, MeetingListItem, TagWithCount, User } from "@/lib/types";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const MEETING_URL = /^https?:\/\/(\S+\.)?(zoom\.us|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com)\//i;

function LiveCaptureStrip() {
  const toast = useToast();
  const { openNewMeeting } = useApp();
  const [url, setUrl] = useState("");

  const capture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      toast.info("Paste a Zoom, Google Meet or Teams link to invite the notetaker.");
      return;
    }
    if (!MEETING_URL.test(url.trim())) {
      toast.error("That doesn't look like a Zoom, Google Meet or Teams link.");
      return;
    }
    toast.info("Live meeting capture is coming soon. Upload the transcript afterwards for now.");
    setUrl("");
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_auto]">
      <form onSubmit={capture} className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-2 shadow-card">
        <div className="flex items-center gap-2 pl-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="pulse-dot absolute inset-0 rounded-full bg-magenta" />
            <span className="relative h-2.5 w-2.5 rounded-full bg-magenta" />
          </span>
          <span className="hidden text-xs font-bold uppercase tracking-wider text-magenta sm:inline">Live</span>
        </div>
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a Zoom, Google Meet or Teams link to add Fireflies…"
            className="h-10 w-full rounded-xl bg-surface-2 pl-9 pr-3 text-[13px] placeholder:text-muted/80 focus:bg-surface focus:shadow-[0_0_0_3px_var(--ring)] focus:outline-none"
          />
        </div>
        <div className="hidden items-center gap-1 md:flex">
          <PlatformIcon platform="zoom" size="xs" />
          <PlatformIcon platform="meet" size="xs" />
          <PlatformIcon platform="teams" size="xs" />
        </div>
        <Button variant="gradient" className="h-10 rounded-xl">
          <Bot className="h-4 w-4" /> Capture
        </Button>
      </form>
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => openNewMeeting("upload")}
          className="group flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand transition-transform group-hover:scale-110">
            <FileUp className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-[13px] font-semibold">Upload</span>
            <span className="block text-[11px] text-muted">.txt · .vtt · .json</span>
          </span>
        </button>
        <button
          onClick={() => openNewMeeting("paste")}
          className="group flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand transition-transform group-hover:scale-110">
            <ClipboardPaste className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-[13px] font-semibold">Paste</span>
            <span className="block text-[11px] text-muted">Transcript text</span>
          </span>
        </button>
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 lg:px-8">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-14 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-96 rounded-2xl lg:col-span-3" />
        <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
      </div>
    </div>
  );
}

export default function HomePage() {
  const { dataVersion, openNewMeeting } = useApp();
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<MeetingListItem[] | null>(null);
  const [tasks, setTasks] = useState<ActionItemWithMeeting[]>([]);
  const [tags, setTags] = useState<TagWithCount[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.me(), api.stats(), api.listMeetings({ sort: "recent" }), api.listActionItems(false), api.tags()])
      .then(([u, s, m, t, tg]) => {
        setUser(u);
        setStats(s);
        setRecent(m.items.slice(0, 6));
        setTasks(t.slice(0, 7));
        setTags(tg.slice(0, 18));
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [dataVersion]);

  if (error) return <ErrorState message={error} onRetry={() => location.reload()} />;
  if (!stats || !recent) return <HomeSkeleton />;

  const cards = [
    {
      label: "Meetings captured",
      value: stats.meeting_count,
      sub: `+${stats.meetings_this_week} this week`,
      icon: Video,
      well: "from-violet-500 to-fuchsia-500",
    },
    {
      label: "Minutes transcribed",
      value: stats.total_minutes,
      sub: "across all meetings",
      icon: Clock,
      well: "from-sky-500 to-indigo-500",
    },
    {
      label: "Open action items",
      value: stats.open_action_items,
      sub: `${stats.completed_action_items} completed`,
      icon: CheckSquare,
      well: "from-amber-500 to-rose-500",
    },
    { label: "People met", value: stats.people_count, sub: "unique participants", icon: Users, well: "from-emerald-500 to-teal-500" },
  ];
  const maxTag = Math.max(1, ...tags.map((t) => t.meeting_count));
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="mx-auto max-w-7xl space-y-6 px-4 py-8 lg:px-8">
      {/* Workspace header */}
      <motion.div variants={fadeUp} className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{today}</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">
            {greeting()}, <span className="brand-gradient-text">{user?.name.split(" ")[0]}</span>
          </h1>
          <p className="mt-1 text-sm text-muted">Here&apos;s what happened across your meetings.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-muted shadow-card">
          <Sparkles className="h-3.5 w-3.5 text-brand" />
          AI notetaker ready · {stats.meeting_count} meetings indexed
        </span>
      </motion.div>

      <motion.div variants={fadeUp}>
        <LiveCaptureStrip />
      </motion.div>

      {/* KPIs */}
      <motion.div variants={stagger(0.05)} className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map(({ label, value, sub, icon: Icon, well }) => (
          <motion.div
            key={label}
            variants={fadeUp}
            whileHover={{ y: -3 }}
            className="group relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card transition-shadow hover:shadow-pop"
          >
            <div
              className={cn(
                "absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gradient-to-br opacity-[0.08] blur-xl transition-opacity group-hover:opacity-20",
                well,
              )}
            />
            <div className="flex items-start justify-between">
              <span className="text-xs font-medium text-muted">{label}</span>
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm", well)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums">{value}</div>
            <div className="mt-1.5 text-xs text-muted">{sub}</div>
          </motion.div>
        ))}
      </motion.div>

      {/* Bento */}
      <div className="grid gap-6 lg:grid-cols-5">
        <motion.section variants={fadeUp} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card lg:col-span-3">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold">Recent meetings</h2>
              <p className="text-xs text-muted">Jump back into transcripts and AI notes</p>
            </div>
            <Link href="/meetings" className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
              Open notebook <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recent.length ? (
            <motion.ul variants={stagger(0.04)} className="divide-y divide-line">
              {recent.map((m) => (
                <motion.li key={m.id} variants={fadeUp}>
                  <Link
                    href={`/meetings/${m.id}`}
                    className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2/70"
                  >
                    <PlatformIcon platform={m.platform} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold transition-colors group-hover:text-brand">{m.title}</div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                        <span>{relativeDay(m.scheduled_at)}</span>
                        <span className="h-0.5 w-0.5 rounded-full bg-muted" />
                        <span className="tabular-nums">{formatDuration(m.duration_seconds)}</span>
                        <PlatformBadge platform={m.platform} />
                      </div>
                    </div>
                    <MiniWaveform seed={m.id} className="hidden text-brand/70 sm:flex" />
                    <AvatarStack people={m.participants} max={3} size="xs" />
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand opacity-0 transition-all group-hover:opacity-100">
                      <Play className="ml-0.5 h-3.5 w-3.5" fill="currentColor" />
                    </span>
                  </Link>
                </motion.li>
              ))}
            </motion.ul>
          ) : (
            <EmptyState
              icon={Video}
              title="No meetings yet"
              action={
                <Button variant="gradient" onClick={() => openNewMeeting()}>
                  Upload transcript
                </Button>
              }
            />
          )}
        </motion.section>

        <div className="space-y-6 lg:col-span-2">
          <motion.section variants={fadeUp} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">My open action items</h2>
                <p className="text-xs text-muted">{stats.open_action_items} tasks need attention</p>
              </div>
              <Link href="/tasks" className="flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                All tasks <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {tasks.length ? (
              <TaskList items={tasks} onChange={setTasks} />
            ) : (
              <p className="px-5 py-10 text-center text-sm text-muted">You&apos;re all caught up 🎉</p>
            )}
          </motion.section>

          <motion.section variants={fadeUp} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Top topics</h2>
              <span className="text-[11px] text-muted">by meetings</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.map((t) => {
                const weight = t.meeting_count / maxTag;
                return (
                  <Link
                    key={t.id}
                    href={`/meetings?tag=${encodeURIComponent(t.name)}`}
                    className={cn(
                      "rounded-lg px-2.5 py-1 font-medium transition-transform hover:-translate-y-0.5",
                      TAG_STYLES[t.color] ?? TAG_STYLES.violet,
                      weight > 0.66 ? "text-sm" : weight > 0.33 ? "text-[13px]" : "text-xs",
                    )}
                  >
                    #{t.name}
                    <span className="ml-1 opacity-60 tabular-nums">{t.meeting_count}</span>
                  </Link>
                );
              })}
            </div>
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
}
