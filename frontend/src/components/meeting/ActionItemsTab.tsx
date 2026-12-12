"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Link2, Play, Plus, Trash2, User } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { TaskCheckbox } from "@/components/ui/Checkbox";
import { inputClass } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { cn, formatDate, formatTimestamp } from "@/lib/format";
import type { ActionItem, Person } from "@/lib/types";

interface Props {
  meetingId: number;
  items: ActionItem[];
  participants: Person[];
  onChange: (items: ActionItem[]) => void;
  onSeek: (t: number) => void;
  /** Pre-filled text when creating an item from a transcript line. */
  draft: { text: string; segmentId: number | null; assignee: string } | null;
  onDraftConsumed: () => void;
}

export function ActionItemsTab({ meetingId, items, participants, onChange, onSeek, draft, onDraftConsumed }: Props) {
  const toast = useToast();
  const [text, setText] = useState(draft?.text ?? "");
  const [assignee, setAssignee] = useState(draft?.assignee ?? "");
  const [due, setDue] = useState("");
  const [segmentId, setSegmentId] = useState<number | null>(draft?.segmentId ?? null);
  const [adding, setAdding] = useState(!!draft);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");

  const done = items.filter((i) => i.is_completed).length;
  const pct = items.length ? (done / items.length) * 100 : 0;
  const today = new Date().toISOString().slice(0, 10);

  const replace = (item: ActionItem) => onChange(items.map((i) => (i.id === item.id ? item : i)));

  const resetForm = () => {
    setText("");
    setAssignee("");
    setDue("");
    setSegmentId(null);
    setAdding(false);
    onDraftConsumed();
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    try {
      const item = await api.createActionItem(meetingId, {
        text: text.trim(),
        assignee_name: assignee.trim() || null,
        due_date: due || null,
        segment_id: segmentId,
      });
      onChange([...items, item]);
      toast.success("Action item added");
      resetForm();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: ActionItem) => {
    // optimistic update, rolled back on failure
    replace({ ...item, is_completed: !item.is_completed });
    try {
      replace(await api.updateActionItem(item.id, { is_completed: !item.is_completed }));
      if (!item.is_completed) toast.success("Marked as complete");
    } catch (err) {
      replace(item);
      toast.error((err as Error).message);
    }
  };

  const saveEdit = async (item: ActionItem) => {
    setEditingId(null);
    if (!editText.trim() || editText.trim() === item.text) return;
    try {
      replace(await api.updateActionItem(item.id, { text: editText.trim() }));
      toast.success("Action item updated");
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const update = async (item: ActionItem, patch: { assignee_name?: string | null; due_date?: string | null }) => {
    try {
      replace(await api.updateActionItem(item.id, patch));
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const remove = async (item: ActionItem) => {
    onChange(items.filter((i) => i.id !== item.id));
    try {
      await api.deleteActionItem(item.id);
      toast.success("Action item deleted");
    } catch (err) {
      onChange(items);
      toast.error((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Progress</span>
          <span className="text-sm font-semibold tabular-nums">
            {done}
            <span className="text-muted">/{items.length} done</span>
          </span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-500"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: "spring", stiffness: 140, damping: 22 }}
          />
        </div>
      </div>

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const overdue = !item.is_completed && !!item.due_date && item.due_date < today;
            return (
              <motion.li
                key={item.id}
                layout
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: -16, transition: { duration: 0.15 } }}
                className={cn(
                  "group flex items-start gap-3 rounded-2xl border bg-surface p-3.5 shadow-card transition-colors",
                  item.is_completed ? "border-line bg-surface-2/50" : "border-line hover:border-brand/30",
                )}
              >
                <TaskCheckbox checked={item.is_completed} onChange={() => toggle(item)} />
                <div className="min-w-0 flex-1">
                  {editingId === item.id ? (
                    <input
                      autoFocus
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onBlur={() => saveEdit(item)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveEdit(item);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className={cn(inputClass, "py-1")}
                    />
                  ) : (
                    <p
                      onDoubleClick={() => {
                        setEditingId(item.id);
                        setEditText(item.text);
                      }}
                      title="Double-click to edit"
                      className="selectable-content relative cursor-text text-[13.5px] leading-snug"
                    >
                      <span className={cn("transition-colors duration-300", item.is_completed ? "text-muted" : "text-ink")}>
                        {item.text}
                      </span>
                      <span
                        className={cn(
                          "pointer-events-none absolute left-0 top-[0.7em] h-px bg-muted transition-[width] duration-300 ease-out",
                          item.is_completed ? "w-full" : "w-0",
                        )}
                      />
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-1.5 py-0.5 transition-colors hover:border-line-strong hover:bg-surface-2">
                      {item.assignee ? <Avatar name={item.assignee.name} size="xs" className="ring-0" /> : <User className="h-3.5 w-3.5" />}
                      <select
                        value={item.assignee?.name ?? ""}
                        onChange={(e) => update(item, { assignee_name: e.target.value || "" })}
                        className="cursor-pointer appearance-none bg-transparent pr-0.5 font-medium focus:outline-none"
                        aria-label="Assignee"
                      >
                        <option value="">Unassigned</option>
                        {participants.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                        {item.assignee && !participants.some((p) => p.id === item.assignee!.id) && (
                          <option value={item.assignee.name}>{item.assignee.name}</option>
                        )}
                      </select>
                    </label>
                    <label
                      className={cn(
                        "relative flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition-colors",
                        overdue
                          ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
                          : "border-line hover:border-line-strong hover:bg-surface-2",
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      {item.due_date
                        ? `${overdue ? "Overdue · " : "Due "}${formatDate(item.due_date, { year: undefined })}`
                        : "Add due date"}
                      <input
                        type="date"
                        value={item.due_date ?? ""}
                        onChange={(e) => update(item, { due_date: e.target.value || null })}
                        className="absolute inset-0 cursor-pointer opacity-0"
                        aria-label="Due date"
                      />
                    </label>
                    {item.start_time !== null && (
                      <button
                        onClick={() => onSeek(item.start_time!)}
                        className="flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 font-mono font-semibold tabular-nums text-brand transition-transform hover:scale-105"
                        title="Jump to this moment"
                      >
                        <Play className="h-2.5 w-2.5" fill="currentColor" />
                        {formatTimestamp(item.start_time)}
                      </button>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => remove(item)}
                  className="rounded-lg p-1.5 text-muted opacity-0 transition-all hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-500/10"
                  aria-label="Delete action item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {!items.length && !adding && <p className="py-6 text-center text-sm text-muted">No action items yet.</p>}
      </ul>

      <AnimatePresence mode="wait" initial={false}>
        {adding ? (
          <motion.form
            key="form"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            onSubmit={create}
            className="space-y-2.5 rounded-2xl border border-brand/30 bg-surface p-3.5 shadow-[0_0_0_4px_var(--ring)]"
          >
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What needs to be done?"
              className={inputClass}
            />
            <div className="flex flex-wrap gap-2">
              <input
                list="participant-names"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="Assignee"
                className={cn(inputClass, "w-40 flex-1")}
              />
              <datalist id="participant-names">
                {participants.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={cn(inputClass, "w-40")} />
            </div>
            {segmentId && (
              <p className="flex items-center gap-1 text-xs text-brand">
                <Link2 className="h-3 w-3" /> Linked to the transcript line you selected
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={resetForm}>
                Cancel
              </Button>
              <Button variant="gradient" size="sm" loading={saving} disabled={!text.trim()}>
                Add item
              </Button>
            </div>
          </motion.form>
        ) : (
          <motion.button
            key="add"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAdding(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong py-3 text-[13px] font-semibold text-muted transition-colors hover:border-brand hover:bg-brand-50/50 hover:text-brand"
          >
            <Plus className="h-4 w-4" />
            Add action item
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
