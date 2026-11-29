import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin } from "lucide-react";
import "./HeroArt.css";

/*
 * Home hero art (right column, lg+ only). Three directions under review,
 * switched with ?hero=board|chat|tags while one is picked (the rest go):
 *
 * - board: the hostel notice board, now instant. A printed "For sale" flyer
 *   (price corrected in pen, two tear-off tabs already taken), a "Wanted"
 *   sticky note, and a Unideals message landing on top.
 * - chat:  a real-looking deal. Listing card, a short bargaining chat that
 *   types itself out, and the meet-up it ends in.
 * - tags:  line drawings of what students sell, each with a paper price tag.
 *
 * Paper, pen and real campus details on purpose: no glass, glows or floating
 * 3D icons. Everything sits on a 540×380 design canvas measured in --u
 * (container query units), so it scales with the column; inks follow
 * --accent (blue; pink in Girl Mode). Reduced motion: final state, no loops.
 */

const EASE = [0.22, 1, 0.36, 1];

/* Position on the design canvas, read by .ha-at */
const at = (x, y, w = 0) => ({ "--x": x, "--y": y, "--w": w });

const enter = (reduce, delay, from) => ({
  initial: reduce ? { opacity: 0 } : { opacity: 0, ...from },
  animate: { opacity: 1, x: 0, y: 0, scale: 1 },
  transition: { duration: 0.7, ease: EASE, delay },
});

function Canvas({ reduceMotion, children }) {
  return (
    <div aria-hidden="true" className="ha pointer-events-none relative mx-auto hidden w-full max-w-[540px] select-none lg:block">
      <div className={`ha-canvas${reduceMotion ? "" : " ha-motion"}`}>{children}</div>
    </div>
  );
}

/* App mark used in the notification + chat */
function AppMark({ className }) {
  return (
    <span className={className}>
      <svg viewBox="0 0 24 24">
        <path d="M7.6 6.4v6.1a4.4 4.4 0 0 0 8.8 0V6.4" />
      </svg>
    </span>
  );
}

/* ───────────────────────────── board ───────────────────────────── */

const r1 = (n) => Math.round(n * 10) / 10;

/* Printed clip-art of the cycle on the flyer (frame in the accent ink) */
function Cycle() {
  const spokes = (cx) =>
    [0, 30, 60, 90, 120, 150].map((a) => {
      const t = (a * Math.PI) / 180;
      const dx = Math.cos(t) * 23;
      const dy = Math.sin(t) * 23;
      return <path key={a} d={`M${r1(cx - dx)} ${r1(60 - dy)}L${r1(cx + dx)} ${r1(60 + dy)}`} />;
    });
  return (
    <svg viewBox="0 0 168 94" className="hb-cycle">
      <ellipse className="hb-ground" cx="84" cy="88" rx="74" ry="3" />
      <g className="hb-spokes">
        {spokes(40)}
        {spokes(128)}
      </g>
      <g className="hb-ink-thin">
        <circle cx="40" cy="60" r="23.5" />
        <circle cx="128" cy="60" r="23.5" />
        <circle cx="40" cy="60" r="3.6" />
        <path d="M78 55.5 L40 56.4 M78 68.5 L40 63.6" />
      </g>
      <g className="hb-ink">
        <circle cx="40" cy="60" r="27" />
        <circle cx="128" cy="60" r="27" />
        <path d="M66 63 L57.5 86.5" />
      </g>
      <g className="hb-frame">
        <path d="M78 62 L71 33 L114 29 M78 62 L117 38 M78 62 L40 60 L71 33" />
        <path d="M117 38 Q121.5 50 128 60" />
        <path className="hb-frame-head" d="M114 29 L117 38" />
      </g>
      <g className="hb-ink">
        <path d="M71 33 L69.5 24 M114 29 L112 20.6 M104 19.6 L121 21.4" />
        <path className="hb-grip" d="M104 19.6 L108.4 20.1 M116.6 20.9 L121 21.4" />
        <circle cx="78" cy="62" r="6.5" />
        <path d="M78 62 L85 72 M81 72.6 H89" />
      </g>
      <path className="hb-solid" d="M60 23.2 C63 20.6 74 20 79.5 22.6 C74.5 24.6 64.5 25.2 60 23.2 Z" />
      <circle className="hb-solid" cx="40" cy="60" r="2" />
      <circle className="hb-solid" cx="128" cy="60" r="2" />
      <circle className="hb-light" cx="123.4" cy="25.6" r="2.4" />
    </svg>
  );
}

function Pin() {
  return (
    <svg viewBox="0 0 24 24" className="hb-pin">
      <ellipse cx="14.5" cy="15.5" rx="7" ry="3.2" fill="#140a3c" fillOpacity="0.22" />
      <circle cx="12" cy="11" r="7.4" fill="#e8574a" stroke="#c9463a" strokeWidth="0.8" />
      <circle cx="9.5" cy="8.4" r="2.3" fill="#fff" fillOpacity="0.7" />
    </svg>
  );
}

