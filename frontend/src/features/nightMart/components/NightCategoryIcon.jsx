/**
 * Night Mart category illustrations, drawn in the same flat two-tone style
 * and palette as the marketplace's CategoryIcon (48×48, no backgrounds), so
 * the category row looks like "Shop by Category".
 */
const ART = {
  // All: four category tiles
  all: (
    <>
      <rect x="6.5" y="6.5" width="15.5" height="15.5" rx="4.2" fill="#3D96F2" />
      <path d="M14.25 6.5h3.55A4.2 4.2 0 0 1 22 10.7v7.1a4.2 4.2 0 0 1-4.2 4.2h-3.55Z" fill="#1F5FE0" />
      <rect x="26" y="6.5" width="15.5" height="15.5" rx="4.2" fill="#F5A623" />
      <path d="M33.75 6.5h3.55a4.2 4.2 0 0 1 4.2 4.2v7.1a4.2 4.2 0 0 1-4.2 4.2h-3.55Z" fill="#E3921A" />
      <rect x="6.5" y="26" width="15.5" height="15.5" rx="4.2" fill="#34C38F" />
      <path d="M14.25 26h3.55a4.2 4.2 0 0 1 4.2 4.2v7.1a4.2 4.2 0 0 1-4.2 4.2h-3.55Z" fill="#22A374" />
      <circle cx="33.75" cy="33.75" r="7.75" fill="#E8473D" />
      <path d="M33.75 26a7.75 7.75 0 0 1 0 15.5Z" fill="#C93A31" />
    </>
  ),
  // Maggi & instant food: noodle bowl with chopsticks and steam
  instant_food: (
    <>
      <path d="M20 5.6c-1.6 1.8 1.6 3.2 0 5M26 4.4c-1.6 1.8 1.6 3.2 0 5" fill="none" stroke="#C3CAD6" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M30.4 6.2l9.2 13.4M35.2 4.6l6.4 15" stroke="#B7773F" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12.4 20.8c3-4.4 20.2-4.4 23.2 0" fill="#FDE7A6" />
      <path d="M15 19.2c2-1.6 3.4 1.6 5.4 0s3.4 1.6 5.4 0 3.4 1.6 5.4 0" fill="none" stroke="#F2B53A" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M7.6 21.2h32.8a16.4 16.4 0 0 1-32.8 0Z" fill="#E8473D" />
      <path d="M24 21.2h16.4A16.4 16.4 0 0 1 24 37.6Z" fill="#C93A31" />
      <path d="M9.6 25.4h28.8" stroke="#F8DB86" strokeWidth="1.6" />
      <rect x="17.6" y="37" width="12.8" height="3.6" rx="1.6" fill="#B83F22" />
    </>
  ),
  // Snacks: crisp packet with a chip
  snacks: (
    <>
      <path d="M12.8 8.4h22.4l-1.6 4.4 1.6 4.2v14.4l-1.6 4.2 1.6 4.4H12.8l1.6-4.4-1.6-4.2V17l1.6-4.2-1.6-4.4Z" fill="#F5A623" />
      <path d="M24 8.4h11.2l-1.6 4.4 1.6 4.2v14.4l-1.6 4.2 1.6 4.4H24Z" fill="#E3921A" />
      <path d="M12.8 8.4h22.4l-1 2.8H13.8l-1-2.8ZM12.8 40h22.4l-1-2.8H13.8l-1 2.8Z" fill="#E8473D" />
      <rect x="15.8" y="15.6" width="16.4" height="5" rx="2.5" fill="#E8473D" />
      <ellipse cx="24" cy="28.4" rx="6" ry="5" fill="#FBD866" />
      <path d="M20.4 27.2c1.2-1 2.4.6 3.6-.2M22.8 30.6c1.2-.8 2.2.4 3.2-.2" fill="none" stroke="#E3A719" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  // Drinks: takeaway cup with straw
  drinks: (
    <>
      <path d="M27.4 4.4l-2 9.2" stroke="#E8473D" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M13.2 15.8h21.6l-2.6 25a2.4 2.4 0 0 1-2.4 2.2H18.2a2.4 2.4 0 0 1-2.4-2.2Z" fill="#3D96F2" />
      <path d="M24 15.8h10.8l-2.6 25a2.4 2.4 0 0 1-2.4 2.2H24Z" fill="#1F5FE0" />
      <path d="M14.8 24.4h18.4l-.7 7H15.5Z" fill="#F8FAFC" />
      <circle cx="24" cy="27.9" r="2" fill="#E8473D" />
      <rect x="11.6" y="11.6" width="24.8" height="5" rx="2.2" fill="#2B4FD8" />
    </>
  ),
  // Groceries: bread loaf and an egg
  groceries: (
    <>
      <path d="M8.8 24.4a7 7 0 0 1 1.4-13.6h17.2a7 7 0 0 1 1.4 13.6v12.8a2 2 0 0 1-2 2H10.8a2 2 0 0 1-2-2Z" fill="#F2A33A" />
      <path d="M11.6 24.4a5 5 0 0 1 1-9.8h13.6a5 5 0 0 1 1 9.8v11.6H11.6Z" fill="#FDEFCB" />
      <path d="M15.6 20.4h7.6M15.6 25h7.6" stroke="#F3D79B" strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="35.6" cy="31.2" rx="6.8" ry="8.4" fill="#F8FAFC" />
      <path d="M35.6 22.8c3.8 0 6.8 3.8 6.8 8.4s-3 8.4-6.8 8.4Z" fill="#E2E8F0" />
      <ellipse cx="33.4" cy="28" rx="1.6" ry="2.4" fill="#FFFFFF" />
    </>
  ),
  // Kettle, iron…: electric kettle
  appliance: (
    <>
      <path d="M14.4 13.6h17.2l3.2 21.2H11.2Z" fill="#8DB6FF" stroke="#3E7BF4" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M14.4 13.6l-5.6-3.2" stroke="#3E7BF4" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M31.6 16.4h3.6a4.4 4.4 0 0 1 4.4 4.4v5.6a4.4 4.4 0 0 1-4.4 4.4h-1.4" fill="none" stroke="#3E7BF4" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="17.6" y="9.2" width="10.8" height="4.4" rx="1.6" fill="#3E7BF4" />
      <path d="M17.6 19.6v9.2" stroke="#DCE6FF" strokeWidth="2" strokeLinecap="round" />
      <rect x="9.2" y="34.8" width="27.6" height="5.2" rx="1.8" fill="#2B2F6B" />
      <circle cx="31.4" cy="37.4" r="1.2" fill="#E8473D" />
    </>
  ),
  // Stationery: pencil over a notebook
  stationery: (
    <>
      <rect x="9.6" y="8.8" width="21.6" height="30.4" rx="2" fill="#3BBE6A" />
      <rect x="9.6" y="8.8" width="5" height="30.4" rx="1.6" fill="#2A9952" />
      <path d="M18 16h9.2M18 21h9.2M18 26h6" stroke="#D8F5E3" strokeWidth="1.6" strokeLinecap="round" />
      <g transform="rotate(38 31 27)">
        <rect x="28.2" y="9.6" width="6.4" height="23.2" fill="#F6C42B" />
        <rect x="31.4" y="9.6" width="3.2" height="23.2" fill="#E3A719" />
        <rect x="28.2" y="6.4" width="6.4" height="3.6" rx="1" fill="#F28CA3" />
        <path d="M28.2 32.8h6.4l-3.2 6Z" fill="#FDEFCB" />
        <path d="M30.4 36.8h2l-1 2Z" fill="#2B2F6B" />
      </g>
    </>
  ),
  // Chargers & cables: wall charger with a USB-C cable
  electronics_accessory: (
    <>
      <path d="M15.6 5.6v5.2M22 5.6v5.2" stroke="#6B7280" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="10.4" y="10.4" width="16.8" height="15.6" rx="3.4" fill="#F8FAFC" stroke="#6B7280" strokeWidth="1.3" />
      <rect x="16.4" y="25.6" width="4.8" height="3.6" rx="1" fill="#C3CAD6" />
      <circle cx="18.8" cy="17" r="1.6" fill="#34C7B0" />
      <path d="M18.8 29.2c0 6.8 4 9.8 10 9.8 5.2 0 7.2-3.2 7.2-7.2v-8" fill="none" stroke="#3D96F2" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="32.8" y="15.2" width="6.4" height="9.2" rx="1.8" fill="#2B4FD8" />
      <rect x="34.4" y="11.6" width="3.2" height="4" rx="0.8" fill="#9AA3AF" />
    </>
  ),
  // Other: a parcel
  other: (
    <>
      <path d="M24 6.4l16 7.6v20L24 41.6 8 34V14Z" fill="#F2A33A" />
      <path d="M24 21.6l16-7.6v20L24 41.6Z" fill="#D98B2B" />
      <path d="M8 14l16 7.6L40 14 24 6.4Z" fill="#FBC15A" />
      <path d="M15.6 10.2l16 7.6v6.4" fill="none" stroke="#FDEFCB" strokeWidth="2.6" strokeLinejoin="round" />
    </>
  ),
  // Cash ⇄ UPI: a note and a phone
  cash_swap: (
    <>
      <rect x="5.6" y="14.4" width="25.6" height="16" rx="2.4" fill="#3BBE6A" />
      <rect x="8.4" y="17.2" width="20" height="10.4" rx="1.6" fill="#2A9952" />
      <circle cx="18.4" cy="22.4" r="3.4" fill="#D8F5E3" />
      <rect x="27.2" y="11.2" width="15.2" height="26.4" rx="3.2" fill="#2B2F6B" />
      <rect x="29.2" y="14.4" width="11.2" height="18.4" rx="1.2" fill="#8DB6FF" />
      <path d="M32 21.6l2.4 2.4 3.6-4" fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

export default function NightCategoryIcon({ value, className }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" focusable="false">
      {ART[value] || ART.other}
    </svg>
  );
}
