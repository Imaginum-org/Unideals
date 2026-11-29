/*
 * VIT Vellore landmarks for the home page's "From one hostel room to
 * another" scene: M Block / P Block (men's hostels), SJT and TT.
 *
 * Stylised line art after the real blocks. Same conventions as
 * CampusArt.jsx: drawn around a base-centre origin (0, 0 = middle of the
 * ground line), strokes draw in via `.cj-line` + pathLength, fills fade in
 * via `.cj-fill` / `.cj-window`. Micro colour comes from the `t-*` tint
 * classes in CampusJourney.css: only the site's own palette (white, slate,
 * brand indigo/lavender), very soft and theme-aware. Nothing here
 * hard-codes a colour.
 *
 * Window classes
 * - `is-lit`  : soft indigo, always on (a few per building)
 * - `can-lite`: switches on when the building is active or hovered;
 *               `--d` staggers it so the lights ripple on floor by floor
 * - `cj-twinkle`: a couple of lit windows slowly breathe
 */

const Sign = ({ y, children, size = 10 }) => (
  <text className="cj-sign" x="0" y={y} textAnchor="middle" dominantBaseline="central" style={{ fontSize: size }}>
    {children}
  </text>
);

// Two small shrubs flanking a door.
const Shrubs = ({ at = 32, r = 9 }) => (
  <>
    <path className="cj-window t-leaf2" d={`M${-at - r} 0a${r} ${r * 0.9} 0 0 1 ${r * 2} 0Z`} />
    <path className="cj-window t-leaf" d={`M${-at - r + 3} 0a${r - 3} ${(r - 3) * 0.9} 0 0 1 ${(r - 3) * 2} 0Z`} />
    <path className="cj-window t-leaf2" d={`M${at - r} 0a${r} ${r * 0.9} 0 0 1 ${r * 2} 0Z`} />
    <path className="cj-window t-leaf" d={`M${at - r + 3} 0a${r - 3} ${(r - 3) * 0.9} 0 0 1 ${(r - 3) * 2} 0Z`} />
  </>
);

const Door = ({ w = 20, h = 30, y0 = 0 }) => (
  <>
    <rect className="cj-fill t-door cj-line cj-door" pathLength="1" x={-w / 2} y={y0 - h} width={w} height={h} rx="2.5" />
    <line className="cj-mullion" x1="0" x2="0" y1={y0 - h + 3} y2={y0 - 1} />
    <circle className="cj-knob" cx={w / 2 - 4} cy={y0 - h / 2} r="1.1" />
  </>
);

/* ── Men's hostel tower (M Block, P Block) ── */
const HOSTEL_ROWS = [0, 1, 2, 3, 4, 5, 6];
const HOSTEL_COLS = [-60, -40, 25, 45];

