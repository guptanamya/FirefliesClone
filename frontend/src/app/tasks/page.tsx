"use client";

import { motion } from "framer-motion";
import { CheckCircle2, CheckSquare, CircleDashed, ListTodo } from "lucide-react";
import { useMemo, useState } from "react";
import { TaskList } from "@/components/home/TaskList";
import { useApp } from "@/components/layout/AppContext";
import { fadeUp, stagger } from "@/components/ui/motion";
import { EmptyState, ErrorState, RowSkeleton } from "@/components/ui/States";
import { Tabs } from "@/components/ui/Tabs";
import { useAsync } from "@/hooks/useAsync";
import { api } from "@/lib/api";

type Filter = "open" | "done" | "all";

export default function TasksPage() {
  const { dataVersion } = useApp();
  const [filter, setFilter] = useState<Filter>("open");
  const [assignee, setAssignee] = useState("");
  const { data, setData, loading, error, reload } = useAsync(() => api.listActionItems(undefined), String(dataVersion));

  const all = useMemo(() => data ?? [], [data]);
  const assignees = useMemo(() => [...new Set(all.map((i) => i.assignee?.name).filter(Boolean) as string[])].sort(), [all]);
  const byAssignee = all.filter((i) => !assignee || i.assignee?.name === assignee);
  const visible = byAssignee.filter((i) => filter === "all" || (filter === "open" ? !i.is_completed : i.is_completed));
  const openCount = byAssignee.filter((i) => !i.is_completed).length;
  const doneCount = byAssignee.length - openCount;
  const pct = byAssignee.length ? Math.round((doneCount / byAssignee.length) * 100) : 0;

  return (
    <motion.div variants={stagger(0.06)} initial="hidden" animate="show" className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
      <motion.div variants={fadeUp}>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Tasks</p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight">Action Items</h1>
        <p className="mt-1 text-sm text-muted">Every commitment extracted from your meetings, in one place.</p>
      </motion.div>

      <motion.div variants={fadeUp} className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Open", value: openCount, icon: CircleDashed, tone: "text-amber-500" },
          { label: "Completed", value: doneCount, icon: CheckCircle2, tone: "text-emerald-500" },
          { label: "Completion", value: `${pct}%`, icon: ListTodo, tone: "text-brand" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-2 text-xs font-medium text-muted">
              <Icon className={`h-4 w-4 ${tone}`} /> {label}
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
            {label === "Completion" && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
                <motion.div
                  className="h-full rounded-full bg-emerald-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.6 }}
                />
              </div>
            )}
          </div>
        ))}
      </motion.div>

      <motion.div variants={fadeUp} className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs
          layoutId="tasks-filter"
          variant="pill"
          value={filter}
          onChange={setFilter}
          tabs={[
            { id: "open", label: "Open", count: openCount },
            { id: "done", label: "Completed", count: doneCount },
            { id: "all", label: "All" },
          ]}
        />
        <select
          value={assignee}
          onChange={(e) => setAssignee(e.target.value)}
          className="h-9 rounded-lg border border-line bg-surface px-3 text-[13px] shadow-card focus:outline-none"
          aria-label="Filter by assignee"
        >
          <option value="">Everyone</option>
          {assignees.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <span className="text-xs text-muted tabular-nums">{visible.length} tasks</span>
      </motion.div>

      <motion.div variants={fadeUp} className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {loading && !data ? (
          <RowSkeleton count={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : visible.length ? (
          <TaskList items={visible} onChange={(next) => setData((prev) => (prev ?? []).map((i) => next.find((n) => n.id === i.id) ?? i))} />
        ) : (
          <EmptyState
            icon={CheckSquare}
            title={filter === "open" ? "All caught up" : "Nothing here"}
            description="No tasks match this filter."
          />
        )}
      </motion.div>
    </motion.div>
  );
}
