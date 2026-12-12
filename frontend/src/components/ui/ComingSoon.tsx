"use client";

import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { useToast } from "./Toast";
import { fadeUp, stagger } from "./motion";

interface ComingSoonProps {
  /** Rendered icon element (elements, unlike components, can cross the server/client boundary). */
  icon?: React.ReactNode;
  title: string;
  description: string;
  bullets?: string[];
}

export function ComingSoon({ icon = <Sparkles className="h-8 w-8" />, title, description, bullets = [] }: ComingSoonProps) {
  const toast = useToast();
  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <motion.div
        variants={stagger(0.06)}
        initial="hidden"
        animate="show"
        className="relative overflow-hidden rounded-3xl border border-line bg-surface p-10 text-center shadow-card"
      >
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="brand-gradient pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full opacity-20 blur-3xl" />
        <motion.div variants={fadeUp} className="relative">
          <div className="brand-gradient glow-brand mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl text-white">
            {icon}
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand">
            <Sparkles className="h-3 w-3" /> Coming soon
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">{description}</p>
        </motion.div>
        {bullets.length > 0 && (
          <motion.ul variants={stagger(0.05, 0.1)} className="relative mx-auto mt-8 grid max-w-xl gap-2 text-left text-sm sm:grid-cols-2">
            {bullets.map((b) => (
              <motion.li
                key={b}
                variants={fadeUp}
                className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2/60 px-3.5 py-3"
              >
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                {b}
              </motion.li>
            ))}
          </motion.ul>
        )}
        <motion.div variants={fadeUp} className="relative mt-8">
          <button
            onClick={() => toast.success("Thanks! We'll let you know when it's ready.")}
            className="brand-gradient glow-brand rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition-transform active:scale-[0.97]"
          >
            Join the waitlist
          </button>
        </motion.div>
      </motion.div>
    </div>
  );
}
