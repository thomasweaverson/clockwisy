import { useEffect, useRef, useState, type RefObject } from "react";
import { clockAudio } from "../utils/clock-audio";
import {
  calculate24Hour,
  degreesToHours,
  degreesToHoveredHour,
  getAngleFromCoordinates,
  hoursToDegrees,
  minutesToDegrees,
  type ClockPreview
} from "../utils/clock-math";

const MINUTES_PER_DAY = 24 * 60;

const getShortestMinuteDelta = (target: number, base: number): number => {
  const delta = (((target - base) % 60) + 60) % 60;
  return delta > 30 ? delta - 60 : delta;
};

const normalizeMinutesOfDay = (total: number): number => {
  return ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
};

type ActiveHand = "hour" | "minute" | null;

type UseClockDragProps = {
  hours: number;
  minutes: number;
  svgRef: RefObject<SVGSVGElement | null>;
  isHoveringHand: boolean;
  setHoveredHour: (hour: number | null) => void;
  onChangeTime: (hours: number, minutes: number) => void;
  onPreview: (preview: ClockPreview | null) => void;
};

export const useClockDrag = ({
  hours,
  minutes,
  svgRef,
  isHoveringHand,
  setHoveredHour,
  onChangeTime,
  onPreview,
}: UseClockDragProps) => {
  const [activeHand, setActiveHand] = useState<ActiveHand>(null);
  const [localHourDeg, setLocalHourDeg] = useState<number | null>(null);

  const wasDraggingRef = useRef(false);

  const isAnimatingRef = useRef(false);

  const animationFrameRef = useRef<number | null>(null);

  // Continuous "minutes of the day" accumulated while dragging the minute
  // hand. Using an accumulator avoids the rounding boundary (59.5 min) that
  // made the hour jump one step too far right before/after 12 o'clock.
  const minuteDragTotalRef = useRef<number | null>(null);
  const minuteDragPrevRef = useRef<number | null>(null);

  const onPreviewRef = useRef(onPreview);
  useEffect(() => {
    onPreviewRef.current = onPreview;
  }, [onPreview]);

  useEffect(() => {
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      onPreviewRef.current(null);
    };
  }, []);

  const isPm = hours >= 12;
  const minuteDeg = minutesToDegrees(minutes);
  const hourDeg = localHourDeg !== null ? localHourDeg : hoursToDegrees(hours, minutes, true);

  const animateHourHandTo = (targetDeg: number, currentDeg: number, onComplete?: () => void) => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    isAnimatingRef.current = true;

    const halfDayStart = hours >= 12 ? 12 : 0;

    let diff = targetDeg - currentDeg;
    if (diff > 180) { diff -= 360; }
    if (diff < -180) { diff += 360; }

    const duration = 250;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      const nextDeg = currentDeg + diff * ease;

      setLocalHourDeg(nextDeg);
      onPreview({
        hour24: halfDayStart + ((nextDeg / 30) % 12),
        minute: minutes,
        source: "hourHand",
      });

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(step);
      } else {
        animationFrameRef.current = null;
        clockAudio.playClick();

        if (onComplete) {
          onComplete();
        }

        setLocalHourDeg(null);

        isAnimatingRef.current = false;
        onPreview(null);
      }
    };

    animationFrameRef.current = requestAnimationFrame(step);
  };

  const handleSvgMouseMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") {
      setHoveredHour(null);
      return;
    }

    if (activeHand || isHoveringHand || !svgRef.current) {
      setHoveredHour(null);
      return;
    }
    const rect = svgRef.current.getBoundingClientRect();
    const currentAngle = getAngleFromCoordinates(e.clientX, e.clientY, rect);
    setHoveredHour(degreesToHoveredHour(currentAngle));
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (wasDraggingRef.current) { return; }

    if (isAnimatingRef.current) { return; }

    if (activeHand || isHoveringHand || !svgRef.current) { return; }

    const rect = svgRef.current.getBoundingClientRect();
    const currentAngle = getAngleFromCoordinates(e.clientX, e.clientY, rect);
    const clickedHour = degreesToHoveredHour(currentAngle);

    const target24Hour = calculate24Hour(clickedHour, hours);
    const currentHourDeg = hoursToDegrees(hours, minutes, true);
    const targetHourDeg = hoursToDegrees(target24Hour, minutes, true);

    if (Math.abs(currentHourDeg - targetHourDeg) < 0.1) { return; }

    setLocalHourDeg(currentHourDeg);
    animateHourHandTo(targetHourDeg, currentHourDeg, () => {
      onChangeTime(target24Hour, minutes);
    });
  };

  const handlePointerDown = (hand: "hour" | "minute", e: React.PointerEvent<SVGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setActiveHand(hand);
    setHoveredHour(null);
    wasDraggingRef.current = false;
    minuteDragTotalRef.current = null;
    minuteDragPrevRef.current = null;
    if (hand === "hour") { setLocalHourDeg(hoursToDegrees(hours, minutes, true)); }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGElement>) => {
    if (!activeHand || !svgRef.current) { return; }

    wasDraggingRef.current = true;

    const rect = svgRef.current.getBoundingClientRect();
    const currentAngle = getAngleFromCoordinates(e.clientX, e.clientY, rect);

    if (activeHand === "minute") {
      const minuteFloat = currentAngle / 6;

      if (minuteDragTotalRef.current === null || minuteDragPrevRef.current === null) {
        minuteDragTotalRef.current = hours * 60 + minutes + getShortestMinuteDelta(minuteFloat, minutes);
      } else {
        minuteDragTotalRef.current += getShortestMinuteDelta(minuteFloat, minuteDragPrevRef.current);
      }
      minuteDragPrevRef.current = minuteFloat;

      const total = minuteDragTotalRef.current;
      const normalizedTotal = normalizeMinutesOfDay(total);

      const roundedTotal = Math.round(total);
      const newHours = ((Math.floor(roundedTotal / 60) % 24) + 24) % 24;
      const newMinutes = ((roundedTotal % 60) + 60) % 60;

      if (newMinutes !== minutes) {
        if (newHours !== hours) { clockAudio.playHourTick(); }
        else { clockAudio.playTick(); }
      }

      if (newMinutes !== minutes || newHours !== hours) {
        onChangeTime(newHours, newMinutes);
      }

      onPreview({
        hour24: normalizedTotal / 60,
        minute: normalizedTotal % 60,
        source: "minuteHand",
      });
    } else if (activeHand === "hour") {
      let updatedHours = hours;
      if (localHourDeg !== null) {
        const prevAngle = localHourDeg;
        if (prevAngle >= 330 && currentAngle <= 30) { updatedHours = isPm ? (hours - 12) : (hours + 12); }
        else if (prevAngle <= 30 && currentAngle >= 330) { updatedHours = isPm ? (hours - 12) : (hours + 12); }
      }
      setLocalHourDeg(currentAngle);

      const base12Hour = degreesToHours(currentAngle);
      if (base12Hour !== (hours % 12)) {
        clockAudio.playHourTick();
      }

      const currentIsPm = updatedHours >= 12;
      let final24Hour = currentIsPm ? (base12Hour === 12 ? 12 : base12Hour + 12) : (base12Hour === 12 ? 0 : base12Hour);
      final24Hour = (final24Hour + 24) % 24;

      onChangeTime(final24Hour, minutes);

      const halfDayStart = updatedHours >= 12 ? 12 : 0;
      const base12Continuous = (currentAngle / 30) % 12;
      onPreview({
        hour24: (halfDayStart + base12Continuous) % 24,
        minute: minutes,
        source: "hourHand",
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<SVGElement>) => {
    if (!activeHand) { return; }
    e.currentTarget.releasePointerCapture(e.pointerId);

    if (activeHand === "hour" && localHourDeg !== null) {
      const targetHourDeg = hoursToDegrees(hours, minutes, true);
      animateHourHandTo(targetHourDeg, localHourDeg);
    } else if (activeHand === "minute") {
      clockAudio.playClick();
      minuteDragTotalRef.current = null;
      minuteDragPrevRef.current = null;
      onPreview(null);
    } else {
      onPreview(null);
    }

    setActiveHand(null);

    setTimeout(() => {
      wasDraggingRef.current = false;
    }, 50);
  };

  return {
    hourDeg,
    minuteDeg,
    activeHand,
    handleSvgMouseMove,
    handleSvgClick,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
};