function HostelTower({ letter, tank, tint, lit, twinkle }) {
  const ant = -tank * 46;
  return (
    <>
      {/* Rooftop: water tank on legs + antenna */}
      <path className="cj-line cj-thin" pathLength="1" d={`M${tank * 50 - 7} -180v-4M${tank * 50 + 7} -180v-4`} />
      <rect className={`cj-fill t-roof cj-line`} pathLength="1" x={tank * 50 - 11} y="-195" width="22" height="11" rx="2.5" />
      <path className="cj-line cj-thin" pathLength="1" d={`M${ant} -180V-196M${ant - 5} -192h10`} />

      <rect className={`cj-fill ${tint} cj-line`} pathLength="1" x="-72" y="-180" width="144" height="180" rx="4" />
      {/* Parapet band */}
      <path className="cj-line cj-thin" pathLength="1" d="M-72 -172H72" />
      <rect className="cj-fill t-stone cj-line" pathLength="1" x="-15" y="-198" width="30" height="198" rx="3" />

      {HOSTEL_ROWS.map((r) =>
        HOSTEL_COLS.map((x) => {
          const key = `${r}:${x}`;
          const on = lit.includes(key);
          const cls = on ? `is-lit${twinkle.includes(key) ? " cj-twinkle" : ""}` : "can-lite";
          return (
            <rect
              key={key}
              className={`cj-window t-glass ${cls}`}
              style={{ "--d": `${(6 - r) * 0.07 + (x > 0 ? 0.035 : 0)}s` }}
              x={x}
              y={-164 + r * 19}
              width="15"
              height="8"
              rx="1.5"
            />
          );
        }),
      )}
      {/* Balcony rails + a few AC units */}
      {HOSTEL_ROWS.map((r) => (
        <path key={`b${r}`} className="cj-line cj-thin" pathLength="1" d={`M-66 ${-152 + r * 19}H-19M19 ${-152 + r * 19}H66`} />
      ))}
      {[1, 3, 5].map((r) => (
        <rect key={`ac${r}`} className="cj-fill t-roof cj-line cj-thin" pathLength="1" x={tank > 0 ? -71 : 64} y={-161 + r * 19} width="6" height="5" rx="1" />
      ))}

      {/* Glazed stair core */}
      <rect className="cj-window t-glass" x="-6" y="-160" width="12" height="118" rx="2" />
      {[-130, -100, -70].map((y) => (
        <line key={y} className="cj-mullion" x1="-6" x2="6" y1={y} y2={y} />
      ))}
      <circle className="cj-fill t-badge cj-line" pathLength="1" cx="0" cy="-180" r="9" />
      <Sign y={-180}>{letter}</Sign>

      {/* Entrance canopy, door, shrubs */}
      <path className="cj-fill t-awning cj-line" pathLength="1" d="M-24 -36H24L20 -41H-20Z" />
      <Door />
      <Shrubs />
    </>
  );
}

export const MBlock = () => (
  <HostelTower letter="M" tank={-1} tint="t-wall" lit={["1:25", "3:-60", "4:45", "6:-40"]} twinkle={["3:-60"]} />
);
export const PBlock = () => (
  <HostelTower letter="P" tank={1} tint="t-wall-alt" lit={["0:-40", "2:45", "4:-60", "5:25"]} twinkle={["2:45"]} />
);

/* ── SJT (Silver Jubilee Tower) ── */
const SJT_LIT = [
  [-120, 2, 26],
  [60, 4, 30],
  [-90, 5, 22],
  [96, 1, 24],
];

