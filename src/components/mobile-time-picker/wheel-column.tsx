import { useWheelPhysics } from "../../hooks/use-wheel-physics";
import { useTheme } from "../../theme/use-theme";
import { ITEM_HEIGHT, VISIBLE_ITEMS, WHEEL_HEIGHT } from "./constants";
import WheelItem from "./wheel-item";

interface WheelColumnProps {
  value: number;
  max: number;
  inertiaCoefficient: number;
  onChange: (value: number, loopDelta: number) => void;
  onStartAnimating: () => boolean;
  onStopAnimating: () => void;
  onContinuousChange?: (continuousIndex: number) => void;
  previewValue?: number | null;
  stepAnimation?: boolean;
  scrollValue?: number | null;
  formatLabel?: (value: number) => string; // Новый необязательный проп
}

const CONTAINER_WIDTH_PX = "100px";

const getShortestDelta = (target: number, base: number, max: number): number => {
  const half = max / 2;
  return (((target - base + half) % max) + max) % max - half;
};

export default function WheelColumn(props: WheelColumnProps) {
  const { value, max, formatLabel, previewValue, stepAnimation, scrollValue } = props;
  const { isDark } = useTheme();

  // Извлекаем расчеты физики и хандлеры событий
  const { renderValue, visualOffset, isSnapping, isAnimating, pointerHandlers } = useWheelPhysics(props);

  // Sync-driven mode: follow an unwrapped value so the drum can scroll through
  // an arbitrary distance instead of only a fraction around the committed value.
  const isScrollMode = !isAnimating && scrollValue !== null && scrollValue !== undefined;

  // Stepped mode: the drum is driven by the committed integer value and only
  // rolls one slot when that value changes, using the CSS transition below.
  const isSteppedMode = !isScrollMode && stepAnimation === true && !isAnimating;

  // External (hand-driven) preview: base the drum on the committed value prop
  // instead of the local `renderValue` state, otherwise the one-frame lag of
  // the state sync produces a visible jump every time the committed value ticks.
  const isExternalPreview =
    !isScrollMode &&
    !isSteppedMode &&
    !isAnimating &&
    previewValue !== null &&
    previewValue !== undefined;

  const useCommittedBase = !isAnimating;
  const displayValue = useCommittedBase
    ? (((value % max) + max) % max)
    : renderValue;
  const displayOffset = useCommittedBase ? 0 : visualOffset;
  const externalOffset = isExternalPreview
    ? -getShortestDelta(previewValue, displayValue, max) * ITEM_HEIGHT
    : 0;

  const visibleRange = Math.floor(VISIBLE_ITEMS / 2);
  const items: {
    value: number;
    offset: number;
    visualOffset: number;
    isSnapping: boolean;
  }[] = [];

  if (isScrollMode) {
    const base = Math.round(scrollValue);
    const fraction = scrollValue - base;

    for (let offset = -visibleRange; offset <= visibleRange; offset++) {
      const itemValue = (((base + offset) % max) + max) % max;

      items.push({
        value: itemValue,
        offset: offset - fraction,
        visualOffset: 0,
        isSnapping: false,
      });
    }
  } else {
    for (let offset = -visibleRange; offset <= visibleRange; offset++) {
      const normalized = (((displayValue + offset) % max) + max) % max;

      items.push({
        value: normalized,
        offset,
        visualOffset: displayOffset + externalOffset,
        isSnapping: isSteppedMode || (isSnapping && !isExternalPreview),
      });
    }
  }

  return (
    <div
      {...pointerHandlers}
      className="relative overflow-hidden rounded-2xl px-6 touch-none select-none"
      style={{
        height: `${WHEEL_HEIGHT}px`,
        width: CONTAINER_WIDTH_PX,
      }}
    >
      {/* Затемняющий градиент сверху и снизу */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: isDark
            ? "linear-gradient(to bottom, rgba(15,23,42,0.38) 0%, rgba(15,23,42,0.14) 18%, rgba(15,23,42,0.02) 35%, rgba(15,23,42,0.02) 65%, rgba(15,23,42,0.14) 82%, rgba(15,23,42,0.38) 100%)"
            : "linear-gradient(to bottom, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.18) 18%, rgba(255,255,255,0.02) 35%, rgba(255,255,255,0.02) 65%, rgba(255,255,255,0.18) 82%, rgba(255,255,255,0.55) 100%)",
        }}
      />

      {/* Центральная рамка фокуса */}
      <div
        className="absolute left-2 right-2 z-0 rounded-xl border border-slate-500/20 bg-slate-500/5 backdrop-blur-sm dark:border-slate-400/20 dark:bg-white/5"
        style={{
          height: `${ITEM_HEIGHT}px`,
          top: `${ITEM_HEIGHT * visibleRange}px`,
        }}
      />

      {/* Список элементов барабана */}
      <div className="relative h-full">
        {items.map((item) => {
          // Форматируем текст: если передан formatLabel — берем его, иначе бьем по классике с пададингом
          const label = formatLabel
            ? formatLabel(item.value)
            : item.value.toString().padStart(2, "0");

          return (
            <WheelItem
              key={item.value}
              value={item.value}
              label={label} // Твой WheelItem должен выводить label вместо value, если передан
              offsetFromCenter={item.offset}
              visualOffset={item.visualOffset}
              isSnapping={item.isSnapping}
            />
          );
        })}
      </div>
    </div>
  );
}
