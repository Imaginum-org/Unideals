import { memo, useId } from "react";

// 4-point sparkle centred on (x, y).
const sparkle = (x, y, s) =>
  `M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z`;

const SPARKLES = [
  [128, 52, 9, "0s"],
  [372, 58, 7, "1.1s"],
  [404, 168, 6, "2.2s"],
  [86, 130, 5, "0.6s"],
  [182, 18, 5, "1.7s"],
  [356, 248, 5, "2.6s"],
];
const DOTS = [
  [40, 40], [222, 30], [330, 22], [420, 110], [30, 178], [150, 160], [400, 290], [12, 96],
];

// Hostel block windows: [x, y, lit, flickers]
const WINDOWS = (() => {
  const lit = new Set(["0-0", "2-0", "4-0", "1-1", "3-1", "5-1", "0-2", "2-2", "5-2", "4-3", "1-3"]);
  const flick = new Set(["2-0", "3-1", "0-2", "4-3"]);
  const out = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const k = `${c}-${r}`;
      out.push([70 + c * 22, 204 + r * 22, lit.has(k), flick.has(k)]);
    }
  }
  return out;
})();

const CHIPS = [
  { emoji: "🍜", title: "Maggi masala", meta: "₹20 · 3 left", cls: "left-[2%] top-[8%]", delay: "0s" },
  { emoji: "🔌", title: "Kettle", meta: "Lend · 30 min", cls: "right-[0%] top-[44%]", delay: "1.4s" },
  { emoji: "💸", title: "₹500 cash", meta: "⇄ UPI", cls: "left-[4%] bottom-[4%]", delay: "2.6s" },
];

/**
 * Night Mart hero scene (lg+), the night twin of the home HeroArt: a
 * glowing crescent that rocks, a shopping bag swinging from its tip,
 * twinkling stars, a shooting star, a hostel block whose lights flicker,
 * and floating post cards. Pure SVG + CSS (styles/index.css, nm-*);
 * everything stops under prefers-reduced-motion.
 */
