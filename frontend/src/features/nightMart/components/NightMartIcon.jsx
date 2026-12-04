import { useId } from "react";

const BAG = "M12.6 10.4h6.8l-.7 5.6a1.2 1.2 0 0 1-1.2 1h-3a1.2 1.2 0 0 1-1.2-1l-.7-5.6Z";

/**
 * Night Mart mark: a crescent moon cradling a shopping bag, with a sparkle.
 * Different on purpose from the theme toggle's plain moon.
 *
 * - default: one colour (`currentColor`), for menus and small labels.
 * - `duo`: a flat gold moon with the bag in `currentColor`, calm enough for
 *   the main navbar on light or dark (no gradient, no animation).
 * - `color`: gold gradient moon, white bag with a blue handle, and a
 *   twinkling star, for dark surfaces (the night header and pages). The
 *   moon tilts when a `.group` parent is hovered (styles/index.css, .nm-glyph).
 */
export default function NightMartIcon({ className, title, color = false, duo = false }) {
  const raw = useId();
  const id = `nm-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const a11y = title ? { role: "img" } : { "aria-hidden": "true" };

  if (duo) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} {...a11y}>
        {title ? <title>{title}</title> : null}
        <defs>
          <mask id={id}>
            <rect width="24" height="24" fill="white" />
            <circle cx="15.4" cy="8.4" r="7.2" fill="black" />
            <path d={BAG} fill="black" stroke="black" strokeWidth="1.8" strokeLinejoin="round" />
          </mask>
        </defs>
        <circle cx="10.4" cy="12.8" r="8.6" fill="#F2B232" mask={`url(#${id})`} />
        <path d={BAG} fill="currentColor" />
        <path d="M14.4 10.4V9.6a1.6 1.6 0 0 1 3.2 0v.8" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    );
  }

  if (!color) {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} {...a11y}>
        {title ? <title>{title}</title> : null}
        <defs>
          <mask id={id}>
            <rect width="24" height="24" fill="white" />
            <circle cx="15.4" cy="8.4" r="7.2" fill="black" />
            <path d={BAG} fill="black" stroke="black" strokeWidth="1.8" strokeLinejoin="round" />
          </mask>
        </defs>
        <circle cx="10.4" cy="12.8" r="8.6" fill="currentColor" mask={`url(#${id})`} />
        <path d={BAG} fill="currentColor" />
        <path d="M14.4 10.4V9.6a1.6 1.6 0 0 1 3.2 0v.8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
        <path d="M20.6 1.8l.45 1.15 1.15.45-1.15.45-.45 1.15-.45-1.15-1.15-.45 1.15-.45.45-1.15Z" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" className={`nm-glyph ${className || ""}`} {...a11y}>
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`${id}-moon`} x1="3" y1="5" x2="17" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFF4C7" />
          <stop offset="0.55" stopColor="#FFD66B" />
          <stop offset="1" stopColor="#F6A723" />
        </linearGradient>
        <mask id={id}>
          <rect width="24" height="24" fill="white" />
          <circle cx="15.4" cy="8.4" r="7.2" fill="black" />
          <path d={BAG} fill="black" stroke="black" strokeWidth="1.6" strokeLinejoin="round" />
        </mask>
      </defs>
      <g className="nm-glyph-moon">
        <circle cx="10.4" cy="12.8" r="8.6" fill={`url(#${id}-moon)`} mask={`url(#${id})`} />
        {/* craters */}
        <circle cx="6.2" cy="15.6" r="1.1" fill="#E89B1C" opacity="0.35" />
        <circle cx="9.6" cy="19" r="0.8" fill="#E89B1C" opacity="0.3" />
      </g>
      {/* shopping bag in the moon's hollow */}
      <path d={BAG} fill="#FFFFFF" />
      <path d="M12.6 10.4h6.8l-.12 1H12.72l-.12-1Z" fill="#C9D0FF" />
      <path d="M14.4 10.4V9.6a1.6 1.6 0 0 1 3.2 0v.8" stroke="#3838EC" strokeWidth="1.1" strokeLinecap="round" />
      <path
        className="nm-glyph-star"
        d="M20.6 1.6l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5.5-1.3Z"
        fill="#FFE9A6"
      />
      <circle cx="22" cy="9.2" r="0.7" fill="#FFE9A6" opacity="0.8" />
    </svg>
  );
}
