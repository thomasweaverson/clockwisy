import { useEffect, useState } from "react";
import { type ClockStyle } from "./constants/clock-variants";

import { useClockSync } from "./hooks/use-clock-sync";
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

const THEME_STORAGE_KEY = "clockwisy-theme";

const getInitialTheme = (): Theme => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // localStorage can be unavailable (private mode / disabled storage)
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export default function App() {
  const { time, isSynchronized, updateTime, toggleSynchronization } = useClockSync();
  const [clockStyle, setClockStyle] = useState<ClockStyle>("roman");
  const [isAmPm, setIsAmPm] = useState(false);

  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [preview, setPreview] = useState<ClockPreview | null>(null);
  const isTouchDevice = useIsTouchDevice();
  const viewportWidth = useWindowWidth();
  const maxWidthClassName = viewportWidth > BREAK_POINT ? "max-w-xl" : "max-w-sm";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors; the theme still works for the current session.
    }
  }, [theme]);

  return (
    <ThemeProvider theme={theme}>
      <AppContainer>
        <AppHeader />

        <main className={`flex ${maxWidthClassName} flex-col items-center gap-1`}>
          <ControlPanel
            isSynchronized={isSynchronized}
            onToggleSynchronized={toggleSynchronization}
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
            onPreview={setPreview}
          />

          {isTouchDevice ? (
            <MobileTimePicker
              hours={time.hours}
              minutes={time.minutes}
              isWorking={isSynchronized}
              isAmPm={isAmPm}
              onChangeTime={updateTime}
              preview={preview}
              onPreview={setPreview}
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
