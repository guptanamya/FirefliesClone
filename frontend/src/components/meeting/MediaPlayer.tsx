"use client";

import { motion } from "framer-motion";
import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { PlayerControls } from "@/hooks/usePlayer";
import { cn, formatTimestamp, speakerHex } from "@/lib/format";
import type { Chapter, Segment } from "@/lib/types";

const RATES = [0.75, 1, 1.25, 1.5, 2];
const BARS = 160;

interface Props {
  player: PlayerControls;
  segments: Segment[];
  chapters: Chapter[];
  activeSpeaker: string | null;
}

/** Deterministic pseudo-random in [0, 1). */
function rand(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Builds a fake-but-plausible waveform: bars inside a segment are tall and
 * coloured by speaker, bars in the gaps between utterances are near-silent.
 */
function buildWaveform(segments: Segment[], duration: number) {
  if (!duration || !segments.length) return [];
  const bars: { h: number; color: string | null }[] = [];
  let s = 0;
  for (let i = 0; i < BARS; i++) {
    const t = ((i + 0.5) / BARS) * duration;
    while (s < segments.length - 1 && segments[s].end_time < t) s++;
    const seg = segments[s];
    const inside = seg && seg.start_time <= t && t <= seg.end_time;
    if (!inside) {
      bars.push({ h: 0.08 + rand(i) * 0.08, color: null });
    } else {
      const base = 0.35 + rand(i * 7 + seg.id) * 0.55;
      const swell = Math.sin(((t - seg.start_time) / Math.max(1, seg.end_time - seg.start_time)) * Math.PI) * 0.25;
      bars.push({ h: Math.min(1, base + swell), color: speakerHex(seg.speaker?.name ?? "?") });
    }
  }
  return bars;
}

/** Bottom-docked player with a speaker-coloured waveform as its seek bar. */
export function MediaPlayer({ player, segments, chapters, activeSpeaker }: Props) {
  const barRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const { currentTime, duration, playing } = player;
  const pct = duration ? (currentTime / duration) * 100 : 0;
  const wave = useMemo(() => buildWaveform(segments, duration), [segments, duration]);
  const currentChapter = chapters.reduce<Chapter | null>((acc, c) => (c.start_time <= currentTime ? c : acc), null);

  const timeAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || !duration) return null;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return { x: ratio * rect.width, t: ratio * duration };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const at = timeAt(e.clientX);
    if (at) player.seek(at.t);
    const move = (ev: PointerEvent) => {
      const p = timeAt(ev.clientX);
      if (p) player.seek(p.t);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="glass relative z-20 border-t border-line px-4 py-3 shadow-[0_-8px_30px_-12px_rgba(23,20,43,0.18)] lg:px-6">
      <div className="flex items-center gap-3 lg:gap-5">
        {/* transport */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => player.skip(-15)}
            className="relative rounded-full p-2 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label="Back 15 seconds"
            title="Back 15s"
          >
            <RotateCcw className="h-[18px] w-[18px]" />
            <span className="absolute inset-0 flex items-center justify-center pt-0.5 text-[7px] font-bold">15</span>
          </button>
          <motion.button
            onClick={player.toggle}
            whileTap={{ scale: 0.88 }}
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 500, damping: 20 }}
            className="brand-gradient glow-brand flex h-11 w-11 items-center justify-center rounded-full text-white"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-5 w-5" fill="currentColor" /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" />}
          </motion.button>
          <button
            onClick={() => player.skip(15)}
            className="relative rounded-full p-2 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            aria-label="Forward 15 seconds"
            title="Forward 15s"
          >
            <RotateCw className="h-[18px] w-[18px]" />
            <span className="absolute inset-0 flex items-center justify-center pt-0.5 text-[7px] font-bold">15</span>
          </button>
        </div>

        <span className="w-11 text-right font-mono text-xs font-medium tabular-nums text-ink">{formatTimestamp(currentTime)}</span>

        {/* waveform seek bar */}
        <div className="min-w-0 flex-1">
          <div
            ref={barRef}
            onPointerDown={onPointerDown}
            onPointerMove={(e) => setHover(timeAt(e.clientX))}
            onPointerLeave={() => setHover(null)}
            role="slider"
            tabIndex={0}
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={formatTimestamp(currentTime)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                e.preventDefault();
                player.skip(5);
              }
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                player.skip(-5);
              }
            }}
            className={cn("group relative h-11 cursor-pointer touch-none select-none", playing && "wave-playing")}
          >
            <div className="absolute inset-x-0 top-1 flex h-7 items-center gap-[1.5px]">
              {wave.map((b, i) => {
                const played = ((i + 0.5) / BARS) * 100 <= pct;
                return (
                  <span
                    key={i}
                    className={cn("wave-bar flex-1 rounded-full", played && "played")}
                    style={{
                      height: `${Math.round(b.h * 100)}%`,
                      background: b.color ?? "var(--border-strong)",
                      opacity: played ? 1 : 0.32,
                      animationDelay: `${(i % 9) * -0.13}s`,
                    }}
                  />
                );
              })}
            </div>
            {/* chapter ticks */}
            {duration > 0 &&
              chapters.map((c) => (
                <span
                  key={c.id}
                  className="group/tick absolute bottom-0 top-0 z-10"
                  style={{ left: `${(c.start_time / duration) * 100}%` }}
                >
                  <span className="absolute bottom-0.5 h-2 w-[3px] -translate-x-1/2 rounded-full bg-ink/40 transition-colors group-hover/tick:bg-brand" />
                  <span className="pointer-events-none absolute bottom-full mb-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#17142b] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/tick:opacity-100">
                    <span className="font-mono text-[#c4b5fd]">{formatTimestamp(c.start_time)}</span> {c.title}
                  </span>
                </span>
              ))}
            {/* playhead */}
            <span
              className="pointer-events-none absolute top-0 z-10 h-9 w-[2px] -translate-x-1/2 rounded-full bg-ink shadow-[0_0_0_2px_var(--surface)]"
              style={{ left: `${pct}%` }}
            >
              <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-ink" />
            </span>
            {/* scrub preview */}
            {hover && (
              <>
                <span className="pointer-events-none absolute top-1 h-7 w-px bg-brand/60" style={{ left: hover.x }} />
                <span
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-[#17142b] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-white shadow-lg"
                  style={{ left: hover.x }}
                >
                  {formatTimestamp(hover.t)}
                </span>
              </>
            )}
          </div>
          <div className="-mt-1 flex justify-between text-[10px] text-muted">
            <span className="truncate">{currentChapter ? `Chapter · ${currentChapter.title}` : "Audio preview"}</span>
          </div>
        </div>

        <span className="w-11 font-mono text-xs tabular-nums text-muted">{formatTimestamp(duration)}</span>

        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length])}
          className="h-8 w-14 rounded-full border border-line bg-surface text-xs font-bold tabular-nums shadow-card transition-colors hover:border-brand/40 hover:text-brand"
          title="Playback speed"
        >
          {player.rate}x
        </motion.button>

        <div className="hidden w-44 items-center gap-2.5 xl:flex">
          {activeSpeaker ? (
            <>
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                {playing && <span className="pulse-dot absolute inset-0 rounded-full" style={{ background: speakerHex(activeSpeaker) }} />}
                <span className="relative h-2.5 w-2.5 rounded-full" style={{ background: speakerHex(activeSpeaker) }} />
              </span>
              <span className="min-w-0 truncate text-xs">
                <span className="font-semibold" style={{ color: speakerHex(activeSpeaker) }}>
                  {activeSpeaker}
                </span>
                <span className="text-muted"> {playing ? "speaking" : "paused"}</span>
              </span>
            </>
          ) : (
            <span className="text-xs text-muted">Press Space to play</span>
          )}
        </div>
      </div>
    </div>
  );
}
