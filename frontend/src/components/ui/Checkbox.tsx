"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/format";

/** Round task checkbox with a spring "pop" and a drawn check mark. */
export function TaskCheckbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label?: string }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? (checked ? "Mark incomplete" : "Mark complete")}
      onClick={onChange}
      whileTap={{ scale: 0.85 }}
      animate={checked ? { scale: [1, 1.18, 1] } : { scale: 1 }}
      transition={{ duration: 0.28 }}
      className={cn(
        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200",
        checked ? "border-emerald-500 bg-emerald-500 text-white" : "border-line-strong bg-surface hover:border-brand",
      )}
    >
      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none">
        <motion.path
          d="M3.5 8.5l3 3 6-7"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        />
      </svg>
    </motion.button>
  );
}
