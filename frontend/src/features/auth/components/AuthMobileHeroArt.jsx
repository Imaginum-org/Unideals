import { motion, useReducedMotion } from "framer-motion";
import { Sparkle } from "lucide-react";
import CategoryIcon from "../../product/components/CategoryIcon.jsx";
import AuthPanelShape from "/auth_page_left_side.webp";

/*
 * Mobile-only artwork for the blue auth header (login + signup): soft light,
 * a faded dot grid, the desktop panel's bag shape and a few floating
 * category stickers along the edges, so the header has some life without
 * competing with the logo and tagline in the middle.
 *
 * Purely decorative. It sits behind the header content (the parent must be
 * `isolate` so -z-10 lands just above the gradient), takes no pointer
 * events, and stops at the form card's top edge: the card is 80dvh tall
 * and pinned to the bottom, so the blue area is everything above it.
 * Tiles hug the sides and stay clear of the centred text down to 320px.
 */

const TILES = [
  { cat: "study_material", pos: "left-[9%] top-[13%]", box: "h-10 w-10 rounded-xl", icon: "h-7 w-7", rotate: -10, amp: 5, duration: 4.2, delay: 0.1 },
  { cat: "electronics", pos: "left-[3%] top-[60%]", box: "h-8 w-8 rounded-[0.6rem]", icon: "h-5 w-5", rotate: 8, amp: 4, duration: 5, delay: 0.35 },
  { cat: "vehicles", pos: "right-[9%] top-[15%]", box: "h-10 w-10 rounded-xl", icon: "h-7 w-7", rotate: 9, amp: 5, duration: 4.6, delay: 0.2 },
  { cat: "hostel_essentials", pos: "right-[3%] top-[62%]", box: "h-8 w-8 rounded-[0.6rem]", icon: "h-5 w-5", rotate: -7, amp: 4, duration: 5.4, delay: 0.45 },
];

const SPARKLES = [
  { pos: "left-[29%] top-[18%]", size: "h-2.5 w-2.5", delay: 0 },
  { pos: "right-[27%] top-[74%]", size: "h-2 w-2", delay: 1.2 },
  { pos: "left-[24%] top-[82%]", size: "h-1.5 w-1.5", delay: 2.1 },
];

const EASE = [0.22, 1, 0.36, 1];

function AuthMobileHeroArt() {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 bottom-[80dvh] -z-10 overflow-hidden md:hidden"
    >
      {/* Soft light: white bloom top-left, violet glow low right */}
      <div className="absolute -left-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.28),transparent)]" />
      <div className="absolute -bottom-28 -right-16 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgba(196,181,253,0.45),transparent)]" />

      {/* Dot grid, fading out toward the edges */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1.3px)",
          backgroundSize: "16px 16px",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 80% at 50% 45%, #000 20%, transparent 80%)",
          maskImage:
            "radial-gradient(ellipse 70% 80% at 50% 45%, #000 20%, transparent 80%)",
        }}
      />

      {/* Bag shape from the desktop panel, peeking in from the corners */}
      <img
        src={AuthPanelShape}
        alt=""
        className="absolute -right-10 -top-12 w-40 rotate-[-90deg] object-contain opacity-[0.12]"
      />
      <img
        src={AuthPanelShape}
        alt=""
        className="absolute -bottom-16 -left-12 w-32 rotate-[18deg] object-contain opacity-[0.08]"
      />

      {/* Floating category stickers */}
      {TILES.map((t) => (
        <motion.div
          key={t.cat}
          className={`absolute ${t.pos}`}
          style={{ rotate: t.rotate }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
          animate={
            reduce
              ? { opacity: 1 }
              : { opacity: 1, scale: 1, y: [0, -t.amp, 0] }
          }
          transition={{
            opacity: { duration: 0.5, delay: t.delay },
            scale: { duration: 0.6, ease: EASE, delay: t.delay },
            y: {
              duration: t.duration,
              repeat: Infinity,
              ease: "easeInOut",
              delay: t.delay + 0.6,
            },
          }}
        >
          <span
            className={`grid place-items-center bg-white shadow-[0_10px_24px_-8px_rgba(20,20,90,0.55)] ring-1 ring-white/70 ${t.box}`}
          >
            <CategoryIcon value={t.cat} className={t.icon} />
          </span>
        </motion.div>
      ))}

      {/* Tiny twinkles */}
      {SPARKLES.map((s) => (
        <motion.span
          key={s.pos}
          className={`absolute ${s.pos} text-white`}
          initial={{ opacity: 0.5 }}
          animate={reduce ? { opacity: 0.7 } : { opacity: [0.25, 0.9, 0.25], scale: [0.85, 1.1, 0.85] }}
          transition={
            reduce
              ? { duration: 0 }
              : { duration: 3, repeat: Infinity, ease: "easeInOut", delay: s.delay }
          }
        >
          <Sparkle className={s.size} fill="currentColor" strokeWidth={0} />
        </motion.span>
      ))}
    </div>
  );
}

export default AuthMobileHeroArt;
