import { cn } from "@/lib/format";

/** Decorative waveform with deterministic bar heights derived from a seed. */
export function MiniWaveform({ seed, bars = 28, className }: { seed: number; bars?: number; className?: string }) {
  const heights = Array.from({ length: bars }, (_, i) => {
    const n = Math.sin((seed * 131 + i) * 12.9898) * 43758.5453;
    const r = n - Math.floor(n);
    const envelope = Math.sin((i / (bars - 1)) * Math.PI) * 0.55 + 0.45;
    return Math.max(0.18, r * envelope);
  });
  return (
    <span className={cn("flex h-6 items-center gap-[2px]", className)} aria-hidden>
      {heights.map((h, i) => (
        <span key={i} className="w-[2px] rounded-full bg-current" style={{ height: `${Math.round(h * 100)}%`, opacity: 0.35 + h * 0.65 }} />
      ))}
    </span>
  );
}
