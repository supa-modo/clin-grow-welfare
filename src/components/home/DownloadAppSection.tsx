import { useEffect, useState } from "react";
import { FiDownload } from "react-icons/fi";
import { MdPhoneAndroid } from "react-icons/md";
import { apiUrl } from "@/services/api";

type AndroidAppInfo = {
  available: boolean;
  fileName: string;
  sizeBytes: number | null;
};

function isAndroidAppInfo(value: unknown): value is AndroidAppInfo {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.available === "boolean" &&
    typeof record.fileName === "string" &&
    (record.sizeBytes === null || typeof record.sizeBytes === "number")
  );
}

function formatSize(sizeBytes: number) {
  const megabytes = sizeBytes / (1024 * 1024);
  return `${megabytes >= 10 ? Math.round(megabytes) : megabytes.toFixed(1)} MB`;
}

const downloadHref = apiUrl("/public/app/android");

/** Public download for the Android installer hosted on the Clin-Grow server. */
export function DownloadAppSection() {
  const [android, setAndroid] = useState<AndroidAppInfo | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/public/app"), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (!body || typeof body !== "object") return;
        const androidInfo = (body as Record<string, unknown>).android;
        if (isAndroidAppInfo(androidInfo)) setAndroid(androidInfo);
      })
      .catch(() => {
        // The download button still works if the size lookup fails.
      });
    return () => controller.abort();
  }, []);

  const sizeLabel =
    android?.available && android.sizeBytes
      ? formatSize(android.sizeBytes)
      : null;

  return (
    <section
      aria-labelledby="download-app-heading"
      className="mb-8 overflow-hidden rounded-3xl border border-primary-100 bg-primary-50"
    >
      <div className="grid gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)] lg:items-center lg:gap-12 lg:px-10 lg:py-10">
        <div>
          <p className="font-google text-[12px] font-semibold uppercase tracking-[0.16em] text-primary-700">
            Mobile app
          </p>
          <h2
            id="download-app-heading"
            className="mt-2 font-google text-xl font-semibold tracking-tight text-primary-900 sm:text-2xl"
          >
            Download the app for a smoother experience
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 sm:text-base sm:leading-7">
            Keep savings, loans, meetings and welfare claims with you. Sign in
            with the same account you use on this website.
          </p>
          <ul className="mt-5 grid gap-2 text-sm leading-6 text-ink-800 sm:grid-cols-2">
            <li>See your savings and loan balances on your phone</li>
            <li>Follow meetings, notices and welfare claims</li>
            <li>Download statements and receipts when you need them</li>
            <li>Stay signed in on the app for up to 30 days</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-primary-100 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-700 text-white">
              <MdPhoneAndroid size={24} aria-hidden="true" />
            </span>
            <div>
              <p className="font-google text-base font-bold text-ink-900">
                Android app
              </p>
              <p className="mt-0.5 text-sm text-ink-600">
                {sizeLabel
                  ? `Direct download · ${sizeLabel}`
                  : "Direct download for Android phones"}
              </p>
            </div>
          </div>

          <a
            href={downloadHref}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-700"
          >
            <FiDownload size={18} aria-hidden="true" />
            Download for Android
          </a>

          <ol className="mt-4 space-y-1.5 text-[13px] leading-5 text-ink-600">
            <li>1. Download the file on your Android phone.</li>
            <li>2. Open it and allow the install if the phone asks.</li>
            <li>3. Open Clin-Grow and sign in.</li>
          </ol>
          <p className="mt-3 text-[12px] leading-5 text-ink-500">
            Google Play and App Store links will replace this download when the
            app is listed there.
          </p>
        </div>
      </div>
    </section>
  );
}
