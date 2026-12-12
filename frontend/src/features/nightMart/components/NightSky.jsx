import { memo } from "react";

// Fixed star positions (seeded, so they never jump between renders or
// pages). Percentages of the viewport; size in px; a few twinkle.
const STARS = (() => {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  return Array.from({ length: 46 }, (_, i) => ({
    left: `${(rand() * 100).toFixed(2)}%`,
    top: `${(rand() * 62).toFixed(2)}%`,
    size: rand() > 0.85 ? 2 : 1,
    twinkle: i % 5 === 0,
    delay: `${(rand() * 4).toFixed(2)}s`,
    opacity: (0.35 + rand() * 0.5).toFixed(2),
  }));
})();

/**
 * Night backdrop. Dark: deep navy, a soft moon glow and a sparse star
 * field. Light: a pale lavender dusk with the same glow, no stars.
 */
function NightSky() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#E9ECFF_0%,#F1F2FC_38%,#F3F4FB_75%)] dark:bg-[linear-gradient(180deg,#0b1130_0%,#080c22_38%,#060914_75%)]" />
      <div className="absolute -right-24 -top-28 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(253,230,138,0.35)_0%,rgba(129,140,248,0.12)_38%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(253,230,138,0.16)_0%,rgba(129,140,248,0.10)_38%,transparent_70%)]" />
      <div className="absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.08)_0%,transparent_65%)] dark:bg-[radial-gradient(circle,rgba(99,102,241,0.10)_0%,transparent_65%)]" />
      <div className="hidden dark:block">
        {STARS.map((s, i) => (
          <span
            key={i}
            className={s.twinkle ? "night-twinkle absolute rounded-full bg-white" : "absolute rounded-full bg-white"}
            style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity, animationDelay: s.delay }}
          />
        ))}
      </div>
    </div>
  );
}

export default memo(NightSky);