// Tear-off tabs: two already taken, one hanging on by a corner.
const TABS = ["", "torn", "", "loose", "torn", "", ""];

const PINGS = [
  { who: "Kamal", text: "Is the cycle still available? I can meet at SJT after 4." },
  { who: "Sarthak", text: "Still there? I can do ₹2,800 cash today." },
  { who: "Anurag", text: "I'm in M Block too. Can I take it for a ride tonight?" },
];

function Notification({ reduceMotion }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % PINGS.length), 4600);
    return () => clearInterval(id);
  }, [reduceMotion]);
  const p = PINGS[i];
  return (
    <div className="hb-notif">
      <span className="hb-notif-peek" />
      <AnimatePresence initial={false}>
        {/* The new message slides in on top; the old one drops back and
            fades only once it is covered (no see-through crossfade). */}
        <motion.div
          key={i}
          className="hb-notif-card"
          initial={{ opacity: 0, y: -10, zIndex: 2 }}
          animate={{ opacity: 1, y: 0, zIndex: 2 }}
          exit={{
            opacity: 0,
            y: 5,
            scale: 0.97,
            zIndex: 1,
            transition: { default: { duration: 0.3, delay: 0.3, ease: EASE }, zIndex: { duration: 0 } },
          }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          <AppMark className="hb-app" />
          <div className="hb-notif-txt">
            <p className="hb-notif-head">
              <b>Unideals</b>
              <span>now</span>
            </p>
            <p className="hb-notif-who">{p.who}</p>
            <p className="hb-notif-msg">{p.text}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Board({ reduceMotion }) {
  return (
    <Canvas reduceMotion={reduceMotion}>
      {/* Printed flyer, taped up */}
      <motion.div className="ha-at" style={at(92, 12, 236)} {...enter(reduceMotion, 0.15, { y: 14 })}>
        <div className="hb-flyer">
          <span className="hb-tape hb-tape--l" />
          <span className="hb-tape hb-tape--r" />
          <div className="hb-sheet">
            <p className="hb-for">For sale</p>
            <p className="hb-what">Hercules Roadeo, 21-gear</p>
            <Cycle />
            <ul className="hb-list">
              <li>1 year old, new brake pads</li>
              <li>Lock + front light included</li>
            </ul>
            <div className="hb-price">
              <span className="hb-old">
                ₹3,200
                <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="hb-strike">
                  <path pathLength="1" d="M2 16 C30 11 62 10 98 5" />
                  <path pathLength="1" d="M6 21 C34 16 64 15 95 10" />
                </svg>
              </span>
              <span className="hb-new">
                <span className="hb-new-txt">₹2,800</span>
                <svg viewBox="0 0 100 50" preserveAspectRatio="none" className="hb-ring">
                  <path pathLength="1" d="M20 43 C5 35 4 12 38 6 C70 0 98 10 96 27 C94 44 62 49 36 46 C20 44 8 37 12 21" />
                </svg>
              </span>
            </div>
          </div>
          <div className="hb-tabs">
            {TABS.map((t, i) => (
              <span key={i} className={`hb-tab${t ? ` is-${t}` : ""}`}>
                {t !== "torn" && (
                  <span className="hb-tab-txt">
                    <b>Rahul, M-412</b>
                    <i>Chat on Unideals</i>
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Sticky note, pinned */}
      <motion.div className="ha-at" style={at(346, 26, 150)} {...enter(reduceMotion, 0.4, { y: 10 })}>
        <div className="hb-sticky">
          <Pin />
          <p className="hb-wanted">
            Wanted
            <svg viewBox="0 0 100 8" preserveAspectRatio="none" className="hb-uline">
              <path d="M2 5 C14 1.5 26 7.5 40 4 S66 1.5 80 4.6 S94 6 98 3" />
            </svg>
          </p>
          <p>drafter + A2 sheets</p>
          <p>for EG lab, Monday</p>
          <p className="hb-sign">Arjun, P-214</p>
        </div>
      </motion.div>

      {/* A buyer pings right after the price drop */}
      <motion.div className="ha-at" style={at(256, 290, 272)} {...enter(reduceMotion, 2.6, { y: -12 })}>
        <Notification reduceMotion={reduceMotion} />
      </motion.div>
    </Canvas>
  );
}

/* ───────────────────────────── chat ───────────────────────────── */

const THREAD = [
  { me: true, text: "Hi! Is it still available?" },
  { me: false, text: "Yes, barely used. Comes with the cover too." },
  { me: true, text: "Would you do ₹600?" },
  { me: false, text: "Okay, done. SJT lobby at 4:30?" },
  { me: true, text: "Perfect, see you there!" },
];

// [messages shown, typing?, ms on this step]; 6 = whole thread + meet-up card
const SCRIPT = [
  [0, false, 700],
  [1, false, 650],
  [1, true, 1100],
  [2, false, 900],
  [3, false, 650],
  [3, true, 1100],
  [4, false, 900],
  [5, false, 800],
  [6, false, 6500],
];

function CalcIcon() {
  const keys = [];
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      keys.push(
        <rect key={`${r}${c}`} x={14 + c * 4.2} y={25 + r * 4.6} width="3.2" height="3" rx="0.8" fill={c === 4 && r > 1 ? "#a9b1c4" : "#e9edf3"} />,
      );
    }
  }
  return (
    <svg viewBox="0 0 48 48">
      <rect x="11" y="4" width="26" height="40" rx="4.5" fill="#3a4152" />
      <rect x="13.2" y="6" width="21.6" height="1.2" rx="0.6" fill="#525a6d" />
      <rect x="14" y="8.6" width="20" height="9" rx="1.6" fill="#cfdcc6" />
      <path d="M24 14.6h7.6" stroke="#5c6852" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="14" y="20" width="4" height="2.4" rx="1.2" fill="#f2c14e" />
      <ellipse cx="24" cy="21.2" rx="3.4" ry="1.9" fill="#5a6274" />
      <rect x="30" y="20" width="4" height="2.4" rx="1.2" fill="#8e97ab" />
      {keys}
    </svg>
  );
}

function Chat({ reduceMotion }) {
  const last = SCRIPT.length - 1;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduceMotion) return undefined;
    const id = setTimeout(() => setStep((s) => (s + 1) % SCRIPT.length), SCRIPT[step][2]);
    return () => clearTimeout(id);
  }, [step, reduceMotion]);
  const [n, typing] = SCRIPT[reduceMotion ? last : step];
  const shown = Math.min(n, THREAD.length);
  const bubble = (me) => ({
    initial: { opacity: 0, y: 8, scale: 0.94 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, transition: { duration: 0.3 } },
    transition: { duration: 0.38, ease: EASE },
    style: { transformOrigin: me ? "100% 100%" : "0% 100%" },
  });

  return (
    <Canvas reduceMotion={reduceMotion}>
      <motion.div className="hc" {...enter(reduceMotion, 0.15, { y: 14 })}>
        <div className="hc-listing">
          <span className="hc-thumb">
            <CalcIcon />
          </span>
          <div className="hc-info">
            <p className="hc-title">Casio fx-991EX</p>
            <p className="hc-meta">Rahul K. · M Block</p>
            <p className="hc-price">
              <b>₹650</b>
              <s>₹1,250</s>
              <span className="hc-cond">Like new</span>
            </p>
          </div>
          <span className="hc-avatar">
            RK
            <svg viewBox="0 0 16 16" className="hc-tick">
              <circle cx="8" cy="8" r="7" />
              <path d="M4.8 8.2 7 10.3 11.2 5.9" />
            </svg>
          </span>
        </div>

        <div className="hc-thread">
          <AnimatePresence initial={false}>
            {THREAD.slice(0, shown).map((m, i) => (
              <motion.p key={i} className={`hc-msg ${m.me ? "is-me" : "is-them"}`} {...bubble(m.me)}>
                {m.text}
              </motion.p>
            ))}
            {typing && (
              <motion.span
                key="typing"
                className="hc-typing"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0 } }}
                transition={{ duration: 0.25 }}
              >
                <i />
                <i />
                <i />
              </motion.span>
            )}
            {shown === THREAD.length && (
              <motion.span key="seen" className="hc-seen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, delay: 0.3 }}>
                Seen 4:12 PM
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence initial={false}>
          {n > THREAD.length && (
            <motion.div
              key="meet"
              className="hc-meet"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              <span className="hc-meet-ico">
                <MapPin />
              </span>
              <span className="hc-meet-txt">
                <b>Meet-up set</b>
                <span>SJT lobby · Today, 4:30 PM</span>
              </span>
              <span className="hc-meet-pay">Pay at pickup</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </Canvas>
  );
}

/* ───────────────────────────── tags ───────────────────────────── */

function CalcKeys() {
  const out = [];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) out.push(<rect key={`f${r}${c}`} x={-31 + c * 10.6} y={-2 + r * 8} width="8" height="4.6" rx="1.6" />);
  }
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 5; c += 1) out.push(<rect key={`n${r}${c}`} x={-31 + c * 12.6} y={24 + r * 9} width="10" height="6.4" rx="2" />);
  }
  return <g className="ht-keys">{out}</g>;
}

