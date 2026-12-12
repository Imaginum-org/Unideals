/**
 * Night Deals uses the main site's components and shapes (navbar bar, Sell
 * button, category tiles, product cards) on its own palette, the nd-*
 * tokens (tailwind.config.js + index.css): night-navy in dark mode (the
 * default), soft white in light mode.
 *   nd-page · nd-surface (panels, cards) · nd-raised (inputs, chips) ·
 *   nd-line (borders) · nd-ink / nd-muted / nd-faint (text).
 * Buttons are the brand blue #3838EC, exactly like the navbar Sell button.
 */

// Navbar Sell button geometry (components/layout/Header.jsx), as on the home hero.
export const SELL_SHAPE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)] disabled:pointer-events-none disabled:opacity-60 md:px-4 md:text-base lg:px-5";

export const BTN_PRIMARY = `${SELL_SHAPE} bg-[#3838EC] text-[#FCFCFC] hover:bg-[#2f2fd9] shadow-[0_10px_24px_-12px_rgba(56,56,236,0.9)]`;
export const BTN_SECONDARY = `${SELL_SHAPE} bg-nd-raised text-nd-ink ring-1 ring-inset ring-nd-line2 hover:bg-nd-raised2`;
// On the hero (brand surface): white + glass, like "Start selling" / "Browse deals".
export const BTN_ON_BRAND = `${SELL_SHAPE} bg-white text-[#3838EC]`;
export const BTN_ON_BRAND_GLASS = `${SELL_SHAPE} bg-white/15 text-[#FCFCFC] ring-1 ring-inset ring-white/30 hover:bg-white/20`;

export const NIGHT_PANEL = "rounded-2xl border border-nd-line bg-nd-surface";
export const ICON_BTN =
  "relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-nd-ink2 transition-colors duration-200 hover:bg-nd-raised";
export const DIVIDER = "h-6 w-px shrink-0 bg-[#dbdde0] dark:bg-nd-line";

// Section heading, same as "Shop by Category".
export const H2 = "font-figtree text-lg font-semibold tracking-tight text-nd-ink md:text-2xl";
export const H2_SUB = "mt-0.5 truncate font-figtree text-[13px] text-nd-muted md:text-sm";

// Choice buttons: the square, blue-outlined options of the Sell form
// (ListingKit ChoiceChips), not round pills. Used for filters and quick picks.
const CHOICE_ON = "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-[0_6px_16px_-12px_var(--accent-ring)]";
const CHOICE_OFF = "border-nd-line2 bg-nd-field text-nd-ink3 hover:border-[var(--accent-ring)] hover:text-nd-ink";
const CHOICE_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ring)]";

export const chipCls = (active) =>
  `inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 font-figtree text-[13.5px] font-semibold transition-colors duration-200 ${CHOICE_FOCUS} ${
    active ? CHOICE_ON : CHOICE_OFF
  }`;

// The same choice as a grid cell (form options like "Meet at").
export const optionCls = (active) =>
  `flex min-h-11 items-center justify-center rounded-lg border px-3 py-2 text-center font-figtree text-[13.5px] font-semibold leading-tight transition-colors duration-200 ${CHOICE_FOCUS} ${
    active ? CHOICE_ON : CHOICE_OFF
  }`;

// Bigger choice cards (post type, cash direction, category).
export const choiceCardCls = (active) =>
  `rounded-xl border transition-colors duration-200 ${CHOICE_FOCUS} ${
    active ? "border-[var(--accent)] bg-nd-selected" : "border-nd-line2 bg-nd-field hover:border-nd-line3"
  }`;

// Page gutters, same as the home page (px-5 / 4.5vw, page max width).
export const PAGE = "mx-auto w-full max-w-[var(--page-max)]";

/** Form fields on the night palette (16px on phones so iOS doesn't zoom). */
export const FIELD =
  "h-11 w-full rounded-xl border border-nd-line2 bg-nd-field px-3.5 font-figtree text-[16px] text-nd-ink outline-none transition-colors placeholder:text-nd-faint hover:border-nd-line3 focus:border-[#3838EC] focus:ring-4 focus:ring-[#3838EC]/20 sm:text-[15px]";
export const LABEL = "mb-2 block font-figtree text-[13.5px] font-semibold text-nd-ink2";
export const GUTTER = "w-full px-5 sm:px-[4.5vw]";
