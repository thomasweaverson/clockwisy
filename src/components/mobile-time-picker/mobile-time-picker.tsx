import { useCallback, useEffect, useRef } from "react";
import { clockAudio } from "../../utils/clock-audio";
import type { ClockPreview, Hours, Minutes } from "../../utils/clock-math";
import WheelColumn from "./wheel-column";
import { useTheme } from "../../theme/use-theme";

type WheelType = "hours" | "minutes";

interface MobileTimePickerProps {
  hours: Hours;
  minutes: Minutes;
  isWorking: boolean;
  isAmPm: boolean;
  onChangeTime: (hours: Hours, minutes: Minutes) => void;
  preview: ClockPreview | null;
  onPreview: (preview: ClockPreview | null) => void;
}

type WheelAnchor = {
  index: number;
  total: number;
};

const MINUTES_PER_DAY = 24 * 60;

const getWrappedHours = (currentHours: number, delta: number): Hours => {
  return (((currentHours + delta + 24) % 24) as Hours);
};

const normalizeTotal = (total: number): number => {
  return ((total % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
};

const normalizeModulo = (value: number, max: number): number => {
  return ((value % max) + max) % max;
};

export default function MobileTimePicker({
  hours,
  minutes,
  isWorking,
  isAmPm,
  onChangeTime,
  preview,
  onPreview,
}: MobileTimePickerProps) {
  const stateRef = useRef({ hours, minutes });
  const activeWheelRef = useRef<WheelType | null>(null);
  const hoursAnchorRef = useRef<WheelAnchor | null>(null);
  const minutesAnchorRef = useRef<WheelAnchor | null>(null);

  const { themeClasses } = useTheme();
  const { containerBackground, containerBorder, textNeutral } = themeClasses;

  const CONTAINER_CLASSES = `
    relative flex items-center justify-center gap-6 rounded-2xl border p-4 backdrop-blur-md
    ${containerBackground} ${containerBorder}
  `.trim();

  const COLON_CLASSES = `
    pb-1 text-4xl font-bold select-none ${textNeutral}
  `.trim();

  useEffect(() => {
    stateRef.current = { hours, minutes };
  }, [hours, minutes]);

  const handleStartAnimating = useCallback((wheel: WheelType): boolean => {
    if (activeWheelRef.current === null || activeWheelRef.current === wheel) {
      activeWheelRef.current = wheel;

      if (wheel === "hours") {
        hoursAnchorRef.current = null;
      } else {
        minutesAnchorRef.current = null;
      }

      return true;
    }
    return false;
  }, []);

  const handleStopAnimating = useCallback(() => {
    activeWheelRef.current = null;
    hoursAnchorRef.current = null;
    minutesAnchorRef.current = null;
    onPreview(null);
  }, [onPreview]);

  const handleHoursContinuousChange = useCallback((continuousIndex: number) => {
    if (hoursAnchorRef.current === null) {
      const fractionalHours = continuousIndex - Math.round(continuousIndex);
      hoursAnchorRef.current = {
        index: continuousIndex,
        total: stateRef.current.hours * 60 + stateRef.current.minutes + fractionalHours * 60,
      };
    }

    const anchor = hoursAnchorRef.current;
    const total = normalizeTotal(anchor.total + (continuousIndex - anchor.index) * 60);

    onPreview({
      hour24: total / 60,
      // Rotating the hours wheel changes hours only: keep the minutes hand and
      // minutes wheel visually fixed at the current minute value.
      minute: stateRef.current.minutes,
      source: "hourWheel",
    });
  }, [onPreview]);

  const handleMinutesContinuousChange = useCallback((continuousIndex: number) => {
    if (minutesAnchorRef.current === null) {
      const fractionalMinutes = continuousIndex - Math.round(continuousIndex);
      minutesAnchorRef.current = {
        index: continuousIndex,
        total: stateRef.current.hours * 60 + stateRef.current.minutes + fractionalMinutes,
      };
    }

    const anchor = minutesAnchorRef.current;
    const total = normalizeTotal(anchor.total + (continuousIndex - anchor.index));

    onPreview({
      hour24: total / 60,
      minute: total % 60,
      source: "minuteWheel",
    });
  }, [onPreview]);

  const isPm = hours >= 12;

  const displayHoursValue = isAmPm ? (hours % 12) : hours;

  const hoursPreviewValue = preview
    ? normalizeModulo(preview.hour24, isAmPm ? 12 : 24)
    : null;
  const minutesPreviewValue = preview ? normalizeModulo(preview.minute, 60) : null;

  // Minute-hand drags and minute-wheel spins must not make the hours drum creep
  // fractionally. It stays on the current hour and smoothly rolls one step
  // only when the hour itself changes (minute 59 <-> 0 crossing).
  const isMinuteInteraction = preview?.source === "minuteHand" || preview?.source === "minuteWheel";
  const isSyncPreview = preview?.source === "sync";
  const hourScrollValue = isSyncPreview && preview.hourDrum !== undefined
    ? preview.hourDrum
    : null;
  const minuteScrollValue = isSyncPreview ? preview.minute : null;

  const formatAmPmHours = (val: number) => {
    const displayHour = val === 0 ? 12 : val;
    return displayHour.toString().padStart(2, "0");
  };

  const handleHoursChange = useCallback((nextHoursIndex: number, loopDelta: number) => {
    if (isAmPm) {
      let currentHours24 = stateRef.current.hours;

      if (loopDelta !== 0) {
        currentHours24 = getWrappedHours(currentHours24, loopDelta * 12);
      }

      const currentIsPm = currentHours24 >= 12;

      const targetHours = currentIsPm ? (nextHoursIndex + 12) : nextHoursIndex;
      stateRef.current.hours = targetHours as Hours;
    } else {
      stateRef.current.hours = nextHoursIndex as Hours;
    }

    clockAudio.playHourTick();
    onChangeTime(stateRef.current.hours, stateRef.current.minutes);
  }, [isAmPm, onChangeTime]);

  const handleMinutesChange = useCallback((nextMinutes: number, loopDelta: number) => {
    stateRef.current.minutes = nextMinutes as Minutes;

    if (loopDelta !== 0) {
      stateRef.current.hours = getWrappedHours(stateRef.current.hours, loopDelta);
      clockAudio.playHourTick();
    }

    onChangeTime(stateRef.current.hours, stateRef.current.minutes);
  }, [onChangeTime]);

  return (
    <section className={CONTAINER_CLASSES}>
      {/* Hours Column */}
      <WheelColumn
        value={displayHoursValue}
        max={isAmPm ? 12 : 24}
        inertiaCoefficient={2}
        onStartAnimating={() => handleStartAnimating("hours")}
        onStopAnimating={handleStopAnimating}
        onChange={handleHoursChange}
        onContinuousChange={handleHoursContinuousChange}
        previewValue={isMinuteInteraction ? null : hoursPreviewValue}
        stepAnimation={isMinuteInteraction}
        scrollValue={hourScrollValue}
        formatLabel={isAmPm ? formatAmPmHours : undefined}
      />

      {/* Flashing Time Divider */}
      <div className={`${COLON_CLASSES} ${isWorking ? "animate-clock-blink" : ""}`}>
        :
      </div>

      {/* Minutes Column */}
      <WheelColumn
        value={minutes}
        max={60}
        inertiaCoefficient={8}
        onStartAnimating={() => handleStartAnimating("minutes")}
        onStopAnimating={handleStopAnimating}
        onChange={handleMinutesChange}
        onContinuousChange={handleMinutesContinuousChange}
        previewValue={minutesPreviewValue}
        scrollValue={minuteScrollValue}
      />

      {isAmPm && (
        <span
          className={`
            absolute top-3 left-1/2 -translate-x-1/2
            text-xl font-bold tracking-wider select-none transition-colors duration-300
            ${textNeutral}
          `.trim()}
        >
          {isPm ? "PM" : "AM"}
        </span>
      )}
    </section>
  );
}
