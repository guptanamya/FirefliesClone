"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import { popover } from "./motion";

interface DropdownProps {
  trigger: (props: { open: boolean; toggle: () => void }) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  side?: "bottom" | "top";
  className?: string;
}

/** Click-outside dropdown with an animated popover, used for menus and popovers. */
export function Dropdown({ trigger, children, align = "right", side = "bottom", className }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      <AnimatePresence>
        {open && (
          <motion.div
            variants={popover}
            initial="hidden"
            animate="show"
            exit="exit"
            style={{ transformOrigin: `${side === "bottom" ? "top" : "bottom"} ${align}` }}
            className={cn(
              "absolute z-50 min-w-52 rounded-xl border border-line bg-surface p-1.5 shadow-pop",
              align === "right" ? "right-0" : "left-0",
              side === "bottom" ? "top-full mt-2" : "bottom-full mb-2",
              className,
            )}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  danger,
  href,
  hint,
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
  href?: string;
  hint?: string;
}) {
  const cls = cn(
    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors",
    danger ? "text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10" : "text-ink hover:bg-surface-2",
  );
  const body = (
    <>
      <span className={cn("shrink-0", danger ? "" : "text-muted")}>{icon}</span>
      <span className="flex-1">{children}</span>
      {hint && <span className="text-[11px] font-normal text-muted">{hint}</span>}
    </>
  );
  if (href)
    return (
      <a href={href} className={cls} onClick={onClick}>
        {body}
      </a>
    );
  return (
    <button className={cls} onClick={onClick}>
      {body}
    </button>
  );
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted/80">{children}</div>;
}
