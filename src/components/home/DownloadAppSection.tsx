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
      className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-3.5 rounded-2xl rounded-br-[2.5rem] rounded-tl-[2.5rem] bg-primary-900 px-6 py-4 text-white sm:px-8"
    >
      <MdPhoneAndroid
        size={30}
        aria-hidden="true"
        className="shrink-0 text-primary-300"
      />
      <div className="min-w-0 flex-1">
        <h2
          id="download-app-heading"
          className="font-google text-base font-semibold leading-6"
        >
          Download the mobile app
        </h2>
        <p className="text-[0.875rem] leading-5 text-primary-100">
          For Android phones{sizeLabel ? ` · ${sizeLabel}` : ""}
        </p>
      </div>
      <a
        href={downloadHref}
        aria-label="Download for Android"
        className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-primary-900 transition-colors hover:bg-primary-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:w-auto"
      >
        <FiDownload size={17} aria-hidden="true" />
        Download
      </a>
    </section>
  );
}
