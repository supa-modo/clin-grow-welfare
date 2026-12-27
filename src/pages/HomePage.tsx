import { Link } from "react-router-dom";
import { DownloadAppSection } from "@/components/home/DownloadAppSection";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { RiUserSharedLine } from "react-icons/ri";

const offers = [
  {
    title: "Save together",
    text: "Put money aside every week and share in what the group earns at the end of the year.",
  },
  {
    title: "Borrow from the group",
    text: "Apply for a loan based on your own savings and shares, approved by fellow members.",
  },
  {
    title: "Support each other",
    text: "Members help one another through a hospital stay, a bereavement, a newborn or a wedding.",
  },
];

const buttonClass =
  "inline-flex min-h-9 md:min-h-10 lg:min-h-11 items-center justify-center rounded-full px-8 text-[0.875rem] md:text-[0.925rem] lg:text-[0.9875rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-700";

/** The public front page. Signed-in people go straight to their dashboard instead. */
export function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-ink-700">
      <header className="mx-auto w-full max-w-6xl px-5 pt-5 sm:px-8">
        <div className="flex items-center gap-3">
          <img
            src="/logo.webp"
            alt=""
            className="h-20 lg:h-24 w-20 lg:w-24 object-contain"
          />
          <div className="flex flex-col ">
            <span className="font-googleflex text-base lg:text-lg font-bold text-primary-900">
              Clin-Grow Welfare Group
            </span>
            <span className="font-google text-sm italic font-bold text-gray-500">
              Together we rise
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 sm:px-8">
        <div className="grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-12">
          <div>
            <p className="mt-3 lg:mt-5 max-w-md text-base leading-7 sm:text-lg sm:leading-8">
              A welfare group for current and former CREATES staff at Strathmore
              University. Members follow their savings, loans, meetings and
              welfare claims here and in the mobile app.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/login"
                className={`${buttonClass} bg-primary-700 text-white hover:bg-primary-800 flex items-center gap-2 shrink-0`}
              >
                <RiUserSharedLine size={20} className="mr-2" />
                <span>Sign in to your account</span>
              </Link>
              <Link
                to="/register"
                className={`${buttonClass} border border-primary-700 text-primary-800 hover:bg-primary-50 shrink-0`}
              >
                Apply for membership
              </Link>
            </div>
          </div>

          {/* The two large corners echo the leaves in the logo. */}
          <img
            src="/welfare.jpg"
            alt="A circle of people with their hands joined in the middle"
            width={706}
            height={408}
            className="aspect-3/2 w-full rounded-2xl rounded-br-[6rem] rounded-tl-[6rem] object-cover sm:rounded-br-[9rem] sm:rounded-tl-[9rem]"
          />
        </div>

        <ul className="grid gap-6 border-t border-ink-200 mt-6 py-8 sm:grid-cols-3 sm:gap-10">
          {offers.map((offer) => (
            <li key={offer.title}>
              <h2 className="font-google text-base font-bold text-ink-900">
                {offer.title}
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-6">{offer.text}</p>
            </li>
          ))}
        </ul>

        <DownloadAppSection />
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap text-center items-center justify-center lg:justify-between gap-x-6 gap-y-2 px-5 pb-6 pt-2 text-[0.875rem] text-ink-600 sm:px-8">
        <p>© {new Date().getFullYear()} Clin-Grow Welfare Group</p>
        <LegalLinks />
      </footer>
    </div>
  );
}
