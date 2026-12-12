import { useCallback, useEffect, useState } from "react";
import { type Hours, type Minutes } from "../utils/clock-math";

export type ClockTime = {
  hours: Hours;
  minutes: Minutes;
};

export const getSystemTime = (): ClockTime => {
  const now = new Date();
  return {
    hours: now.getHours() as Hours,
    minutes: now.getMinutes() as Minutes,
  };
};

export function useClockSync() {
  const [time, setTime] = useState<ClockTime>(getSystemTime);
  const [isSynchronized, setIsSynchronized] = useState(true);

  useEffect(() => {
    if (!isSynchronized) { return; }

    let timeoutId: ReturnType<typeof setTimeout>;

    // Recursively re-align to the next minute boundary on every tick,
    // so the clock never accumulates drift (also after tab throttling/sleep).
    const scheduleNextMinute = () => {
      const now = new Date();
      const msUntilNextMinute = 60000 - (now.getSeconds() * 1000 + now.getMilliseconds());

      timeoutId = setTimeout(() => {
        setTime(getSystemTime());
        scheduleNextMinute();
      }, msUntilNextMinute);
    };

    scheduleNextMinute();

    return () => {
      clearTimeout(timeoutId);
    };
  }, [isSynchronized]);

  const updateTime = useCallback((newHours: Hours, newMinutes: Minutes) => {
    setIsSynchronized(false);
    setTime({ hours: newHours, minutes: newMinutes });
  }, []);

  const synchronizeAt = useCallback((target: ClockTime) => {
    setTime(target);
    setIsSynchronized(true);
  }, []);

  const disableSynchronization = useCallback(() => {
    setIsSynchronized(false);
  }, []);

  return {
    time,
    isSynchronized,
    updateTime,
    synchronizeAt,
    disableSynchronization,
  };
}
