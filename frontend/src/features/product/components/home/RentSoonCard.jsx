import { CalendarDays } from "lucide-react";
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

function ShoeIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {/* Upper */}
      <path d="M6 31c0-6 2-12 6-13h6c1 3 3 5 7 6l9 2c5 1 8 3 8 7v1H6z" fill="#F2545B" />
      <path d="M6 31c0-6 2-12 6-13h2v16H6z" fill="#D8434A" />
      <path d="M34 26c5 1 8 3 8 7v1h-9c0-3 0-6 1-8z" fill="#FF7A80" />
      {/* Laces + side stripe */}
      <path d="M19.6 21.8l3 1.4M22.8 23l3 1.1M26 23.9l3 .9" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14.5 29.5c5-1.4 11-1.4 16.5.4" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      {/* Sole */}
      <rect x="5" y="33" width="38" height="5.2" rx="2.6" fill="#E3E8EF" />
      <rect x="5" y="35.8" width="38" height="2.4" rx="1.2" fill="#C3CBD6" />
    </svg>
  );
}

export default function RentSoonCard() {
  return (
    <article className="pb-card pb-d pb-grain rs">
      <div className="pb-inner">
        <h2 className="pb-title rs-title">Need it once? Rent it.</h2>
        <p className="pb-sub rs-sub">
          A racket for tonight, a toolkit for move-in day. Rent from students on your campus, by the day.
        </p>

        <div className="rs-stack" aria-hidden="true">
          <div className="rs-ghost rs-ghost--l">
            <span className="rs-ghost-img">
              <ShoeIcon />
            </span>
            <p className="rs-g-title">Running shoes</p>
            <p className="rs-g-meta">Size UK 9 · worn twice</p>
            <p className="rs-g-price">
              <b>₹40</b>/day
            </p>
          </div>
          <div className="rs-ghost rs-ghost--r">
            <span className="rs-ghost-img">
              <ToolkitIcon />
            </span>
            <p className="rs-g-title">Screwdriver kit</p>
            <p className="rs-g-meta">12 bits · Block C</p>
            <p className="rs-g-price">
              <b>₹25</b>/day
            </p>
          </div>
          <div className="rs-listing">
            <div className="rs-photo">
              <span className="rs-forrent">For rent</span>
              <CategoryIcon value="sports" />
            </div>
            <p className="rs-l-title">Yonex badminton racket</p>
            <div className="rs-l-price">
              <b>₹30</b>
              <span>/day</span>
              <em>₹500 deposit</em>
            </div>
            <div className="rs-l-dates">
              <CalendarDays />
              Fri 13 → Sat 14
              <span>2 days</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
