import type { ReactNode } from "react";
import { Link } from "react-router-dom";

type AuthPageShellProps = {
  children: ReactNode;
  cardClassName?: string;
  contentMaxWidth?: string;
};

export function AuthErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mx-1 mt-1 flex items-center gap-2 rounded-lg lg:rounded-xl border border-red-200 bg-red-50 px-3 py-1 lg:py-2 text-[0.75rem] md:text-[0.8125rem] lg:text-[0.875rem] text-red-600 lg:mx-3"
    >
      <svg
        className="h-4 w-4 shrink-0"
        fill="currentColor"
        viewBox="0 0 20 20"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"
        />
      </svg>
      {message}
    </div>
  );
}

export function AuthLogoHeader() {
  return (
    <div className="mb-2 flex items-center justify-center gap-2.5">
      <img
        src="/logo.webp"
        alt="Clin-Grow Welfare Group logo"
        className="h-auto w-24 lg:w-28"
      />
    </div>
  );
}

/**
 * Group photo that fades into the white page above and below. On small screens
 * it is a band at the top, so the card does not cover everyone in it.
 */
function AuthBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 h-lvh overflow-hidden"
      aria-hidden="true"
    >
      <img
        src="/login-background-1920.webp"
        srcSet="/login-background-960.webp 960w, /login-background-1920.webp 1920w"
        sizes="100vw"
        alt=""
        width={1920}
        height={1165}
        fetchPriority="high"
        decoding="async"
        className="h-auto w-full opacity-55 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_60%,transparent)] lg:h-full lg:object-cover lg:object-[50%_30%] lg:opacity-45 lg:[mask-image:linear-gradient(to_bottom,transparent,black_35%,black_60%,transparent_92%)]"
      />
    </div>
  );
}

const footerLinkClass =
  "text-gray-600 underline-offset-4 transition-colors hover:text-gray-900 hover:underline";

function AuthFooter() {
  return (
    <footer className="relative z-10 flex flex-col items-center gap-2 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 text-center">
      <nav
        aria-label="Footer"
        className="flex items-center gap-3 text-[0.8125rem] font-medium lg:text-sm"
      >
        <Link to="/" className={footerLinkClass}>
          Homepage
        </Link>
        <div className="w-px h-3 bg-gray-300" />
        <Link to="/privacy" className={footerLinkClass}>
          Privacy Policy
        </Link>
      </nav>
      <p className="text-xs leading-5 text-gray-500">
        © {new Date().getFullYear()} Clin-Grow Welfare Group. All rights
        reserved.
      </p>
    </footer>
  );
}

/** White page with a centred card. The footer stays at the bottom at any height. */
export function AuthPageShell({
  children,
  cardClassName = "px-5 py-6 md:px-7 md:py-7",
  contentMaxWidth = "max-w-[28rem]",
}: AuthPageShellProps) {
  return (
    <>
      <style>{`
        @keyframes authFadeUp {
          from { opacity: 0; transform: translateY(14px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .auth-animate { animation: authFadeUp 0.35s cubic-bezier(0.4,0,0.2,1) both; }
        @media (prefers-reduced-motion: reduce) { .auth-animate { animation: none; } }
      `}</style>
      <div className="relative flex min-h-dvh flex-col bg-white">
        <AuthBackground />
        <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-6 pt-[calc(34vw+env(safe-area-inset-top))] lg:pt-6">
          <div className={`w-full ${contentMaxWidth} auth-animate`}>
            <div
              className={`rounded-2xl border border-gray-200/80 bg-white shadow-[0_12px_40px_-12px_rgba(15,23,42,0.18)] ${cardClassName}`}
            >
              {children}
            </div>
          </div>
        </main>
        <AuthFooter />
      </div>
    </>
  );
}
