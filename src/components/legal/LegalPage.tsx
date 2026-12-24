import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { legalDetails } from "@/lib/legalDetails";

export type LegalSection = { id: string; title: string; body: ReactNode };

const longDate = new Intl.DateTimeFormat("en-KE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Africa/Nairobi",
});

export function LegalList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-primary-600">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function LegalTable({
  caption,
  headings,
  rows,
}: {
  caption: string;
  headings: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-200">
      <table className="w-full border-collapse text-left text-sm leading-6">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-ink-50 text-ink-800">
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col" className="px-3 py-3 sm:px-4 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-ink-200 align-top">
              {row.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" className="w-1/3 px-3 py-3 font-semibold sm:px-4 text-ink-900">
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="px-3 py-3 sm:px-4">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** How to reach the group. Shows only details the officials have confirmed. */
export function LegalContact() {
  const { contactEmail, contactPhone, registrationNumber } = legalDetails;
  return (
    <address className="space-y-1 rounded-xl border border-ink-200 bg-ink-50 px-5 py-4 not-italic">
      <p className="font-semibold text-ink-900">The Secretary, Clin-Grow Welfare Group</p>
      <p>CREATES, Strathmore University, Ole Sangale Road, Nairobi, Kenya</p>
      {contactEmail ? (
        <p>
          Email: <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
        </p>
      ) : null}
      {contactPhone ? (
        <p>
          Phone: <a href={`tel:${contactPhone.replace(/\s/g, "")}`}>{contactPhone}</a>
        </p>
      ) : null}
      {registrationNumber ? <p>Registration number: {registrationNumber}</p> : null}
      <p>You can also speak to any official at a group meeting.</p>
    </address>
  );
}

export function LegalPage({
  title,
  intro,
  sections,
  other,
}: {
  title: string;
  intro: ReactNode;
  sections: LegalSection[];
  other: { to: string; label: string };
}) {
  const { hash } = useLocation();

  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | Clin-Grow Welfare Group`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  // The global overflow rule on <body> stops the contents list from sticking.
  useEffect(() => {
    const previous = document.body.style.overflowX;
    document.body.style.overflowX = "visible";
    return () => {
      document.body.style.overflowX = previous;
    };
  }, []);

  // The page renders after the browser has already looked for the #section.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "auto" });
  }, [hash]);

  return (
    <div className="min-h-dvh bg-white text-ink-700">
      <header className="border-b border-ink-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-3" aria-label="Clin-Grow Welfare Group home">
            <img src="/logo.webp" alt="" className="h-12 w-12 object-contain" />
            <span className="font-google text-sm font-bold text-primary-800 sm:text-base">
              Clin-Grow Welfare Group
            </span>
          </Link>
          <Link
            to="/login"
            className="shrink-0 rounded-full bg-primary-700 px-5 py-2 text-sm font-semibold text-white hover:bg-primary-600 print:hidden"
          >
            Sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14 lg:py-14">
        <nav
          aria-label="On this page"
          className="mb-10 hidden lg:sticky lg:top-8 lg:mb-0 lg:block lg:max-h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto print:hidden"
        >
          <Contents sections={sections} />
        </nav>

        <main className="max-w-[44rem] [&_a]:font-medium [&_a]:text-primary-700 [&_a]:underline [&_a]:underline-offset-4">
          <h1 className="font-google text-3xl font-bold tracking-tight text-ink-900 text-balance sm:text-4xl">
            {title}
          </h1>
          {legalDetails.effectiveDate ? (
            <p className="mt-3 text-sm text-ink-600">
              In force from {longDate.format(new Date(legalDetails.effectiveDate))}
            </p>
          ) : (
            <p
              role="note"
              className="mt-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
            >
              This is a draft. It takes effect once the Management Committee approves it.
            </p>
          )}
          <div className="mt-6 space-y-4 text-base leading-7">{intro}</div>

          <details className="mt-8 rounded-xl border border-ink-200 px-4 py-3 lg:hidden print:hidden">
            <summary className="cursor-pointer font-semibold text-ink-900">On this page</summary>
            <div className="pt-3">
              <Contents sections={sections} />
            </div>
          </details>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} className="scroll-mt-8 pt-10">
              <h2 className="font-google text-xl font-bold text-ink-900 text-balance">
                {index + 1}. {section.title}
              </h2>
              <div className="mt-4 space-y-4 text-base leading-7 [&_h3]:pt-2 [&_h3]:font-semibold [&_h3]:text-ink-900">
                {section.body}
              </div>
            </section>
          ))}
        </main>
      </div>

      <footer className="border-t border-ink-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-600 sm:px-6">
          <p>© {new Date().getFullYear()} Clin-Grow Welfare Group</p>
          <Link to={other.to} className="font-semibold text-primary-700 underline underline-offset-4">
            {other.label}
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Contents({ sections }: { sections: LegalSection[] }) {
  return (
    <ol className="space-y-1 text-sm leading-5">
      {sections.map((section, index) => (
        <li key={section.id}>
          <Link
            to={`#${section.id}`}
            className="block rounded-lg px-2 py-1.5 text-ink-700 no-underline hover:bg-primary-50 hover:text-primary-800"
          >
            {index + 1}. {section.title}
          </Link>
        </li>
      ))}
    </ol>
  );
}
