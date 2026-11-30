import "./DealsHeading.css";

/*
 * "Limited time deals" heading for the home deals rail.
 * Three directions under review via ?deals=hourglass|tag|live (default
 * hourglass):
 *   hourglass  line-drawn sand timer: the sand runs through, then it turns over
 *   tag        paper price tag on a twine loop, swaying a little
 *   live       no mark; a pulsing "N live" pill beside the title
 * Inks follow --accent, so Girl Mode and the light themes re-tint it.
 * prefers-reduced-motion shows a still frame.
 */

// viewBox 28×40, symmetric about both axes so the turned-over glass lines up
// with the first frame. Sand sits 0.6 inside the glass line.
function Hourglass() {
  return (
    <svg viewBox="0 0 28 40" className="dh-hg" aria-hidden="true">
      <path
        className="dh-hg-glass"
        d="M7 4.9V8c0 5.4 5.5 8 5.5 12S7 26.6 7 32v3.1h14V32c0-5.4-5.5-8-5.5-12S21 13.4 21 8V4.9z"
      />
      <path className="dh-hg-stream" d="M14 19.7v14.1" />
      <path
        className="dh-hg-sand dh-hg-top"
        d="M8.25 6.15V8c0 4.8 5.5 7.1 5.5 11.7h.5c0-4.6 5.5-6.9 5.5-11.7V6.15z"
      />
      <path
        className="dh-hg-sand dh-hg-bot"
        d="M8.25 33.85V32c0-4.8 5.5-7.1 5.5-11.7h.5c0 4.6 5.5 6.9 5.5 11.7v1.85z"
      />
      <path className="dh-hg-post" d="M4.3 4.9v30.2M23.7 4.9v30.2" />
      <rect className="dh-hg-cap" x="2" y="1.6" width="24" height="3.3" rx="1.65" />
      <rect className="dh-hg-cap" x="2" y="35.1" width="24" height="3.3" rx="1.65" />
    </svg>
  );
}

// Tag drawn pointing left around its punched hole, then tilted; the whole
// thing swings from the top of the twine.
function PaperTag() {
  return (
    <svg viewBox="2 0 42 34" className="dh-tag" aria-hidden="true">
      <g className="dh-tag-swing">
        <g transform="translate(15 12) rotate(20)">
          <path
            className="dh-tag-paper"
            fillRule="evenodd"
            d="M-1-8h22.5a2.5 2.5 0 0 1 2.5 2.5v11a2.5 2.5 0 0 1-2.5 2.5H-1l-5-8zM.5 0a1.7 1.7 0 1 0-3.4 0a1.7 1.7 0 1 0 3.4 0z"
          />
          <circle className="dh-tag-ring" cx="-1.2" cy="0" r="2.5" />
          <text className="dh-tag-txt" x="12.6" y="4.1" textAnchor="middle">
            deal
          </text>
        </g>
        <path className="dh-tag-string" d="M13.9 11.6C10.4 9.4 7.2 6.2 4.6 2.4M14.6 10.9C13.6 6.8 9.6 3.4 4.6 2.4" />
        <circle className="dh-tag-knot" cx="4.6" cy="2.4" r="0.9" />
      </g>
    </svg>
  );
}

export default function DealsHeading({ count }) {
  // Temporary review switch (?deals=hourglass|tag|live); defaults to hourglass.
  const pick = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("deals");
  const style = pick === "tag" || pick === "live" ? pick : "hourglass";
  const live = style === "live";

  return (
    <div className="dh flex min-w-0 items-center gap-3 font-figtree">
      {style === "hourglass" && <Hourglass />}
      {style === "tag" && <PaperTag />}
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h2
            id="deals-heading"
            className="whitespace-nowrap font-figtree text-lg font-semibold tracking-tight text-slate-900 md:text-2xl dark:text-white"
          >
            Limited time deals
          </h2>
          {live && (
            <span className="dh-live">
              <i aria-hidden="true" />
              {count} live
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate font-figtree text-[13px] text-slate-500 md:text-sm dark:text-zinc-400">
          {live ? (
            <>
              <span className="sm:hidden">Ending soon</span>
              <span className="hidden sm:inline">Boosted by sellers on your campus, gone when the timer runs out</span>
            </>
          ) : (
            <>
              <span className="font-medium text-slate-700 dark:text-zinc-300">
                {count} {count === 1 ? "deal" : "deals"}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="sm:hidden">ending soon</span>
              <span className="hidden sm:inline">boosted by sellers on your campus, gone when the timer runs out</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