function Items() {
  return (
    <svg viewBox="0 0 540 390" className="ht-items">
      {/* Headphones */}
      <path className="ht-body" d="M100 148 C100 60 200 60 200 148 L190 146 C190 74 110 74 110 146 Z" />
      <path className="ht-thin" d="M118 96 C134 82 166 82 182 96" />
      <path className="ht-line" d="M105 147 V156 M195 147 V156" />
      <rect className="ht-body" x="86" y="154" width="34" height="64" rx="15" />
      <rect className="ht-body" x="180" y="154" width="34" height="64" rx="15" />
      <rect className="ht-thin" x="112" y="162" width="12" height="48" rx="6" />
      <rect className="ht-thin" x="176" y="162" width="12" height="48" rx="6" />
      <path className="ht-thin" d="M103 218 C103 244 72 246 70 270 C68 292 92 298 86 322" />
      <rect className="ht-line" x="82.5" y="322" width="7" height="13" rx="2" />

      {/* Calculator */}
      <g transform="translate(384 120) rotate(12)">
        <rect className="ht-body" x="-42" y="-66" width="84" height="132" rx="10" />
        <rect className="ht-screen" x="-31" y="-53" width="62" height="26" rx="4" />
        <text className="ht-lcd" x="25" y="-34" textAnchor="end">
          3.14159
        </text>
        <rect className="ht-thin" x="-31" y="-62" width="24" height="5" rx="1.2" />
        <circle className="ht-thin" cx="0" cy="-14" r="7" />
        <circle className="ht-thin" cx="0" cy="-14" r="2.2" />
        <rect className="ht-thin" x="-31" y="-17" width="12" height="5" rx="2.5" />
        <rect className="ht-thin" x="19" y="-17" width="12" height="5" rx="2.5" />
        <CalcKeys />
      </g>

      {/* Bundle of books, tied with twine */}
      <rect className="ht-body" x="250" y="318" width="192" height="28" rx="3" />
      <rect className="ht-body" x="266" y="292" width="166" height="26" rx="3" />
      <g transform="rotate(-2.5 344 280)">
        <rect className="ht-body" x="256" y="268" width="176" height="24" rx="3" />
        <text className="ht-spine" x="272" y="284">
          ENGG. PHYSICS
        </text>
        <path className="ht-thin" d="M418 268 V292" />
      </g>
      <text className="ht-spine" x="280" y="309">
        LET US C
      </text>
      <text className="ht-spine" x="264" y="336">
        HIGHER ENGG. MATHEMATICS
      </text>
      <path className="ht-thin" d="M262 318 V346 M418 292 V318 M430 318 V346" />
      <path className="ht-twine" d="M356 266 V346" />
      <path className="ht-twine" d="M356 266 C348 252 334 256 340 265 C344 270 351 268 356 266 C364 252 378 256 372 265 C368 270 361 268 356 266" />
      <path className="ht-twine" d="M356 266 L351 277 M356 266 L362 276" />
      <path className="ht-twine" d="M356 266 C388 250 436 250 462 270" />
    </svg>
  );
}

