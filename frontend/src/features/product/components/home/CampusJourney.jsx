import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { MBlock, PBlock, SJT, TT } from "../../../../components/campus/VitCampusArt.jsx";
import { ART_HEIGHT, easeInOutCubic } from "../../../../components/campus/campusTimeline.js";
import "./CampusJourney.css";

/*
 * "From one hostel room to another": the home page's closing section.
 *
 * One continuous story of what Unideals does, told on VIT Vellore's own
 * landmarks: an item is listed from M Block (men's hostel), the buyer chats
 * between classes at SJT, they meet at TT and pay at pickup, and it ends up
 * in P Block.
 *
 * Micro details
 * - One light hue per building from the site palette (amber, indigo, sky,
 *   emerald) as a soft outline + near-white fill; a few lit windows, rooftop tanks, a flag on SJT, a beacon on TT,
 *   shrubs, two-tone trees, slow clouds and a pair of birds.
 * - The route is a soft campus path; the walked part is a gradient line.
 * - Stops are small two-ring stations; a 4-step tracker sits under them
 *   (Listed → Chat → Meet & pay → Delivered): done steps tick, the current
 *   one becomes a pill.
 * - Courier: custom SVG cyclist with a parcel. Wheels spin, rider
 *   bobs, speed lines trail it, it tilts with the path and hops each stop.
 *
 * Micro interactions
 * - The building the courier waits at lights up floor by floor.
 * - Hovering a building lifts it and switches its lights on; its label
 *   highlights. Hovering a tree rustles it; stations grow a touch.
 *
 * Production notes
 * - Wide layout from md, a two-row "snake" layout on phones.
 * - The rAF loop runs only while the section is on screen and resumes where
 *   it left off; background tabs pause it automatically.
 * - Reduced motion: no loop or ambient motion, courier parked at TT.
 * - Art: components/campus/VitCampusArt.jsx. Styles: ./CampusJourney.css
 *   plus the shared `.cj-*` draw-in rules in styles/index.css.
 */

const BUILDINGS = ["mblock", "sjt", "tt", "pblock"];
const NAMES = ["M Block", "SJT", "TT", "P Block"];
const SUBS = ["Hostel", "Classes", "Meet-up", "Hostel"];
const ART = { mblock: MBlock, sjt: SJT, tt: TT, pblock: PBlock };
// Each building gets one light hue from the site palette (outline + an
// almost-white fill): amber (gold Pro badge), indigo (brand), sky (category
// icons), emerald (Pro+ badge / success). Tokens live in CampusJourney.css.
const HUE = { mblock: "amber", sjt: "indigo", tt: "sky", pblock: "emerald" };

// Tracker steps under the stations (12×12 stroke icons).
const STEPS = [
  { label: "Listed", d: "M2 6.6V2.6c0-.3.3-.6.6-.6h4L10.6 6 6 10.6Z M4.6 4.4h.01" },
  { label: "Chat", d: "M2 3.6C2 2.7 2.7 2 3.6 2h4.8c.9 0 1.6.7 1.6 1.6v2.8c0 .9-.7 1.6-1.6 1.6H5.2L3 9.8V8c-.6-.2-1-.8-1-1.4Z M4.6 5h.01M6 5h.01M7.4 5h.01" },
  { label: "Meet & pay", d: "M3.6 2.4h4.8M3.6 4.4h4.8M4.2 2.4c2.6 0 2.6 4 0 4h-.6L7.6 10" },
  { label: "Delivered", d: "M6 1.8 9.8 3.8v4.4L6 10.2 2.2 8.2V3.8Z M2.2 3.8 6 5.8l3.8-2M6 5.8v4.4" },
];
const CHECK = "M2.5 6.2 5 8.5 9.5 3.5";