export function SJT() {
  return (
    <>
      {/* Wings with horizontal window bands */}
      <rect className="cj-fill t-stone cj-line" pathLength="1" x="-150" y="-150" width="112" height="140" rx="3" />
      <rect className="cj-fill t-stone cj-line" pathLength="1" x="38" y="-150" width="112" height="140" rx="3" />
      <path className="cj-line cj-thin" pathLength="1" d="M-150 -144H-38M38 -144H150" />
      {[0, 1, 2, 3, 4, 5, 6].map((r) => (
        <g key={r}>
          <rect className="cj-window t-glass can-lite" style={{ "--d": `${(6 - r) * 0.06}s` }} x="-140" y={-136 + r * 16} width="92" height="7" rx="2" />
          <rect className="cj-window t-glass can-lite" style={{ "--d": `${(6 - r) * 0.06 + 0.03}s` }} x="48" y={-136 + r * 16} width="92" height="7" rx="2" />
        </g>
      ))}
      {/* Flag on the east wing roof */}
      <path className="cj-line cj-thin" pathLength="1" d="M132 -150V-172" />
      <path className="cj-flag" d="M132 -172h13l-3 4 3 4H132Z" />
      {SJT_LIT.map(([x, r, w]) => (
        <rect key={`${x}${r}`} className="cj-window is-lit" x={x} y={-136 + r * 16} width={w} height="7" rx="2" />
      ))}

      {/* Central glazed atrium + crown + flag */}
      <rect className="cj-fill t-stone cj-line" pathLength="1" x="-40" y="-182" width="80" height="172" rx="4" />
      <rect className="cj-window t-glass-deep" x="-30" y="-166" width="60" height="122" rx="3" />
      {[-15, 0, 15].map((x) => (
        <line key={x} className="cj-mullion" x1={x} x2={x} y1="-166" y2="-44" />
      ))}
      {[-136, -106, -76].map((y) => (
        <line key={y} className="cj-mullion" x1="-30" x2="30" y1={y} y2={y} />
      ))}
      <path className="cj-gleam" d="M-30 -166H-14L-30 -128Z M-6 -166H2L-30 -92V-110Z" />
      <rect className="cj-fill t-badge cj-line" pathLength="1" x="-48" y="-196" width="96" height="16" rx="3" />
      <Sign y={-188} size={10}>SJT</Sign>

      {/* Entrance: canopy, door, steps, planters, podium */}
      <path className="cj-fill t-awning cj-line" pathLength="1" d="M-26 -40H26L22 -45H-22Z" />
      <Door w={24} h={24} y0={-10} />
      {[-118, 102].map((x) => (
        <g key={x}>
          <path className="cj-window t-leaf2" d={`M${x - 1} -14a9 8 0 0 1 18 0Z`} />
          <rect className="cj-fill t-roof cj-line cj-thin" pathLength="1" x={x} y="-15" width="16" height="5" rx="1" />
        </g>
      ))}
      <rect className="cj-fill t-roof cj-line" pathLength="1" x="-158" y="-10" width="316" height="10" rx="2" />
      <path className="cj-line cj-thin" pathLength="1" d="M-20 -6H20M-24 -3H24" />
    </>
  );
}

/* ── TT (Technology Tower) ── */
export function TT() {
  return (
    <>
      {/* Spire + soft beacon */}
      <path className="cj-line" pathLength="1" d="M0 -176V-198" />
      <circle className="cj-beacon-halo" cx="0" cy="-201" r="7" />
      <circle className="cj-beacon" cx="0" cy="-201" r="2.6" />

      {/* Curved glass tower */}
      <path className="cj-fill t-tower cj-line" pathLength="1" d="M-48 -56V-156Q0 -184 48 -156V-56Z" />
      <path className="cj-line cj-thin" pathLength="1" d="M-40 -153Q0 -176 40 -153" />
      {[-36, -20, -4, 12, 28].map((x, i) => (
        <rect key={x} className={`cj-window t-glass-alt ${i === 1 ? "is-lit cj-twinkle" : "can-lite"}`} style={{ "--d": `${i * 0.05}s` }} x={x} y="-146" width="8" height="82" rx="2" />
      ))}
      {[-118, -92].map((y) => (
        <line key={y} className="cj-mullion" x1="-38" x2="38" y1={y} y2={y} />
      ))}
      <path className="cj-gleam" d="M-36 -146H-26L-36 -110Z" />
      <Sign y={-161} size={9}>TT</Sign>

      {/* Podium with a striped awning over the entrance */}
      <rect className="cj-fill t-wall cj-line" pathLength="1" x="-78" y="-56" width="156" height="56" rx="3" />
      <path className="cj-line cj-thin" pathLength="1" d="M-78 -50H78" />
      <rect className="cj-window t-glass-alt can-lite" x="-68" y="-44" width="44" height="12" rx="2" />
      <rect className="cj-window t-glass-alt can-lite" style={{ "--d": "0.05s" }} x="24" y="-44" width="44" height="12" rx="2" />
      <path className="cj-fill t-awning cj-line" pathLength="1" d="M-22 -34H22L19 -40H-19Z" />
      <path className="cj-awning-stripes" d="M-14 -40l-1 6M-5 -40v6M4 -40v6M13 -40l1 6" />
      <Door w={24} h={30} />
      <Shrubs at={48} r={8} />
    </>
  );
}
