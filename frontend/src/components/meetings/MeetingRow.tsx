"use client";

import { motion } from "framer-motion";
import { CheckSquare, Clock, Download, ExternalLink, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { AvatarStack } from "@/components/ui/Avatar";
import { fadeUp } from "@/components/ui/motion";
import { TagChip } from "@/components/ui/TagChip";
import { api } from "@/lib/api";
import { cn, formatDuration, formatTime } from "@/lib/format";
import type { MeetingListItem } from "@/lib/types";
import { PlatformBadge, PlatformIcon } from "./PlatformIcon";

interface Props {
  meeting: MeetingListItem;
  onEdit: (m: MeetingListItem) => void;
  onDelete: (m: MeetingListItem) => void;
  onTagClick?: (tag: string) => void;
}

function QuickAction({
  label,
  icon,
  onClick,
  href,
  danger,
}: {
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const cls = cn(
    "flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors",
    danger ? "hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10" : "hover:bg-surface-2 hover:text-ink",
  );
  return href ? (
    <a href={href} title={label} aria-label={label} className={cls} onClick={(e) => e.stopPropagation()}>
      {icon}
    </a>
  ) : (
    <button title={label} aria-label={label} className={cls} onClick={onClick}>
      {icon}
    </button>
  );
}

export function MeetingRow({ meeting, onEdit, onDelete, onTagClick }: Props) {
  const done = meeting.action_item_count - meeting.open_action_item_count;
  const pct = meeting.action_item_count ? (done / meeting.action_item_count) * 100 : 0;

  return (
    <motion.div
      layout="position"
      variants={fadeUp}
      exit={{ opacity: 0, x: -12, transition: { duration: 0.15 } }}
      className="group relative flex items-center gap-4 border-b border-line px-5 py-4 transition-colors last:border-b-0 hover:bg-surface-2/60"
    >
      <span className="brand-gradient absolute inset-y-3 left-0 w-[3px] origin-center scale-y-0 rounded-r-full transition-transform duration-200 group-hover:scale-y-100" />
      <PlatformIcon platform={meeting.platform} />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={`/meetings/${meeting.id}`}
            className="truncate text-[14px] font-semibold tracking-tight transition-colors hover:text-brand"
          >
            <span className="absolute inset-0" aria-hidden />
            {meeting.title}
          </Link>
          <PlatformBadge platform={meeting.platform} />
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="tabular-nums">{formatTime(meeting.scheduled_at)}</span>
          <span className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 tabular-nums">
            <Clock className="h-3 w-3" />
            {formatDuration(meeting.duration_seconds)}
          </span>
          {meeting.action_item_count > 0 && (
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full px-2 py-0.5 tabular-nums",
                meeting.open_action_item_count
                  ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
              )}
            >
              <CheckSquare className="h-3 w-3" />
              {done}/{meeting.action_item_count}
              <span className="h-1 w-8 overflow-hidden rounded-full bg-current/20">
                <span className="block h-full rounded-full bg-current" style={{ width: `${pct}%` }} />
              </span>
            </span>
          )}
          <span className="relative z-10 flex flex-wrap gap-1">
            {meeting.tags.map((t) => (
              <TagChip key={t.id} name={t.name} color={t.color} onClick={onTagClick ? () => onTagClick(t.name) : undefined} />
            ))}
          </span>
        </div>

        {meeting.overview && (
          <p className="mt-1.5 line-clamp-1 max-w-3xl text-[12.5px] text-muted">
            <span className="mr-1 font-semibold text-brand">✦ AI</span>
            {meeting.overview}
          </p>
        )}
      </div>

      <div className="relative z-10 hidden md:block">
        <AvatarStack people={meeting.participants} />
      </div>

      {/* Hover quick actions */}
      <div className="relative z-10 flex items-center gap-0.5 rounded-xl border border-line bg-surface p-0.5 opacity-0 shadow-card transition-all duration-150 group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-100">
        <QuickAction label="Open" icon={<ExternalLink className="h-4 w-4" />} href={`/meetings/${meeting.id}`} />
        <QuickAction label="Edit details" icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(meeting)} />
        <QuickAction label="Export Markdown" icon={<Download className="h-4 w-4" />} href={api.exportUrl(meeting.id, "md")} />
        <QuickAction label="Delete" icon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(meeting)} danger />
      </div>
    </motion.div>
  );
}
