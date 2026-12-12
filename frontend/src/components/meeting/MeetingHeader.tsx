"use client";

import {
  Calendar,
  ChevronRight,
  Clipboard,
  Clock,
  Download,
  FileCode2,
  FileText,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Share2,
  Trash2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { PlatformBadge, PlatformIcon } from "@/components/meetings/PlatformIcon";
import { AvatarStack } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Dropdown, MenuItem, MenuLabel } from "@/components/ui/Dropdown";
import { TagChip } from "@/components/ui/TagChip";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { MeetingDetail } from "@/lib/types";

interface Props {
  meeting: MeetingDetail;
  onEdit: () => void;
  onDelete: () => void;
}

function Pill({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted">
      <Icon className="h-3.5 w-3.5" />
      <span className="tabular-nums">{children}</span>
    </span>
  );
}

export function MeetingHeader({ meeting, onEdit, onDelete }: Props) {
  const toast = useToast();

  const copySummary = async () => {
    const lines = [
      meeting.title,
      "",
      meeting.summary?.overview ?? "",
      "",
      "Action items:",
      ...meeting.action_items.map((a) => `- [${a.is_completed ? "x" : " "}] ${a.text}${a.assignee ? ` (${a.assignee.name})` : ""}`),
    ];
    await navigator.clipboard?.writeText(lines.join("\n"));
    toast.success("Summary copied to clipboard");
  };

  return (
    <div className="relative border-b border-line bg-surface px-4 pb-4 pt-3 lg:px-6">
      <nav className="mb-2.5 flex items-center gap-1 text-xs text-muted" aria-label="Breadcrumb">
        <Link
          href="/meetings"
          className="flex items-center gap-1 rounded-md px-1 py-0.5 font-medium transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <NotebookPen className="h-3.5 w-3.5" /> Notebook
        </Link>
        <ChevronRight className="h-3.5 w-3.5 opacity-60" />
        <span className="truncate font-medium text-ink/80">{meeting.title}</span>
      </nav>
      <div className="flex items-start gap-4">
        <PlatformIcon platform={meeting.platform} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <h1 className="truncate text-xl font-semibold tracking-tight">{meeting.title}</h1>
            <PlatformBadge platform={meeting.platform} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Pill icon={Calendar}>{formatDateTime(meeting.scheduled_at)}</Pill>
            <Pill icon={Clock}>{formatDuration(meeting.duration_seconds)}</Pill>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface py-0.5 pl-1 pr-2.5 text-xs text-muted">
              <AvatarStack people={meeting.participants} max={5} size="xs" />
              <Users className="h-3.5 w-3.5" />
              {meeting.participants.length}
            </span>
            {meeting.tags.map((t) => (
              <TagChip key={t.id} name={t.name} color={t.color} />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="hidden sm:inline-flex"
            onClick={() => toast.info("Sharing & collaboration are coming soon.")}
          >
            <Share2 className="h-3.5 w-3.5" /> Share
          </Button>
          <Dropdown
            trigger={({ toggle }) => (
              <Button variant="gradient" size="sm" onClick={toggle}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            )}
          >
            {(close) => (
              <>
                <MenuLabel>Download</MenuLabel>
                <MenuItem icon={<FileCode2 className="h-4 w-4" />} hint=".md" href={api.exportUrl(meeting.id, "md")} onClick={close}>
                  Markdown
                </MenuItem>
                <MenuItem icon={<FileText className="h-4 w-4" />} hint=".txt" href={api.exportUrl(meeting.id, "txt")} onClick={close}>
                  Plain text
                </MenuItem>
                <MenuItem
                  icon={<NotebookPen className="h-4 w-4" />}
                  hint=".md"
                  href={api.exportUrl(meeting.id, "md", false)}
                  onClick={close}
                >
                  Notes only
                </MenuItem>
                <div className="my-1 border-t border-line" />
                <MenuItem
                  icon={<Clipboard className="h-4 w-4" />}
                  onClick={() => {
                    close();
                    copySummary();
                  }}
                >
                  Copy summary
                </MenuItem>
              </>
            )}
          </Dropdown>
          <Dropdown
            trigger={({ toggle }) => (
              <button
                onClick={toggle}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-muted shadow-card transition-colors hover:bg-surface-2 hover:text-ink"
                aria-label="More actions"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem
                  icon={<Pencil className="h-4 w-4" />}
                  onClick={() => {
                    close();
                    onEdit();
                  }}
                >
                  Edit details
                </MenuItem>
                <MenuItem
                  danger
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => {
                    close();
                    onDelete();
                  }}
                >
                  Delete meeting
                </MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      </div>
    </div>
  );
}
