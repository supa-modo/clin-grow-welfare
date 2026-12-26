import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  draftNotice,
  legalContact,
  legalDetails,
  legalDocuments,
  legalEffectiveLine,
  legalTextParts,
  type LegalBlock,
  type LegalDocument,
  type LegalPageName,
} from "@/lib/legalContent";

function RichText({ text }: { text: string }) {
  return legalTextParts(text).map((part, index) => {
    if (!part.href) return part.text;
    if (part.href.startsWith("/")) {
      return (
        <Link key={index} to={part.href}>
          {part.text}
        </Link>
      );
    }
    const web = part.href.startsWith("http");
    return (
      <a key={index} href={part.href} {...(web ? { target: "_blank", rel: "noreferrer" } : {})}>
        {part.text}
      </a>
    );
  });
}

/**
 * A table on wide screens. On phones each row stacks, so long text gets the full
 * width. The roles keep it a table for screen readers when it stacks.
 */
function LegalTable({ caption, headings, rows }: Extract<LegalBlock, { type: "table" }>) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-200">
      <table role="table" className="block w-full text-left text-[0.875rem] leading-5 sm:table">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="sr-only bg-ink-50 text-ink-800 sm:not-sr-only sm:table-header-group">
          <tr role="row">
            {headings.map((heading) => (
              <th key={heading} role="columnheader" scope="col" className="px-4 py-2.5 font-semibold">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block sm:table-row-group">
          {rows.map((row) => (
            <tr
              key={row[0]}
              role="row"
              className="block border-t border-ink-200 px-3.5 py-2.5 align-top first:border-t-0 sm:table-row sm:p-0 sm:first:border-t"
            >
              {row.map((cell, index) =>
                index === 0 ? (
                  <th
                    key={index}
                    role="rowheader"
                    scope="row"
                    className="block font-semibold text-ink-900 sm:table-cell sm:w-1/3 sm:px-4 sm:py-2.5"
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={index} role="cell" className="mt-0.5 block sm:table-cell sm:px-4 sm:py-2.5">
                    {headings.length > 2 ? (
                      <span aria-hidden="true" className="text-ink-600 sm:hidden">
                        {headings[index]}:{" "}
                      </span>
                    ) : null}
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
function LegalContact() {
  const { contactEmail, contactPhone, registrationNumber } = legalDetails;
  return (
    <address className="space-y-0.5 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 not-italic">
      <p className="font-semibold text-ink-900">{legalContact.name}</p>
      <p>{legalContact.address}</p>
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
      <p>{legalContact.note}</p>
    </address>
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.type) {
    case "heading":
      return <h3 className="pt-1 font-semibold text-ink-900">{block.text}</h3>;
    case "list":
      return (
        <ul className="list-disc space-y-1.5 pl-5 marker:text-primary-600">
          {block.items.map((item) => (
            <li key={item}>
              <RichText text={item} />
            </li>
          ))}
        </ul>
      );
    case "table":
      return <LegalTable {...block} />;
    case "contact":
      return <LegalContact />;
    default:
      return (
        <p>
          <RichText text={block.text} />
        </p>
      );
  }
}

export function LegalPage({ page }: { page: LegalPageName }) {
  const { title, intro, sections } = legalDocuments[page];
  const other: LegalPageName = page === "privacy" ? "terms" : "privacy";
  const effective = legalEffectiveLine();
  const { hash } = useLocation();

  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | Clin-Grow Welfare Group`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  // The global overflow rule on <body> stops the header and contents list from sticking.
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
    <div className="min-h-dvh bg-white text-sm leading-6 text-ink-700">
      <header className="sticky top-0 z-10 border-b border-ink-200 bg-white print:static">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5" aria-label="Clin-Grow Welfare Group home">
            <img src="/logo.webp" alt="" className="h-9 w-9 shrink-0 object-contain" />
            <span className="truncate font-google text-sm font-bold text-primary-800">
              Clin-Grow Welfare Group
            </span>
          </Link>
          <Link
            to="/login"
            className="shrink-0 rounded-full bg-primary-700 px-4 py-1.5 text-[0.875rem] font-semibold text-white hover:bg-primary-600 print:hidden"
          >
            Sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12 lg:py-10">
        <nav
          aria-label="On this page"
          className="hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto print:hidden"
        >
          <Contents sections={sections} />
        </nav>

        <main className="mx-auto w-full max-w-[42rem] break-words lg:mx-0 [&_a]:font-medium [&_a]:text-primary-700 [&_a]:underline [&_a]:underline-offset-4">
          <h1 className="font-google text-xl font-bold tracking-tight text-ink-900 text-balance sm:text-2xl">
            {title}
          </h1>
          {effective ? (
            <p className="mt-1.5 text-[0.875rem] text-ink-600">{effective}</p>
          ) : (
            <p
              role="note"
              className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-[0.875rem] leading-5 text-amber-900"
            >
              {draftNotice}
            </p>
          )}
          <div className="mt-4 space-y-3">
            {intro.map((text) => (
              <p key={text}>
                <RichText text={text} />
              </p>
            ))}
          </div>

          <details className="mt-5 rounded-xl border border-ink-200 px-3.5 lg:hidden print:hidden">
            <summary className="cursor-pointer py-2.5 font-semibold text-ink-900">On this page</summary>
            <div className="pb-2.5">
              <Contents sections={sections} />
            </div>
          </details>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} className="scroll-mt-12 pt-7">
              <h2 className="font-google text-base font-bold text-ink-900 text-balance">
                {index + 1}. {section.title}
              </h2>
              <div className="mt-2.5 space-y-3">
                {section.blocks.map((block, blockIndex) => (
                  <Block key={blockIndex} block={block} />
                ))}
              </div>
            </section>
          ))}
        </main>
      </div>

      <footer className="border-t border-ink-200">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-[0.875rem] text-ink-600 sm:px-6">
          <p>© {new Date().getFullYear()} Clin-Grow Welfare Group</p>
          <Link to={`/${other}`} className="font-semibold text-primary-700 underline underline-offset-4">
            {legalDocuments[other].title}
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Contents({ sections }: { sections: LegalDocument["sections"] }) {
  return (
    <ol className="text-[0.875rem] leading-5 sm:max-lg:columns-2 sm:max-lg:gap-6">
      {sections.map((section, index) => (
        <li key={section.id} className="break-inside-avoid">
          <Link
            to={`#${section.id}`}
            className="block rounded-lg px-2 py-2 text-ink-700 no-underline hover:bg-primary-50 hover:text-primary-800 lg:py-1"
          >
            {index + 1}. {section.title}
          </Link>
        </li>
      ))}
    </ol>
  );
}
