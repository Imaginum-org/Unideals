import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { cn } from "../../../utils/cn.js";
import { useNight } from "../context/NightContext.js";
import { NIGHT_NAME } from "../copy/nightMart.copy.js";

/**
 * Night Deals' own light/dark switch (dark by default). Shows what you'd
 * switch to; the new theme grows out of the button (circular reveal).
 */
export default function NightThemeSwitch({ className }) {
  const { nightTheme, toggleNightTheme } = useNight();
  const light = nightTheme === "light";
  return (
    <button
      type="button"
      onClick={toggleNightTheme}
      aria-label={light ? `Switch ${NIGHT_NAME} to dark mode` : `Switch ${NIGHT_NAME} to light mode`}
      title={light ? "Dark mode" : "Light mode"}
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden text-nd-ink2 transition-colors duration-200 hover:bg-nd-raised hover:text-nd-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]",
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={nightTheme}
          initial={{ rotate: -90, scale: 0.5, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={{ rotate: 90, scale: 0.5, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid place-items-center"
        >
          {light ? <Moon className="size-[19px]" aria-hidden="true" /> : <Sun className="size-[20px]" aria-hidden="true" />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