const LAYOUTS = {
  wide: {
    w: 1200,
    h: 340,
    grounds: [230],
    stopR: 11,
    b: [
      [150, 230, 1],
      [480, 230, 1],
      [800, 230, 1],
      [1060, 230, 1],
    ],
    stops: [
      [150, 278],
      [480, 278],
      [800, 278],
      [1060, 278],
    ],
    segs: [
      "M150 278 C 260 318, 370 318, 480 278",
      "M480 278 C 590 238, 690 238, 800 278",
      "M800 278 C 890 318, 970 318, 1060 278",
    ],
    trees: [[300, 230, 1], [660, 230, 0.9], [930, 230, 0.8], [26, 230, 0.8], [1176, 230, 0.9]],
    // [y, scale, seconds, delay]
    clouds: [[46, 1, 110, -18], [84, 0.72, 140, -80], [30, 0.56, 170, -130]],
    birds: [[64, 0.9, 48, -20]],
  },
  // Phones: the same street folded into two rows: M Block → SJT on top,
  // down to TT, back left to P Block.
  compact: {
    w: 600,
    h: 630,
    grounds: [230, 540],
    stopR: 15,
    b: [
      [150, 230, 0.6],
      [420, 230, 0.55],
      [430, 540, 0.62],
      [150, 540, 0.6],
    ],
    stops: [
      [150, 262],
      [420, 262],
      [430, 572],
      [150, 572],
    ],
    segs: [
      "M150 262 C 240 290, 330 290, 420 262",
      "M420 262 C 575 300, 575 538, 430 572",
      "M430 572 C 340 602, 240 602, 150 572",
    ],
    trees: [[36, 230, 0.6], [262, 230, 0.5], [568, 230, 0.5], [36, 540, 0.6], [282, 540, 0.55], [548, 540, 0.5]],
    clouds: [[34, 0.8, 90, -12], [70, 0.55, 120, -60]],
    birds: [[52, 0.8, 40, -8]],
  },
};

/* ── Timeline ────────────────────────────────────────────────────────────
   hold(0) · move→1 · hold(1) · move→2 · hold(2) · move→3 · hold(3, longer)
   Step k "owns" its move-in plus its hold, so the tracker fills smoothly. */
const HOLD = 1900;
const MOVE = 1500;
const END_HOLD = 2400;
const FADE = 500;
const DRAW_IN = 900;
const STEP_START = [0, HOLD, HOLD * 2 + MOVE, HOLD * 3 + MOVE * 2];
const STEP_DUR = [HOLD, MOVE + HOLD, MOVE + HOLD, MOVE + END_HOLD];
const CYCLE = STEP_START[3] + STEP_DUR[3];

const phaseAt = (t) => {
  const k = t >= STEP_START[3] ? 3 : t >= STEP_START[2] ? 2 : t >= STEP_START[1] ? 1 : 0;
  const local = t - STEP_START[k];
  if (k > 0 && local < MOVE) return { step: k, moving: true, seg: k - 1, f: easeInOutCubic(local / MOVE) };
  return { step: k, moving: false, seg: k - 1, f: 1 };
};
// Time at which the item has just arrived at stop k.
const arriveAt = (k) => STEP_START[k] + (k > 0 ? MOVE : 0);

const pct = (v, total) => `${(v / total) * 100}%`;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* Courier: line-art cyclist with a lavender parcel. Frame/rider in the
   accent, slate tyres and head, accent helmet. Wheels spin, rider bobs and
   speed lines show via `.is-moving` on the token. */
function Courier() {
  return (
    <svg viewBox="-10 0 72 41" className="cj-courier h-auto w-[46px] md:w-[70px]" aria-hidden="true">
      <g className="cj-speed">
        <path d="M3 19.5h-9M1 25h-11M3 30.5h-7" />
      </g>
      <ellipse cx="26" cy="39.6" rx="17" ry="1.4" className="cj-courier-shadow" />
      {[13, 39].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="31" r="7.5" className="cj-courier-tyre" />
          <g className="cj-spokes">
            <path d={`M${cx} 25V37M${cx - 6} 31H${cx + 6}M${cx - 4.2} 26.8l8.4 8.4M${cx + 4.2} 26.8l-8.4 8.4`} />
          </g>
          <circle cx={cx} cy="31" r="1.3" className="cj-courier-hub" />
        </g>
      ))}
      <path className="cj-courier-frame" d="M13 31 21 21h12l6 10M21 21l4 10H13m12 0 8-10M21 21v-2.2M33 21l1.6-6h3.6" />
      <path className="cj-courier-seat" d="M18.2 18.6h5.4" />
      <circle cx="25" cy="31" r="2" className="cj-courier-crank" />
      <g className="cj-courier-body">
        <path className="cj-courier-rider" d="M21.6 18.6 27 9.6m0 .6 7.4 4.8M21.6 18.6l5.4 5.4-2 7" />
        <circle cx="29" cy="5.9" r="3.2" className="cj-courier-head" />
        <path className="cj-courier-helmet" d="M25.6 5.6a3.5 3.5 0 0 1 6.9-.4l.9.5h-7.8Z" />
      </g>
      <path className="cj-courier-frame" d="M7.5 21.2h11.5" />
      <rect x="6.5" y="11.8" width="12" height="9.4" rx="1.8" className="cj-courier-parcel" />
      <path className="cj-courier-tape" d="M12.5 11.8v9.4" />
      <rect x="14.2" y="13.6" width="3" height="2.4" rx=".5" className="cj-courier-sticker" />
    </svg>
  );
}

