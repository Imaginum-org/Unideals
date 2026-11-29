import { CalendarDays, Sparkles } from "lucide-react";
import CategoryIcon from "../CategoryIcon.jsx";
import "./RentSoonCard.css";

/* Rental-only illustrations, same flat two-tone style and 48×48 grid as CategoryIcon. */
function ToolkitIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {/* Wrench */}
      <g transform="rotate(-45 24 24)">
        <path d="M18 10a6 6 0 0 1 3.5-5.5V9h5V4.5A6 6 0 0 1 30 10a6 6 0 0 1-3.6 5.5h-4.8A6 6 0 0 1 18 10z" fill="#1F5FE0" />
        <rect x="21.6" y="13" width="4.8" height="22" rx="2" fill="#3D96F2" />
        <path
          fillRule="evenodd"
          d="M24 33a5 5 0 1 0 0 10a5 5 0 1 0 0-10zm0 2.8a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 1 1 0-4.4z"
          fill="#1F5FE0"
        />
        <rect x="22.6" y="15" width="1.4" height="17" rx="0.7" fill="#7DBBFA" />
      </g>
      {/* Screwdriver */}
      <g transform="rotate(45 24 24)">
        <path d="M22.8 8L24 4.6l1.2 3.4z" fill="#8A8F98" />
        <rect x="22.8" y="7.6" width="2.4" height="16" fill="#B8BEC8" />
        <rect x="21" y="22.6" width="6" height="3.6" rx="1" fill="#8A8F98" />
        <rect x="20" y="25.6" width="8" height="17" rx="3" fill="#F6C42B" />
        <path d="M24 25.6h1a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3h-1z" fill="#E5A912" />
        <path d="M22.4 29v10" stroke="#FBD866" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function TentIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path d="M24 9l-3-4M24 9l3-4" stroke="#8A5A2B" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 9L7 38h17z" fill="#F5A623" />
      <path d="M24 9l17 29H24z" fill="#E58A12" />
      <path d="M24 20l-6.5 18h13z" fill="#7A3E0F" />
      <path d="M24 20l6.5 18H26.4z" fill="#F8C46A" />
      <rect x="4" y="37.6" width="40" height="2.6" rx="1.3" fill="#2FA35E" />
    </svg>
  );
}

/*
 * "Rentals — coming soon" teaser card (bento card D on the home page).
 * Brand-blue glow on top, lavender floor below, with a fanned stack of rental listings.
 * Same 255 × 275 design-unit canvas as the rest of PromoBento (--u).
 */
export default function RentSoonCard() {
  return (
    <article className="pb-card pb-d pb-grain rs">
      <div className="pb-inner">
        <span className="rs-eyebrow">
          <Sparkles /> Coming soon
        </span>
        <h2 className="pb-title rs-title">Need it once? Rent it.</h2>
        <p className="pb-sub rs-sub">
          A toolkit for move-in day, a racket for tonight. Rent from students on your campus, by the day.
        </p>

        <div className="rs-stack" aria-hidden="true">
          <div className="rs-ghost rs-ghost--l">
            <span className="rs-ghost-img">
              <CategoryIcon value="sports" />
            </span>
            <i />
            <i />
          </div>
          <div className="rs-ghost rs-ghost--r">
            <span className="rs-ghost-img">
              <TentIcon />
            </span>
            <i />
            <i />
          </div>
          <div className="rs-listing">
            <div className="rs-photo">
              <span className="rs-forrent">For rent</span>
              <ToolkitIcon />
            </div>
            <p className="rs-l-title">Screwdriver & wrench kit</p>
            <div className="rs-l-price">
              <b>₹40</b>
              <span>/day</span>
              <em>₹300 deposit</em>
            </div>
            <div className="rs-l-dates">
              <CalendarDays />
              Thu 12 → Sat 14
              <span>3 days</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
