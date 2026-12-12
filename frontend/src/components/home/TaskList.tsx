"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Play } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { TaskCheckbox } from "@/components/ui/Checkbox";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn, formatDate, formatTimestamp } from "@/lib/format";
import type { ActionItemWithMeeting } from "@/lib/types";

interface Props {
  items: ActionItemWithMeeting[];
  onChange: (items: ActionItemWithMeeting[]) => void;
  showMeeting?: boolean;
}

/** Cross-meeting task list used on Home and the Action Items page. */
export function TaskList({ items, onChange, showMeeting = true }: Props) {
  const toast = useToast();

  const toggle = async (item: ActionItemWithMeeting) => {
    const flipped = { ...item, is_completed: !item.is_completed };
    onChange(items.map((i) => (i.id === item.id ? flipped : i)));
    try {
      await api.updateActionItem(item.id, { is_completed: flipped.is_completed });
      toast.success(flipped.is_completed ? "Task completed" : "Task reopened");
    } catch (e) {
      onChange(items);
      toast.error((e as Error).message);
    }
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <ul className="divide-y divide-line">
      <AnimatePresence initial={false}>
        {items.map((item, i) => {
          const overdue = !item.is_completed && !!item.due_date && item.due_date < today;
          return (
            <motion.li
              key={item.id}
              layout
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.025 } }}
              exit={{ opacity: 0, height: 0 }}
              className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-surface-2/70"
            >
              <TaskCheckbox checked={item.is_completed} onChange={() => toggle(item)} />
              <div className="min-w-0 flex-1">
                <p className="relative text-[13px] leading-snug">
                  <span className={cn("transition-colors duration-300", item.is_completed ? "text-muted" : "text-ink")}>{item.text}</span>
                  <span
                    className={cn(
                      "pointer-events-none absolute left-0 top-1/2 h-px bg-muted transition-[width] duration-300 ease-out",
                      item.is_completed ? "w-full" : "w-0",
                    )}
                  />
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  {showMeeting && (
                    <Link
                      href={`/meetings/${item.meeting_id}${item.start_time !== null ? `?t=${item.start_time}` : ""}`}
                      className="flex max-w-[240px] items-center gap-1 truncate rounded-md px-1 py-0.5 transition-colors hover:bg-brand-50 hover:text-brand"
                    >
                      {item.start_time !== null && <Play className="h-2.5 w-2.5 shrink-0" fill="currentColor" />}
                      <span className="truncate">{item.meeting_title}</span>
                      {item.start_time !== null && <span className="font-mono tabular-nums">· {formatTimestamp(item.start_time)}</span>}
                    </Link>
                  )}
                  {item.due_date && (
                    <span
                      className={cn(
                        "flex items-center gap-1 rounded-full px-1.5 py-0.5",
                        overdue ? "bg-rose-50 font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400" : "bg-surface-2",
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      {overdue ? "Overdue · " : ""}
                      {formatDate(item.due_date, { year: undefined })}
                    </span>
                  )}
                </div>
              </div>
              {item.assignee && (
                <span className="flex items-center gap-1.5 text-[11px] text-muted" title={item.assignee.name}>
                  <Avatar name={item.assignee.name} size="sm" />
                  <span className="hidden max-w-24 truncate sm:inline">{item.assignee.name}</span>
                </span>
              )}
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}
