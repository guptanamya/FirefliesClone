"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownUp, Calendar, ChevronDown, Hash, Search, User, X } from "lucide-react";
import { cn, formatDate } from "@/lib/format";
import type { MeetingFilters, PersonWithCount, SortOption, TagWithCount } from "@/lib/types";

interface Props {
  filters: MeetingFilters;
  onChange: (f: MeetingFilters) => void;
  people: PersonWithCount[];
  tags: TagWithCount[];
}

const control =
  "h-9 rounded-lg border border-line bg-surface text-[13px] text-ink shadow-card transition-all hover:border-line-strong focus:border-brand/50 focus:shadow-[0_0_0_3px_var(--ring)] focus:outline-none";

function SelectWrap({ icon: Icon, active, children }: { icon: typeof User; active?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative">
      <Icon
        className={cn("pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2", active ? "text-brand" : "text-muted")}
      />
      {children}
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
    </div>
  );
}

const SORT_LABEL: Record<SortOption, string> = { recent: "Most recent", oldest: "Oldest first", longest: "Longest", title: "Title A–Z" };

export function MeetingFiltersBar({ filters, onChange, people, tags }: Props) {
  const set = (patch: Partial<MeetingFilters>) => onChange({ ...filters, ...patch });

  const chips = [
    filters.q && { key: "q", label: `“${filters.q}”`, clear: { q: undefined } },
    filters.participant && { key: "participant", label: filters.participant, icon: User, clear: { participant: undefined } },
    filters.tag && { key: "tag", label: `#${filters.tag}`, clear: { tag: undefined } },
    filters.date_from && {
      key: "from",
      label: `From ${formatDate(`${filters.date_from}T12:00:00`)}`,
      icon: Calendar,
      clear: { date_from: undefined },
    },
    filters.date_to && {
      key: "to",
      label: `Until ${formatDate(`${filters.date_to}T12:00:00`)}`,
      icon: Calendar,
      clear: { date_to: undefined },
    },
  ].filter(Boolean) as { key: string; label: string; icon?: typeof User; clear: Partial<MeetingFilters> }[];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={filters.q ?? ""}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Search meetings by title"
            className={cn(control, "w-full pl-9 pr-3 placeholder:text-muted/80")}
          />
        </div>

        <SelectWrap icon={User} active={!!filters.participant}>
          <select
            value={filters.participant ?? ""}
            onChange={(e) => set({ participant: e.target.value })}
            className={cn(control, "max-w-48 cursor-pointer appearance-none pl-8 pr-7")}
            aria-label="Filter by participant"
          >
            <option value="">All participants</option>
            {people.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name} ({p.meeting_count})
              </option>
            ))}
          </select>
        </SelectWrap>

        <SelectWrap icon={Hash} active={!!filters.tag}>
          <select
            value={filters.tag ?? ""}
            onChange={(e) => set({ tag: e.target.value })}
            className={cn(control, "max-w-44 cursor-pointer appearance-none pl-8 pr-7")}
            aria-label="Filter by tag"
          >
            <option value="">All topics</option>
            {tags.map((t) => (
              <option key={t.id} value={t.name}>
                {t.name} ({t.meeting_count})
              </option>
            ))}
          </select>
        </SelectWrap>

        <div className={cn(control, "flex items-center gap-1 pl-2.5 pr-1")}>
          <Calendar className={cn("h-4 w-4 shrink-0", filters.date_from || filters.date_to ? "text-brand" : "text-muted")} />
          <input
            type="date"
            value={filters.date_from ?? ""}
            onChange={(e) => set({ date_from: e.target.value })}
            className="w-[118px] bg-transparent text-[12px] focus:outline-none"
            aria-label="From date"
          />
          <span className="text-xs text-muted">–</span>
          <input
            type="date"
            value={filters.date_to ?? ""}
            onChange={(e) => set({ date_to: e.target.value })}
            className="w-[118px] bg-transparent text-[12px] focus:outline-none"
            aria-label="To date"
          />
        </div>

        <SelectWrap icon={ArrowDownUp}>
          <select
            value={filters.sort ?? "recent"}
            onChange={(e) => set({ sort: e.target.value as SortOption })}
            className={cn(control, "cursor-pointer appearance-none pl-8 pr-7")}
            aria-label="Sort"
          >
            {(Object.keys(SORT_LABEL) as SortOption[]).map((s) => (
              <option key={s} value={s}>
                {SORT_LABEL[s]}
              </option>
            ))}
          </select>
        </SelectWrap>
      </div>

      <AnimatePresence initial={false}>
        {chips.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center gap-1.5 pb-0.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Filters</span>
              <AnimatePresence initial={false}>
                {chips.map((c) => (
                  <motion.button
                    key={c.key}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => set(c.clear)}
                    className="group flex items-center gap-1 rounded-full border border-brand-100 bg-brand-50 py-1 pl-2.5 pr-1.5 text-xs font-medium text-brand"
                  >
                    {c.icon && <c.icon className="h-3 w-3" />}
                    {c.label}
                    <X className="h-3.5 w-3.5 rounded-full opacity-60 transition-opacity group-hover:opacity-100" />
                  </motion.button>
                ))}
              </AnimatePresence>
              <button onClick={() => onChange({ sort: filters.sort })} className="ml-1 text-xs font-semibold text-muted hover:text-ink">
                Clear all
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
