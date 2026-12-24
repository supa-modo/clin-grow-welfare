import { Link } from "react-router-dom";

const linkClass =
  "font-semibold text-primary-700 underline underline-offset-4 hover:text-primary-600";

/** The pair of links shown wherever people sign in, apply or use the portal. */
export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav
      aria-label="Legal"
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}
    >
      <Link to="/privacy" className={linkClass}>
        Privacy Policy
      </Link>
      <Link to="/terms" className={linkClass}>
        Terms and Conditions
      </Link>
    </nav>
  );
}
