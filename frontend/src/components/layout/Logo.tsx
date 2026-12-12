import { cn } from "@/lib/format";

/** Original spark mark + wordmark. The small sparks twinkle (disabled for reduced motion). */
export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0" aria-hidden>
        <defs>
          <linearGradient id="ff-logo-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7c3aed" />
            <stop offset="55%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#ec4899" />
          </linearGradient>
          <radialGradient id="ff-logo-glow" cx="0.72" cy="0.7" r="0.5">
            <stop offset="0%" stopColor="#fde68a" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill="url(#ff-logo-bg)" />
        <rect width="36" height="36" rx="10" fill="url(#ff-logo-glow)" />
        {/* four-point spark */}
        <path d="M17 7.5c.9 4.9 2.9 6.9 7.8 7.8-4.9.9-6.9 2.9-7.8 7.8-.9-4.9-2.9-6.9-7.8-7.8 4.9-.9 6.9-2.9 7.8-7.8z" fill="#fff" />
        <circle className="spark" cx="26" cy="25.5" r="2.4" fill="#fde68a" />
        <circle className="spark" style={{ animationDelay: "-1.2s" }} cx="11" cy="26.5" r="1.3" fill="#fff" opacity="0.85" />
      </svg>
      {!compact && (
        <span className="text-[17px] font-bold tracking-tight text-white">
          fireflies<span className="text-[#f472b6]">.</span>
        </span>
      )}
    </span>
  );
}
