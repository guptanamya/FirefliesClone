"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/format";
import { spring } from "./motion";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

interface Props<T extends string> {
  tabs: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Unique per screen so the sliding indicator animates between this group's tabs only. */
  layoutId: string;
  variant?: "underline" | "pill";
  className?: string;
}

/** Tab switcher with a spring-animated indicator (underline or pill). */
export function Tabs<T extends string>({ tabs, value, onChange, layoutId, variant = "underline", className }: Props<T>) {
  return (
    <div role="tablist" className={cn("flex", variant === "pill" ? "gap-1 rounded-xl bg-surface-2 p-1" : "gap-1", className)}>
      {tabs.map(({ id, label, icon: Icon, count }) => {
        const active = id === value;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={cn(
              "relative flex shrink-0 items-center gap-2 whitespace-nowrap text-[13px] font-semibold transition-colors",
              variant === "pill" ? "rounded-lg px-3 py-1.5" : "px-2.5 py-3",
              active ? (variant === "pill" ? "text-ink" : "text-brand") : "text-muted hover:text-ink",
            )}
          >
            {active &&
              (variant === "pill" ? (
                <motion.span
                  layoutId={layoutId}
                  transition={spring}
                  className="absolute inset-0 rounded-lg bg-surface shadow-card ring-1 ring-line"
                />
              ) : (
                <motion.span
                  layoutId={layoutId}
                  transition={spring}
                  className="brand-gradient absolute inset-x-2 -bottom-px h-[2px] rounded-full"
                />
              ))}
            <span className="relative flex items-center gap-2">
              {Icon && <Icon className="h-4 w-4" />}
              {label}
              {count !== undefined && count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-brand-50 text-brand" : "bg-surface-3 text-muted",
                  )}
                >
                  {count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
