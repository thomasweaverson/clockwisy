import { useCallback, useEffect, useRef, useState } from "react";
import type { ClockTime } from "./use-clock-sync";
import type { ClockPreview } from "../utils/clock-math";

// Время анимации синхронизации (мс). Меняйте здесь, чтобы настроить скорость.
export const SYNC_ANIMATION_DURATION_MS = 600;

const MIN_DURATION_MS = 120;
const WRAP_MARGIN_MS = 120;

const easeInOutQuad = (t: number): number => {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

const normalizeModulo = (value: number, max: number): number => {
  return ((value % max) + max) % max;
};

const getShortestDelta = (from: number, to: number, max: number): number => {
  const delta = normalizeModulo(to - from, max);
  return delta > max / 2 ? delta - max : delta;
};

type UseSyncAnimationOptions = {
  onPreview: (preview: ClockPreview | null) => void;
  onComplete: (target: ClockTime) => void;
};

export function useSyncAnimation({ onPreview, onComplete }: UseSyncAnimationOptions) {
  const frameRef = useRef<number | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const cancelSyncAnimation = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    setIsSyncing(false);
    onPreview(null);
  }, [onPreview]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, []);

  const startSyncAnimation = useCallback((from: ClockTime, isAmPm: boolean) => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const startedAt = performance.now();
    const now = new Date();

    if (prefersReducedMotion) {
      const immediateTarget: ClockTime = {
        hours: now.getHours(),
        minutes: now.getMinutes(),
      };

      onComplete(immediateTarget);
      onPreview(null);
      return;
    }

    // Aim at the time that will be current when the animation ends. This keeps
    // the committed value fresh even if the animation crosses a minute boundary.
    const msToNextMinute = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds());
    const duration = Math.min(
      SYNC_ANIMATION_DURATION_MS,
      Math.max(MIN_DURATION_MS, msToNextMinute - WRAP_MARGIN_MS),
    );

    const endDate = new Date(Date.now() + duration);
    const target: ClockTime = {
      hours: endDate.getHours(),
      minutes: endDate.getMinutes(),
    };

    // Hands: shortest path on their own dials.
    const startHourPhase = normalizeModulo(from.hours + from.minutes / 60, 12);
    const targetHourPhase = normalizeModulo(target.hours + target.minutes / 60, 12);
    const deltaHourPhase = getShortestDelta(startHourPhase, targetHourPhase, 12);

    const startMinutePhase = from.minutes;
    const deltaMinutePhase = getShortestDelta(startMinutePhase, target.minutes, 60);

    // Hours drum: shortest path in the scale it currently displays.
    const drumScale = isAmPm ? 12 : 24;
    const startDrum = normalizeModulo(from.hours, drumScale);
    const targetDrum = normalizeModulo(target.hours, drumScale);
    const deltaDrum = getShortestDelta(startDrum, targetDrum, drumScale);

    setIsSyncing(true);

    const step = (frameNow: number) => {
      const progress = Math.min((frameNow - startedAt) / duration, 1);
      const ease = easeInOutQuad(progress);

      // Unwrapped values are intentional: the drums scroll through them
      // continuously, while the hands normalize them by their own period.
      onPreview({
        hour24: startHourPhase + deltaHourPhase * ease,
        minute: startMinutePhase + deltaMinutePhase * ease,
        hourDrum: startDrum + deltaDrum * ease,
        source: "sync",
      });

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(step);
      } else {
        frameRef.current = null;
        setIsSyncing(false);
        onComplete(target);
        onPreview(null);
      }
    };

    frameRef.current = requestAnimationFrame(step);
  }, [onComplete, onPreview]);

  return {
    startSyncAnimation,
    cancelSyncAnimation,
    isSyncing,
  };
}
