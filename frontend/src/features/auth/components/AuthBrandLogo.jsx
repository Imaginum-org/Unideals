import { Link } from "react-router-dom";
import Wordmark from "../../../components/ui/Wordmark.jsx";

// Same animated wordmark as the navbar, with metrics matched per breakpoint:
// 17/500 on mobile, 21/700 on sm and up — exactly the two navbar sizes.
// Shared by every auth screen. From md up it is reversed (logo mark at rest,
// U on hover); below md it sits on the blue header, where the indigo mark
// would vanish, so it rests on the white U like the navbar.
function AuthBrandLogo() {
  return (
    <Link
      to="/"
      aria-label="Unideals home"
      className="inline-flex items-center font-figtree"
    >
      <span className="sm:hidden">
        <Wordmark
          fontSize={17}
          fontWeight={500}
          letterSpacing={0}
          className="text-white"
        />
      </span>
      <span className="hidden sm:block md:hidden">
        <Wordmark
          fontSize={21}
          fontWeight={700}
          letterSpacing={-0.5}
          className="text-white"
        />
      </span>
      <span className="hidden md:block">
        <Wordmark
          fontSize={21}
          fontWeight={700}
          letterSpacing={-0.5}
          reversed
          className="text-[#012436] dark:text-white"
        />
      </span>
    </Link>
  );
}

export default AuthBrandLogo;
