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

/** Page colour of the main site in the student's own theme (for the sweep home). */
export const dayPageColor = () => {
  let saved = "light";
  try {
    saved = localStorage.getItem("theme") || "light";
  } catch {
    /* default */
  }
  const dark = saved === "dark" || (saved === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  return dark ? "#131313" : "#F7F8FA";
};

/**
 * Colour sweep between screens: a circle of `color` grows from the clicked
 * control until it covers the page, `go()` swaps the page underneath, and
 * the cover fades away. Night Deals → Unideals sweeps in the day colour;
 * "Post" grows its blue box into the post form. Lives on <body>, so it
 * survives the route change. Instant with reduced motion.
 */
export const sweepTo = (event, color, go, { duration = 480 } = {}) => {
  if (reducedMotion() || typeof document === "undefined" || !document.body.animate) {
    go();
    return;
  }
  const { x, y } = originOf(event);
  const cover = document.createElement("div");
  cover.setAttribute("aria-hidden", "true");
  Object.assign(cover.style, {
    position: "fixed",
    inset: "0",
    zIndex: "2147483000",
    background: color,
    pointerEvents: "none",
    clipPath: `circle(0px at ${x}px ${y}px)`,
  });
  document.body.appendChild(cover);
  const grow = cover.animate(
    [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(150vmax at ${x}px ${y}px)` }],
    { duration, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
  );
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    go();
    // Give the next screen a moment to paint, then lift the cover.
    setTimeout(() => {
      const fade = cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, easing: "ease-out", fill: "forwards" });
      fade.onfinish = () => cover.remove();
      setTimeout(() => cover.remove(), 900);
    }, 140);
  };
  grow.onfinish = finish;
  setTimeout(finish, duration + 250); // never strand the cover
};
