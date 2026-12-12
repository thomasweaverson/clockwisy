import { useCallback, useEffect, useState } from "react";
import { type ClockStyle } from "./constants/clock-variants";

import { useClockSync, type ClockTime } from "./hooks/use-clock-sync";
import { useSyncAnimation } from "./hooks/use-sync-animation";
import { ThemeProvider } from "./theme/theme-provider";

import AnalogClock from "./components/analog-clock";
import AppContainer from "./components/app-container";
import AppFooter from "./components/app-footer";
import AppHeader from "./components/app-header";
import ControlPanel from "./components/control-panel";
import MobileTimePicker from "./components/mobile-time-picker/mobile-time-picker";
import TimeInput from "./components/time-input";
import { useIsTouchDevice } from "./hooks/use-is-touch-device";
import { useWindowWidth } from "./hooks/use-window-size";
import type { Theme } from "./theme/types";
import { BREAK_POINT } from "./constants/common";
import type { ClockPreview } from "./utils/clock-math";
import { readStoredTheme, writeStoredTheme } from "./utils/theme-storage";

const getInitialTheme = (): Theme =>
  readStoredTheme() ??
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

export default function App() {
  const { time, isSynchronized, updateTime, synchronizeAt, disableSynchronization } = useClockSync();
  const [clockStyle, setClockStyle] = useState<ClockStyle>("roman");
  const [isAmPm, setIsAmPm] = useState(false);

  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [preview, setPreview] = useState<ClockPreview | null>(null);
  const isTouchDevice = useIsTouchDevice();
  const viewportWidth = useWindowWidth();
  const maxWidthClassName = viewportWidth > BREAK_POINT ? "max-w-xl" : "max-w-sm";

  const handleSyncComplete = useCallback((target: ClockTime) => {
    synchronizeAt(target);
  }, [synchronizeAt]);

  const { startSyncAnimation, cancelSyncAnimation, isSyncing } = useSyncAnimation({
    onPreview: setPreview,
    onComplete: handleSyncComplete,
  });

  const handlePreview = useCallback((next: ClockPreview | null) => {
    if (next && next.source !== "sync") {
      cancelSyncAnimation();
    }

    setPreview(next);
  }, [cancelSyncAnimation]);

  const handleToggleSynchronization = useCallback(() => {
    if (isSynchronized) {
      disableSynchronization();
      return;
    }

    if (isSyncing) {
      cancelSyncAnimation();
      return;
    }

    startSyncAnimation({ hours: time.hours, minutes: time.minutes }, isAmPm);
  }, [
    isSynchronized,
    isSyncing,
    disableSynchronization,
    cancelSyncAnimation,
    startSyncAnimation,
    time.hours,
    time.minutes,
    isAmPm,
  ]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    writeStoredTheme(theme);
  }, [theme]);

  return (
    <ThemeProvider theme={theme}>
      <AppContainer>
        <AppHeader />

        <main className={`flex ${maxWidthClassName} flex-col items-center gap-1`}>
          <ControlPanel
            isSynchronized={isSynchronized}
            onToggleSynchronized={handleToggleSynchronization}
            currentStyle={clockStyle}
            onStyleChange={setClockStyle}
            isAmPm={isAmPm}
            onChangeAmPm={setIsAmPm}
            onChangeTheme={setTheme}
          />

          <AnalogClock
            hours={time.hours}
            minutes={time.minutes}
            currentStyle={clockStyle}
            onChangeTime={updateTime}
            preview={preview}
            onPreview={handlePreview}
          />

          {isTouchDevice ? (
            <MobileTimePicker
              hours={time.hours}
              minutes={time.minutes}
              isWorking={isSynchronized}
              isAmPm={isAmPm}
              onChangeTime={updateTime}
              preview={preview}
              onPreview={handlePreview}
            />
          ) : (
            <TimeInput
              hours={time.hours}
              minutes={time.minutes}
              isWorking={isSynchronized}
              isAmPm={isAmPm}
              onChangeTime={updateTime}
            />
          )}
        </main>
        <AppFooter />
      </AppContainer>
    </ThemeProvider>
  );
}