// Two-tone tree with an idle sway; rustles on hover.
function VTree({ x, y, s, i }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} className="cj-vtree">
      <g className="cj-sway" style={{ animationDelay: `${-i * 1.3}s` }}>
        <g className="cj-rustle">
          <path className="cj-line cj-trunk" pathLength="1" d="M0 0V-26M0 -15l6 -6" />
          <circle className="cj-window t-leaf2" cx="7" cy="-39" r="15" />
          <circle className="cj-fill t-leaf cj-line cj-leaf-line" pathLength="1" cx="0" cy="-44" r="20" />
          <circle className="cj-window t-leaf-hi" cx="-7" cy="-51" r="6" />
        </g>
      </g>
    </g>
  );
}

const Cloud = ({ y, s, dur, delay, w }) => (
  <g transform={`translate(-90 ${y})`}>
    <g className="cj-drift" style={{ "--drift": `${w + 180}px`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <g transform={`scale(${s})`} className="cj-cloud">
        <ellipse cx="0" cy="0" rx="34" ry="9" />
        <circle cx="-10" cy="-7" r="12" />
        <circle cx="9" cy="-9" r="15" />
        <circle cx="24" cy="-3" r="8" />
      </g>
    </g>
  </g>
);

const Birds = ({ y, s, dur, delay, w }) => (
  <g transform={`translate(-60 ${y})`}>
    <g className="cj-drift" style={{ "--drift": `${w + 120}px`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}>
      <g transform={`scale(${s})`} className="cj-birds">
        <path className="cj-flap" d="M0 0q4 -4 8 0q4 -4 8 0" />
        <path className="cj-flap cj-flap-2" d="M14 -10q3 -3 6 0q3 -3 6 0" />
      </g>
    </g>
  </g>
);

function Scene({ L, compact, stage, reduceMotion, segRefs, walkRefs, tokenRef, flipRef, activeStep }) {
  const [hover, setHover] = useState(-1);
  const padR = L.stopR + 5;
  return (
    <div className={`cj-vit relative w-full${compact ? " is-compact" : ""}`} style={{ aspectRatio: `${L.w} / ${L.h}` }}>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="cjv-walk" gradientUnits="userSpaceOnUse" x1="0" x2={L.w} y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cj-walk-a)" }} />
            <stop offset="1" style={{ stopColor: "var(--accent)" }} />
          </linearGradient>
        </defs>

        {/* Sky: slow clouds and a pair of birds */}
        {!reduceMotion &&
          L.clouds.map(([y, s, dur, delay]) => <Cloud key={`c${y}`} y={y} s={s} dur={dur} delay={delay} w={L.w} />)}
        {!reduceMotion && L.birds.map(([y, s, dur, delay]) => <Birds key={`b${y}`} y={y} s={s} dur={dur} delay={delay} w={L.w} />)}

        {L.grounds.map((g) => (
          <g key={g}>
            <rect className="cj-lawn" x="0" y={g} width={L.w} height="7" />
            <line className="cj-line cj-ground" pathLength="1" x1="0" x2={L.w} y1={g} y2={g} />
          </g>
        ))}
        {L.trees.map(([x, y, s], i) => (
          <VTree key={`${x}-${y}`} x={x} y={y} s={s} i={i} />
        ))}

        {BUILDINGS.map((kind, i) => {
          const Art = ART[kind];
          const [x, y, s] = L.b[i];
          const [sx, sy] = L.stops[i];
          return (
            <g
              key={i}
              className={`cj-building${stage === i ? " is-active" : ""}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(-1)}
            >
              <path className="cj-stub" d={`M${x} ${y + 8} L${sx} ${sy - padR}`} />
              <g className="cj-lift">
                <g className={`cj-hue-${HUE[kind]}`} transform={`translate(${x} ${y}) scale(${s})`}>
                  <Art />
                </g>
              </g>
            </g>
          );
        })}

        {/* Route: soft campus path, dashed centre line, walked gradient */}
        {L.segs.map((d) => (
          <path key={`r${d}`} d={d} className="cj-road" />
        ))}
        {L.segs.map((d, i) => (
          <g key={d}>
            <path ref={(el) => (segRefs.current[i] = el)} d={d} className="cj-rail" />
            <path ref={(el) => (walkRefs.current[i] = el)} d={d} className="cj-walked" />
          </g>
        ))}

        {/* Stations */}
        {L.stops.map(([x, y], i) => {
          const reached = i <= activeStep && (stage >= i || i < activeStep || reduceMotion);
          const done = i < activeStep || (i === STEPS.length - 1 && stage === i);
          return (
            <g key={i} className={`cj-station${reached ? " is-on" : ""}${stage === i ? " is-here" : ""}`}>
              <circle cx={x} cy={y} r={padR} className="cj-station-pad" />
              {stage === i && !reduceMotion && <circle cx={x} cy={y} r={L.stopR} className="cj-pulse" />}
              <circle cx={x} cy={y} r={L.stopR} className={`cj-stop${reached ? " is-on" : ""}`} />
              {done ? (
                <path
                  className="cj-stop-check"
                  d={CHECK}
                  transform={`translate(${x - L.stopR * 0.55} ${y - L.stopR * 0.55}) scale(${(L.stopR * 1.1) / 12})`}
                />
              ) : (
                <text
                  x={x}
                  y={y}
                  dy="0.35em"
                  textAnchor="middle"
                  className={`cj-stop-num${reached ? " is-on" : ""}`}
                  style={{ fontSize: L.stopR * 1.05 }}
                >
                  {i + 1}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {BUILDINGS.map((kind, i) => {
        const [x, y, s] = L.b[i];
        return (
          <span
            key={NAMES[i]}
            aria-hidden="true"
            className={`cj-name absolute -translate-x-1/2 whitespace-nowrap text-[11.5px] font-medium sm:text-[13px] ${stage === i ? "is-active" : ""}${hover === i ? " is-hover" : ""}`}
            style={{ left: pct(x, L.w), top: `calc(${pct(y - ART_HEIGHT[kind] * s, L.h)} - 26px)` }}
          >
            {NAMES[i]}
            <span className="cj-name-sub hidden sm:inline"> · {SUBS[i]}</span>
          </span>
        );
      })}

      {/* 4-step tracker under the stations */}
      {STEPS.map((st, i) => {
        const [x, y] = L.stops[i];
        const done = i < activeStep;
        const here = stage === i;
        const next = i === activeStep && !here && !reduceMotion;
        const cls = here ? (i === STEPS.length - 1 ? " is-here is-final" : " is-here") : done ? " is-done" : next ? " is-next" : "";
        return (
          <span
            key={st.label}
            aria-hidden="true"
            className={`cj-cap${cls}`}
            style={{ left: pct(x, L.w), top: pct(y + padR, L.h) }}
          >
            <span className="cj-cap-ico">
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path d={done ? CHECK : st.d} />
              </svg>
            </span>
            {st.label}
          </span>
        );
      })}

      {/* Travelling courier (position, tilt and hop are painted by the rAF loop) */}
      <div ref={tokenRef} className="cj-token-wrap absolute z-10 transition-opacity duration-300" style={{ left: 0, top: 0 }} aria-hidden="true">
        <span ref={flipRef} className="block">
          <Courier />
        </span>
      </div>
    </div>
  );
}

const WIDE_QUERY = "(min-width: 768px)";
const useIsWide = () => {
  const get = () => typeof window !== "undefined" && Boolean(window.matchMedia?.(WIDE_QUERY).matches);
  const [wide, setWide] = useState(get);
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE_QUERY);
    if (!mq) return undefined;
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
};

const REST_STEP = 2; // reduced motion: start parked at TT

export default function CampusJourney({ reduceMotion }) {
  const rootRef = useRef(null);
  const wide = useIsWide();
  const L = LAYOUTS[wide ? "wide" : "compact"];

  const segRefs = useRef([]);
  const walkRefs = useRef([]);
  const tokenRef = useRef(null);
  const flipRef = useRef(null);
  const dirRef = useRef(1); // courier faces right (1) or left (-1)
  const lens = useRef([0, 0, 0]);
  const clock = useRef({ t: 0, start: 0 }); // t = position in the cycle (ms)

  const [drawn, setDrawn] = useState(false);
  const [visible, setVisible] = useState(false);
  const [stage, setStage] = useState(reduceMotion ? REST_STEP : -1); // stop being held, -1 while moving
  const [active, setActive] = useState(reduceMotion ? REST_STEP : 0); // current step (stop markers)

  // Paint one moment of the journey straight to the DOM (no React render).
  const paint = useCallback(
    (t, { fade = true } = {}) => {
      const ph = phaseAt(t);
      let x;
      let y;
      let tilt = 0;
      let lift = 1; // 1 = parked just above the station, 0 = wheels on the route
      const seg = segRefs.current[ph.seg];
      if (ph.moving && seg) {
        const len = lens.current[ph.seg];
        const l = len * ph.f;
        const pt = seg.getPointAtLength(l);
        const a = seg.getPointAtLength(Math.max(0, l - 1.5));
        const b = seg.getPointAtLength(Math.min(len, l + 1.5));
        x = pt.x;
        y = pt.y;
        const dx = b.x - a.x;
        if (Math.abs(dx) > 0.05) dirRef.current = dx < 0 ? -1 : 1;
        tilt = clamp(((Math.atan2(b.y - a.y, Math.abs(dx)) * 180) / Math.PI) * dirRef.current, -24, 24);
        // Hop: rise over the stations at both ends of the segment.
        lift = Math.max(0, 1 - Math.min(ph.f, 1 - ph.f) * 6);
      } else {
        [x, y] = L.stops[ph.step];
        if (ph.step === 0) dirRef.current = 1;
      }
      y -= lift * (L.stopR + 6);
      const resting = fade && t > CYCLE - FADE;
      const token = tokenRef.current;
      if (token) {
        token.style.left = pct(x, L.w);
        token.style.top = pct(y, L.h);
        token.style.transform = `translate(-50%, -100%) rotate(${tilt.toFixed(2)}deg)`;
        token.style.opacity = resting || (fade && t < 120) ? "0" : "1";
        token.classList.toggle("is-moving", ph.moving && !resting);
      }
      if (flipRef.current) flipRef.current.style.transform = `scaleX(${dirRef.current})`;
      walkRefs.current.forEach((p, i) => {
        if (!p) return;
        const done = resting ? 0 : i < ph.seg ? 1 : i === ph.seg ? ph.f : 0;
        p.style.strokeDashoffset = `${lens.current[i] * (1 - done)}`;
      });
      setStage(ph.moving || resting ? -1 : ph.step);
      setActive(ph.step);
    },
    [L],
  );

  // Measure route segments for this layout and paint the first frame.
  useLayoutEffect(() => {
    lens.current = segRefs.current.map((p) => (p ? p.getTotalLength() : 0));
    walkRefs.current.forEach((p, i) => {
      if (!p) return;
      p.style.strokeDasharray = `${lens.current[i]}`;
      p.style.strokeDashoffset = `${lens.current[i]}`;
    });
    if (reduceMotion) paint(arriveAt(REST_STEP), { fade: false });
    else paint(clock.current.t);
  }, [L, reduceMotion, paint]);

  // Visibility: draw in once, and only animate while on screen.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setDrawn(true);
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        setVisible(e.isIntersecting);
        if (e.isIntersecting) setDrawn(true);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || reduceMotion) return undefined;
    let raf = 0;
    // Resume from where we paused (first run waits for the draw-in).
    const firstRun = clock.current.t === 0;
    clock.current.start = performance.now() - clock.current.t + (firstRun ? DRAW_IN : 0);
    const frame = (now) => {
      const elapsed = now - clock.current.start;
      if (elapsed >= 0) {
        const t = elapsed % CYCLE;
        clock.current.t = t || 1;
        paint(t);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [visible, reduceMotion, paint]);

  return (
    <section
      ref={rootRef}
      aria-labelledby="campus-journey-title"
      className={`cj-root relative py-6 sm:py-10 ${drawn || reduceMotion ? "is-drawn" : ""}${visible ? "" : " is-paused"}`}
    >
      <div className="mx-auto max-w-xl text-center">
        <h2 id="campus-journey-title" className="font-figtree text-[24px] font-semibold tracking-[-0.02em] text-slate-900 sm:text-[32px] dark:text-white">
          From one hostel room to another
        </h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-slate-500 sm:text-[16px] dark:text-zinc-400">
          List it from M Block, chat between classes at SJT, meet up at TT. Your old stuff reaches P Block without ever leaving campus.
        </p>
      </div>

      <div className="relative mt-8 w-full overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_48px_-28px_rgba(15,23,42,0.18)] sm:mt-10 dark:border-white/10 dark:bg-[#17191c] dark:shadow-none">
        {/* Backdrop: soft sky wash, dotted grid fading out from the centre, accent glow */}
        <div aria-hidden="true" className="cj-sky pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="cj-grid pointer-events-none absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
          style={{ background: "radial-gradient(60% 70% at 50% 100%, var(--accent-soft) 0%, transparent 70%)" }}
        />

        <div className={`relative ${wide ? "px-6 pb-8 pt-14 lg:px-12" : "px-3 pb-6 pt-10"}`}>
          <div className={wide ? "mx-auto max-w-[1200px]" : "mx-auto max-w-[400px]"}>
            <Scene
              key={wide ? "wide" : "compact"}
              L={L}
              compact={!wide}
              stage={stage}
              activeStep={active}
              reduceMotion={reduceMotion}
              segRefs={segRefs}
              walkRefs={walkRefs}
              tokenRef={tokenRef}
              flipRef={flipRef}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