function NightHeroArt() {
  const raw = useId();
  const id = `nh-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <div aria-hidden="true" className="relative hidden h-[330px] w-full lg:block">
      <svg viewBox="0 0 440 340" className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0" stopColor="#FFE7A3" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#FFD66B" stopOpacity="0.16" />
            <stop offset="1" stopColor="#FFD66B" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-moon`} x1="190" y1="50" x2="300" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FFF8DA" />
            <stop offset="0.55" stopColor="#FFDB7A" />
            <stop offset="1" stopColor="#F5A524" />
          </linearGradient>
          <linearGradient id={`${id}-tail`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${id}-bag`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0.5" stopColor="#FFFFFF" />
            <stop offset="0.5" stopColor="#E6EAFF" />
          </linearGradient>
          <radialGradient id={`${id}-ground`} cx="0.5" cy="0.3" r="0.5">
            <stop offset="0" stopColor="#0B1033" />
            <stop offset="0.72" stopColor="#0B1033" stopOpacity="0.85" />
            <stop offset="1" stopColor="#0B1033" stopOpacity="0" />
          </radialGradient>
          <mask id={`${id}-cres`}>
            <rect width="440" height="340" fill="white" />
            <circle cx="282" cy="92" r="62" fill="black" />
          </mask>
        </defs>

        {/* moon glow */}
        <circle className="nm-svg-part nm-glow" cx="250" cy="120" r="128" fill={`url(#${id}-glow)`} />

        {/* stars */}
        {DOTS.map(([x, y], i) => (
          <circle key={`d${i}`} cx={x} cy={y} r={i % 3 === 0 ? 1.6 : 1.1} fill="#FFFFFF" opacity={0.45 + (i % 4) * 0.12} />
        ))}
        {SPARKLES.map(([x, y, s, delay], i) => (
          <path key={`s${i}`} className="nm-svg-part nm-sparkle" style={{ animationDelay: delay }} d={sparkle(x, y, s)} fill={i % 2 ? "#C9D0FF" : "#FFE9A6"} />
        ))}

        {/* shooting star */}
        <g transform="translate(430 26)">
          <g className="nm-shoot">
            <line x1="0" y1="0" x2="72" y2="-33" stroke={`url(#${id}-tail)`} strokeWidth="2" strokeLinecap="round" />
            <circle cx="0" cy="0" r="2" fill="#FFFFFF" />
          </g>
        </g>

        {/* moon + hanging bag, rocking together */}
        <g className="nm-svg-part nm-rock">
          <circle cx="250" cy="120" r="74" fill={`url(#${id}-moon)`} mask={`url(#${id}-cres)`} />
          <circle cx="214" cy="150" r="9" fill="#EBA531" opacity="0.28" mask={`url(#${id}-cres)`} />
          <circle cx="240" cy="176" r="6" fill="#EBA531" opacity="0.25" mask={`url(#${id}-cres)`} />
          <circle cx="198" cy="112" r="5" fill="#EBA531" opacity="0.22" mask={`url(#${id}-cres)`} />

          <g className="nm-svg-part nm-swing">
            <line x1="318" y1="138" x2="318" y2="186" stroke="#FFE6A0" strokeWidth="1.6" strokeOpacity="0.85" />
            <path d="M307 199v-5a11 11 0 0 1 22 0v5" fill="none" stroke="#3838EC" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M296 198h44l-3.6 40a4 4 0 0 1-4 3.6h-28.8a4 4 0 0 1-4-3.6Z" fill={`url(#${id}-bag)`} />
            <path d="M296 198h44l-.6 7h-42.8Z" fill="#C9D0FF" />
            <circle cx="318" cy="222" r="8" fill="#3838EC" />
            <circle cx="321.5" cy="219" r="6.6" fill="#FFFFFF" />
          </g>
        </g>

        {/* hostel block, lights on */}
        <ellipse cx="190" cy="306" rx="250" ry="40" fill={`url(#${id}-ground)`} />
        <rect x="56" y="186" width="150" height="114" rx="3" fill="#161C45" />
        <rect x="50" y="180" width="162" height="10" rx="2" fill="#1E2558" />
        <rect x="206" y="234" width="58" height="66" rx="2" fill="#121839" />
        <rect x="118" y="270" width="26" height="30" rx="2" fill="#FCD34D" opacity="0.85" />
        {WINDOWS.map(([x, y, lit, flick], i) => (
          <rect
            key={`w${i}`}
            x={x}
            y={y}
            width="14"
            height="14"
            rx="2"
            fill={lit ? "#FCD34D" : "#232B5E"}
            opacity={lit ? 0.92 : 1}
            className={flick ? "nm-flicker" : undefined}
            style={flick ? { animationDelay: `${(i % 5) * 1.3}s` } : undefined}
          />
        ))}
        {[0, 1].map((r) =>
          [0, 1].map((c) => (
            <rect key={`b${r}${c}`} x={216 + c * 22} y={246 + r * 22} width="14" height="14" rx="2" fill={(r + c) % 2 ? "#FCD34D" : "#232B5E"} opacity="0.9" />
          )),
        )}
        <circle cx="38" cy="298" r="13" fill="#0F1640" />
        <circle cx="288" cy="300" r="11" fill="#0F1640" />
        <circle cx="334" cy="302" r="8" fill="#0F1640" />
      </svg>

      {CHIPS.map((c) => (
        <div
          key={c.title}
          className={`nm-bob absolute flex items-center gap-2.5 rounded-xl bg-white/95 py-2 pl-2 pr-3.5 shadow-[0_14px_30px_-12px_rgba(0,0,0,0.6)] ring-1 ring-black/5 ${c.cls}`}
          style={{ animationDelay: c.delay }}
        >
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#EEF0FF] text-[17px]">{c.emoji}</span>
          <span className="flex flex-col leading-tight">
            <span className="font-figtree text-[13px] font-semibold text-slate-900">{c.title}</span>
            <span className="font-figtree text-[11.5px] font-medium text-[#3838EC]">{c.meta}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export default memo(NightHeroArt);
