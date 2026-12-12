import { useRef, useState } from "react";
import { type ClockStyle } from "../constants/clock-variants";
import { BREAK_POINT, CLOCK_DIAMETER } from "../constants/common";
import { useClockDrag } from "../hooks/use-clock-drag";
import { useWindowWidth } from "../hooks/use-window-size";
import { useTheme } from "../theme/use-theme";
import type { ClockPreview, Hours, Minutes } from "../utils/clock-math";
import ClockFace from "./clock-face";
import ClockHands from "./clock-hands";

interface AnalogClockProps {
  hours: Hours;
  minutes: Minutes;
  currentStyle: ClockStyle;
  onChangeTime: (hours: Hours, minutes: Minutes) => void;
  preview: ClockPreview | null;
  onPreview: (preview: ClockPreview | null) => void;
}

export default function AnalogClock({
  hours,
  minutes,
  currentStyle,
  onChangeTime,
  preview,
  onPreview,
}: AnalogClockProps) {
  const viewportWidth = useWindowWidth();
  const clockWidthCoefficient = viewportWidth > BREAK_POINT ? 1.8 : 1;

  const svgRef = useRef<SVGSVGElement>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [isHoveringHand, setIsHoveringHand] = useState(false);

  const { themeClasses } = useTheme();

  const { faceBackground } = themeClasses;

  const {
    hourDeg,
    minuteDeg,
    activeHand,
    handleSvgMouseMove,
    handleSvgClick,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  } = useClockDrag({
    hours,
    minutes,
    svgRef,
    isHoveringHand,
    setHoveredHour,
    onChangeTime: onChangeTime as (hours: number, minutes: number) => void,
    onPreview,
  });

  const handleSvgMouseLeave = () => {
    setHoveredHour(null);
  };

  // While any source publishes continuous time (dragging a hand, a spinning
  // wheel, or the settling animation), the hands follow it directly instead
  // of the stepped committed value.
  const displayHourDeg = preview
    ? (((preview.hour24 % 12) + 12) % 12) * 30
    : hourDeg;
  const displayMinuteDeg = preview
    ? (((preview.minute % 60) + 60) % 60) * 6
    : minuteDeg;

  return (
    <div className="relative flex items-center justify-center p-2 select-none">
      <svg
        ref={svgRef}
        width={CLOCK_DIAMETER * clockWidthCoefficient}
        height={CLOCK_DIAMETER * clockWidthCoefficient}
        viewBox="0 0 300 300"
        role="group"
        aria-label="Interactive analog clock. Drag the hands or click a number to set the time."
        onClick={handleSvgClick}
        onPointerMove={(e) => {
          handleSvgMouseMove(e);
          if (activeHand) {
            handlePointerMove(e);
          }
        }}
        onMouseLeave={handleSvgMouseLeave}
        onPointerUp={handlePointerUp}
        className={`
          rounded-full border-4 border-slate-400 touch-none
          transition-colors duration-700 cursor-pointer
          ${faceBackground}
        `.trim()}
      >

        <ClockFace currentStyle={currentStyle} hoveredHour={hoveredHour} />

        <ClockHands
          hourDeg={displayHourDeg}
          minuteDeg={displayMinuteDeg}
          activeHand={activeHand}
          setIsHoveringHand={setIsHoveringHand}
          handlePointerDown={handlePointerDown}
        />
      </svg>
    </div>
  );
}
