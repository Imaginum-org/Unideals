/**
 * Night Mart uses the main site's components and shapes (navbar bar, Sell
 * button, category tiles, product cards) on a night-navy palette:
 *   #070A16 page · #12162A surfaces (dark mode's #1A1D20) ·
 *   #1A1F38 inputs/chips (neutral-800) · #232A45 borders (neutral-800).
 * Buttons are the brand blue #3838EC, exactly like the navbar Sell button.
 */

// Navbar Sell button geometry (components/layout/Header.jsx), as on the home hero.
export const SELL_SHAPE =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:pointer-events-none disabled:opacity-60 md:px-4 md:text-base lg:px-5";

export const BTN_PRIMARY = `${SELL_SHAPE} bg-[#3838EC] text-[#FCFCFC] hover:bg-[#2f2fd9] shadow-[0_10px_24px_-12px_rgba(56,56,236,0.9)]`;
export const BTN_SECONDARY = `${SELL_SHAPE} bg-[#1A1F38] text-[#FCFCFC] ring-1 ring-inset ring-[#2A3256] hover:bg-[#20264A]`;
// On the hero (brand surface): white + glass, like "Start selling" / "Browse deals".
export const BTN_ON_BRAND = `${SELL_SHAPE} bg-white text-[#3838EC]`;
export const BTN_ON_BRAND_GLASS = `${SELL_SHAPE} bg-white/15 text-[#FCFCFC] ring-1 ring-inset ring-white/30 hover:bg-white/20`;

export const NIGHT_PANEL = "rounded-2xl border border-[#232A45] bg-[#12162A]";
export const ICON_BTN =
  "relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-neutral-200 transition-colors duration-200 hover:bg-[#1A1F38]";
export const DIVIDER = "h-6 w-px shrink-0 bg-[#232A45]";

// Section heading, same as "Shop by Category".
export const H2 = "font-figtree text-lg font-semibold tracking-tight text-white md:text-2xl";
export const H2_SUB = "mt-0.5 truncate font-figtree text-[13px] text-zinc-400 md:text-sm";

export const chipCls = (active) =>
  `h-9 shrink-0 rounded-full px-4 font-figtree text-sm font-medium transition-colors duration-200 ${
    active ? "bg-[#3838EC] text-white shadow-[0_8px_20px_-10px_rgba(56,56,236,0.9)]" : "bg-[#1A1F38] text-neutral-300 ring-1 ring-inset ring-[#2A3256] hover:bg-[#20264A] hover:text-white"
  }`;

// Page gutters, same as the home page (px-5 / 4.5vw, page max width).
export const PAGE = "mx-auto w-full max-w-[var(--page-max)]";

/** Form fields on the night palette (16px on phones so iOS doesn't zoom). */
export const FIELD =
  "h-11 w-full rounded-xl border border-[#2A3256] bg-[#0E1226] px-3.5 font-figtree text-[16px] text-white outline-none transition-colors placeholder:text-zinc-500 hover:border-[#343D6B] focus:border-[#3838EC] focus:ring-4 focus:ring-[#3838EC]/20 sm:text-[15px]";
export const LABEL = "mb-2 block font-figtree text-[13.5px] font-semibold text-zinc-200";
export const GUTTER = "w-full px-5 sm:px-[4.5vw]";
