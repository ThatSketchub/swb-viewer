import { useEffect, useLayoutEffect, useState } from "react";

export type Theme = "light" | "dark";

const KEY = "theme";

/**
 * The colors of the page. A press on the button in this visit comes first, then the address, then
 * what the visitor chose in an earlier visit, then what their device prefers.
 */
export function useTheme(fromAddress: Theme | null): [Theme, (theme: Theme) => void] {
  const [pressed, setPressed] = useState<Theme | null>(null);
  const [saved] = useState(readSavedTheme);
  const [isSystemDark, setIsSystemDark] = useState(() => systemDark().matches);
  useEffect(() => {
    const query = systemDark();
    const update = () => setIsSystemDark(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const theme = pressed ?? fromAddress ?? saved ?? (isSystemDark ? "dark" : "light");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    const color = getComputedStyle(document.documentElement).backgroundColor;
    // There is one for light and one for dark devices. The page now decides instead of the device.
    for (const meta of document.querySelectorAll("meta[name=theme-color]")) {
      meta.setAttribute("content", color);
    }
  }, [theme]);

  const press = (next: Theme) => {
    setPressed(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Some browsers do not let a page save anything. The choice then lasts until the page closes.
    }
  };
  return [theme, press];
}

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)");

function readSavedTheme(): Theme | null {
  try {
    const theme = localStorage.getItem(KEY);
    return theme === "light" || theme === "dark" ? theme : null;
  } catch {
    return null;
  }
}
