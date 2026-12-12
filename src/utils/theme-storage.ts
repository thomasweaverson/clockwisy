import type { Theme } from "../theme/types";

const THEME_STORAGE_KEY = "clockwisy-theme";

export const readStoredTheme = (): Theme | null => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    // localStorage may be unavailable (private mode / disabled storage); fall back to the system theme.
    return null;
  }
};

export const writeStoredTheme = (theme: Theme): void => {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Persisting failed; the theme still works for the current session.
  }
};
