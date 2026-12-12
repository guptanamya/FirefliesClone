"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface PlayerControls {
  currentTime: number;
  duration: number;
  playing: boolean;
  rate: number;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seek: (t: number) => void;
  skip: (delta: number) => void;
  setRate: (r: number) => void;
}

/**
 * Playback clock for the meeting player.
 *
 * Real audio is out of scope, so by default this simulates playback with
 * requestAnimationFrame. If an <audio>/<video> element is attached via
 * `mediaRef`, it drives the clock instead and the same controls apply.
 */
export function usePlayer(duration: number, mediaRef?: React.RefObject<HTMLMediaElement | null>): PlayerControls {
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRateState] = useState(1);
  const timeRef = useRef(0);
  const frame = useRef<number | null>(null);
  const last = useRef<number | null>(null);

  const media = () => mediaRef?.current ?? null;

  const update = useCallback((t: number) => {
    timeRef.current = t;
    setCurrentTime(t);
  }, []);

  // Simulated clock
  useEffect(() => {
    if (!playing || media()) return;
    const tick = (now: number) => {
      if (last.current !== null) {
        const next = timeRef.current + ((now - last.current) / 1000) * rate;
        if (next >= duration) {
          update(duration);
          setPlaying(false);
          return;
        }
        update(next);
      }
      last.current = now;
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      last.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, rate, duration, update]);

  // Real media element, if present
  useEffect(() => {
    const el = media();
    if (!el) return;
    const onTime = () => update(el.currentTime);
    const onEnd = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("ended", onEnd);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("ended", onEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [update]);

  const play = useCallback(() => {
    if (timeRef.current >= duration) update(0);
    media()?.play();
    setPlaying(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duration, update]);

  const pause = useCallback(() => {
    media()?.pause();
    setPlaying(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seek = useCallback(
    (t: number) => {
      const clamped = Math.min(Math.max(0, t), duration);
      const el = media();
      if (el) el.currentTime = clamped;
      update(clamped);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [duration, update],
  );

  const setRate = useCallback((r: number) => {
    const el = media();
    if (el) el.playbackRate = r;
    setRateState(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    currentTime,
    duration,
    playing,
    rate,
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    seek,
    skip: (delta) => seek(timeRef.current + delta),
    setRate,
  };
}
