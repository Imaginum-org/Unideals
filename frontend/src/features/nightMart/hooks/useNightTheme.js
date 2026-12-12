import { useCallback, useState } from "react";
import { flushSync } from "react-dom";

const KEY = "unideals:night-theme";
const readTheme = () => {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Centre of the clicked control (keyboard clicks too), else the screen's. */
const originOf = (event) => {
  const rect = event?.currentTarget?.getBoundingClientRect?.();
  if (rect) return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
};

/**
 * Night Deals' own theme: dark by default, light if the student switches
 * (remembered on this device). The switch uses the site's circular theme
 * reveal (index.css ::view-transition), growing from the button.
 */
export const useNightTheme = () => {
  const [theme, setTheme] = useState(readTheme);
  const toggle = useCallback(
    (event) => {
      const next = theme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(KEY, next);
      } catch {
        /* private mode: this visit only */
      }
      const { x, y } = originOf(event);
      const root = document.documentElement;
      root.style.setProperty("--theme-tx", `${x}px`);
      root.style.setProperty("--theme-ty", `${y}px`);
      const swap = () => flushSync(() => setTheme(next));
      if (document.startViewTransition && !reducedMotion()) document.startViewTransition(swap);
      else swap();
    },
    [theme],
  );
  return [theme, toggle];
};