// Each tag hangs from a point on the canvas: string length, resting tilt, sway.
const TAGS = [
  { x: 197, y: 216, len: 24, tilt: -5, dur: 3.8, delay: -0.4, price: "₹1,200" },
  { x: 334, y: 172, len: 20, tilt: 6, dur: 4.4, delay: -1.6, price: "₹650" },
  { x: 462, y: 270, len: 12, tilt: -3, dur: 4.1, delay: -2.4, price: "₹300", note: "all 3" },
];

function Tags({ reduceMotion }) {
  return (
    <Canvas reduceMotion={reduceMotion}>
      <motion.div className="ha-fill" {...enter(reduceMotion, 0.15, { y: 12 })}>
        <Items />
      </motion.div>
      {TAGS.map((t, i) => (
        <div key={t.price} className="ha-at" style={at(t.x, t.y)}>
          <motion.div {...enter(reduceMotion, 0.7 + i * 0.15, { y: -10 })}>
            <div className="ht-swing" style={{ "--tilt": `${t.tilt}deg`, "--len": t.len, animationDuration: `${t.dur}s`, animationDelay: `${t.delay}s` }}>
              <span className="ht-string" />
              <span className="ht-card">
                <b>{t.price}</b>
                {t.note && <i>{t.note}</i>}
              </span>
            </div>
          </motion.div>
        </div>
      ))}
    </Canvas>
  );
}

/* ─────────────────────────────────────────────────────────────── */

const VARIANTS = { board: Board, chat: Chat, tags: Tags };

export default function HeroArt({ reduceMotion }) {
  // Temporary review switch (?hero=board|chat|tags); defaults to board.
  const pick = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("hero");
  const Art = VARIANTS[pick] || Board;
  return <Art reduceMotion={reduceMotion} />;
}
