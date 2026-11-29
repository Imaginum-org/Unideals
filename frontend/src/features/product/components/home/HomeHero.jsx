import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FaPlus } from "react-icons/fa6";
import { ArrowRight, BadgeCheck, ShieldCheck, Wallet } from "lucide-react";
import HeroArt from "./HeroArt.jsx";

/*
 * Home hero: brand banner (follows --accent, pink in Girl Mode) with large
 * soft curved light shapes. Left: headline, CTAs and trust points. Right
 * (lg+): HeroArt.jsx, a hand-made, campus-specific scene (vector + CSS, no
 * rasters). Buttons share the navbar Sell button's exact shape, size, type
 * and hover.
 */

const EASE = [0.22, 1, 0.36, 1];

const rise = (reduce, delay = 0) => ({
  initial: reduce ? { opacity: 0 } : { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: EASE, delay },
});

// Navbar Sell button geometry (components/layout/Header.jsx), shared by both CTAs.
const SELL_SHAPE =
  "flex shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--accent)] md:px-4 md:text-base lg:px-5";

export default function HomeHero({ reduceMotion }) {
  return (
    <section
      aria-labelledby="home-hero-title"
      className="brand-surface relative mx-auto mb-3 mt-3 w-full overflow-hidden rounded-2xl text-white sm:mt-4"
    >
      {/* Light: large soft curved shapes (top-right dome, bottom-right
          swell), a gentle diagonal wash and faint rings bottom-left. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.10)_0%,rgba(255,255,255,0)_40%,rgba(255,255,255,0.05)_100%)]" />
        <div className="absolute -right-[12%] -top-[55%] h-[150%] w-[62%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,255,255,0.16),rgba(255,255,255,0.05)_70%,rgba(255,255,255,0))] ring-1 ring-inset ring-white/10" />
        <div className="absolute -bottom-[70%] -right-[18%] h-[120%] w-[78%] rounded-[50%] bg-white/[0.07]" />
        <div className="absolute -bottom-[86%] right-[10%] h-[110%] w-[60%] rounded-[50%] bg-white/[0.05]" />
        <svg className="absolute -bottom-40 -left-40 h-[420px] w-[420px] opacity-[0.12]" viewBox="0 0 420 420">
          {[80, 130, 180, 205].map((r) => (
            <circle key={r} cx="210" cy="210" r={r} fill="none" stroke="#fff" strokeWidth="1" />
          ))}
        </svg>
      </div>

      <div className="relative grid items-center gap-8 px-5 py-8 sm:px-10 sm:py-10 lg:min-h-[380px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-8 lg:px-14 lg:py-8">
        {/* Copy */}
        <div className="max-w-xl">
          <motion.h1
            id="home-hero-title"
            {...rise(reduceMotion, 0)}
            className="font-figtree text-[30px] font-bold leading-[1.08] tracking-[-0.03em] sm:text-[38px] lg:text-[44px]"
          >
            Buy and sell on campus,{" "}
            <span className="relative whitespace-nowrap">
              <span className="text-white/75">the easy way.</span>
              {/* Hand-drawn underline that draws itself in on first load */}
              <svg aria-hidden="true" viewBox="0 0 220 12" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full overflow-visible">
                <motion.path
                  d="M2 9 C 60 2, 150 2, 218 8"
                  fill="none"
                  stroke="#fff"
                  strokeOpacity="0.5"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={reduceMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ pathLength: { duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.55 }, opacity: { duration: 0.15, delay: 0.55 } }}
                />
              </svg>
            </span>
          </motion.h1>

          <motion.p {...rise(reduceMotion, 0.1)} className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80 sm:text-[16px]">
            Textbooks, gadgets, cycles and hostel essentials from verified students near you. No fees, no shipping. Just meet and swap.
          </motion.p>

          <motion.div {...rise(reduceMotion, 0.2)} className="mt-6 flex flex-wrap gap-3">
            <Link to="/upload" className={`${SELL_SHAPE} bg-white text-[var(--accent)]`}>
              <span>Start selling</span>
              <FaPlus className="size-3" aria-hidden="true" />
            </Link>
            <Link to="/explore" className={`${SELL_SHAPE} bg-white/15 text-[#FCFCFC] ring-1 ring-inset ring-white/30 hover:bg-white/20`}>
              <span>Browse deals</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </motion.div>

          <motion.ul {...rise(reduceMotion, 0.3)} className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-white/80">
            {[
              [BadgeCheck, "Verified students"],
              [Wallet, "Zero listing fees"],
              [ShieldCheck, "Meet on campus"],
            ].map(([Icon, label]) => (
              <li key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <Icon className="h-4 w-4 text-white" aria-hidden="true" />
                {label}
              </li>
            ))}
          </motion.ul>
        </div>

        <HeroArt reduceMotion={reduceMotion} />
      </div>
    </section>
  );
}
