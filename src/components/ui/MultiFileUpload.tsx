import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import clsx from "clsx";
import { FaFile, FaUpload } from "react-icons/fa";
import { FiCamera, FiCheck, FiChevronDown, FiX } from "react-icons/fi";

export type FileUploadStatus = "queued" | "uploading" | "complete" | "error";

export type FileUploadItem = {
  id: string;
  name: string;
  size?: number;
  status: FileUploadStatus;
  /** 0–100. Ignored once the file is complete. */
  progress?: number;
  error?: string;
  removable?: boolean;
};

export type MultiFileUploadProps = {
  items: FileUploadItem[];
  onSelect: (files: File[]) => void;
  onRemove?: (id: string) => void;
  accept?: string;
  acceptedTypesLabel: string;
  multiple?: boolean;
  maxFiles?: number;
  maxBytes?: number;
  disabled?: boolean;
  error?: string;
  /** Return a message to reject the file, or null to accept it. */
  validateFile?: (file: File) => string | null;
  className?: string;
  compact?: boolean;
  /**
   * On a phone, shows a Take photo button that opens the camera.
   * Click to Upload still lets the user choose an existing file.
   */
  capture?: boolean | "user" | "environment";
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  const megabytes = bytes / (1024 * 1024);
  return Number.isInteger(megabytes)
    ? `${megabytes} MB`
    : `${megabytes.toFixed(1)} MB`;
}

function fileMatchesAccept(file: File, accept: string) {
  const tokens = accept
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";
  const imageTypes: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
  return tokens.some((token) => {
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) {
      if (type.startsWith(token.slice(0, -1))) return true;
      return (
        !type &&
        token === "image/*" &&
        Boolean(imageTypes[extension])
      );
    }
    if (type === token) return true;
    return !type && imageTypes[extension] === token;
  });
}

function shownProgress(item: FileUploadItem) {
  if (item.status === "complete") return 100;
  return Math.min(100, Math.max(0, item.progress ?? 0));
}

export function MultiFileUpload({
  items,
  onSelect,
  onRemove,
  accept,
  acceptedTypesLabel,
  multiple = true,
  maxFiles,
  maxBytes,
  disabled = false,
  error,
  validateFile,
  className,
  compact = false,
  capture,
}: MultiFileUploadProps) {
  const inputId = useId();
  const fileListId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [notice, setNotice] = useState("");

  const atCapacity = maxFiles != null && items.length >= maxFiles;
  const inputDisabled = disabled || atCapacity;
  const uploadingCount = items.filter(
    (item) => item.status === "uploading",
  ).length;
  const completeCount = items.filter(
    (item) => item.status === "complete",
  ).length;
  const fileWord = items.length === 1 ? "file" : "files";
  const itemCount = items.length;
  const previousCount = useRef(itemCount);

  useEffect(() => {
    if (itemCount > previousCount.current || uploadingCount > 0)
      setExpanded(true);
    previousCount.current = itemCount;
  }, [itemCount, uploadingCount]);

  function openPicker() {
    if (inputDisabled) return;
    inputRef.current?.click();
  }

  function openCamera() {
    if (inputDisabled) return;
    cameraRef.current?.click();
  }

  function takeFiles(list: FileList | null) {
    if (!list?.length || disabled) return;
    const incoming = Array.from(list);
    const room =
      maxFiles == null ? incoming.length : Math.max(0, maxFiles - items.length);
    const accepted: File[] = [];
    const problems: string[] = [];

    if (room <= 0) {
      setNotice(
        maxFiles === 1
          ? "Only 1 file can be added."
          : `You can add up to ${maxFiles} files.`,
      );
      return;
    }

    for (const file of incoming) {
      if (accepted.length >= room) {
        problems.push(
          maxFiles === 1
            ? "Only 1 file can be added."
            : `Some files were left out. You can add up to ${maxFiles} files.`,
        );
        break;
      }
      if (file.size <= 0) {
        problems.push(`${file.name} is empty.`);
        continue;
      }
      if (maxBytes != null && file.size > maxBytes) {
        problems.push(`${file.name} is larger than ${formatBytes(maxBytes)}.`);
        continue;
      }
      if (accept && !fileMatchesAccept(file, accept)) {
        problems.push(`${file.name} is not an accepted file type.`);
        continue;
      }
      const custom = validateFile?.(file);
      if (custom) {
        problems.push(custom);
        continue;
      }
      accepted.push(file);
    }

    setNotice(problems[0] ?? "");
    if (accepted.length) onSelect(multiple ? accepted : accepted.slice(0, 1));
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    takeFiles(event.dataTransfer.files);
  }

  return (
    <div className={clsx("min-w-0 [container-type:inline-size]", className)}>
      <div className={clsx("grid items-start gap-4 ", compact ? "grid-cols-1" : "[@container_(max-width:_48rem)]:grid-cols-1  [@container_(min-width:_48rem)]:grid-cols-2 [@container_(min-width:_48rem)]:gap-6")}>
        <div
          className={clsx(
            "flex min-h-[7.25rem] min-w-0 items-center rounded-2xl border border-dashed px-4 py-5 transition-colors [@container_(min-width:_28rem)]:px-8 [@container_(min-width:_48rem)]:px-5",
            dragging ? "border-blue-600 bg-blue-50" : "border-gray-300",
            inputDisabled && "cursor-not-allowed opacity-60",
          )}
          onDragEnter={(event) => {
            event.preventDefault();
            if (!inputDisabled) setDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            if (!inputDisabled) setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            const next = event.relatedTarget;
            if (next instanceof Node && event.currentTarget.contains(next))
              return;
            setDragging(false);
          }}
          onDrop={onDrop}
        >
          <div>
            <p className="flex items-center gap-2.5 text-sm font-medium leading-snug text-neutral-900">
              <FaUpload className="h-4 w-4 shrink-0" aria-hidden />
              Drag and drop files here or click on upload
            </p>
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-3">
              <div className="min-w-0 flex-[1_1_12rem]">
                <p className="mt-2 text-[0.875rem] leading-snug text-neutral-600">
                  {acceptedTypesLabel}
                </p>
              </div>
              <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">
                {capture ? (
                  <button
                    type="button"
                    className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-blue-600 px-4 py-1 text-xs text-blue-700 transition-colors hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed"
                    disabled={inputDisabled}
                    onClick={openCamera}
                  >
                    <FiCamera className="h-3.5 w-3.5" aria-hidden />
                    Take photo
                  </button>
                ) : null}
                <button
                  type="button"
                  className="min-h-7 rounded-full border border-blue-600 px-6 py-1 text-xs text-blue-700 transition-colors hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed"
                  disabled={inputDisabled}
                  onClick={openPicker}
                >
                  Click to Upload
                </button>
              </div>
            </div>
          </div>
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept={accept}
            multiple={multiple}
            disabled={inputDisabled}
            hidden
            onChange={(event) => {
              takeFiles(event.target.files);
              event.target.value = "";
            }}
          />
          {capture ? (
            <input
              ref={cameraRef}
              type="file"
              accept={accept ?? "image/*"}
              capture={capture === true ? "environment" : capture}
              disabled={inputDisabled}
              hidden
              onChange={(event) => {
                takeFiles(event.target.files);
                event.target.value = "";
              }}
            />
          ) : null}
        </div>

        <section
          className="min-w-0 px-4 [@container_(min-width:_48rem)]:px-0"
          aria-label="Uploaded files"
        >
          <button
            type="button"
            className="flex min-h-10 w-full items-center gap-2 text-left text-[0.875rem] text-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-default disabled:text-neutral-500"
            aria-expanded={expanded}
            aria-controls={fileListId}
            disabled={!itemCount}
            onClick={() => setExpanded((open) => !open)}
          >
            <FiChevronDown
              className={clsx(
                "h-4 w-4 shrink-0 text-neutral-900 transition-transform",
                !expanded && "-rotate-90",
              )}
              aria-hidden
            />
            {uploadingCount > 0 ? (
              <span
                className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-dotted border-blue-600 motion-safe:animate-spin"
                aria-hidden
              />
            ) : completeCount > 0 && completeCount === items.length ? (
              <span className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-[#3d7118] text-white">
                <FiCheck className="h-2.5 w-2.5" aria-hidden />
              </span>
            ) : null}
            <span className="min-w-0" aria-live="polite">
              {items.length
                ? `${completeCount} of ${items.length} ${fileWord} uploaded`
                : "No files selected"}
            </span>
          </button>

          <ul
            id={fileListId}
            hidden={!expanded || !itemCount}
            className=" max-h-72 overflow-y-auto"
          >
            {items.map((item) => (
              <FileRow
                key={item.id}
                item={item}
                disabled={disabled}
                onRemove={onRemove}
              />
            ))}
          </ul>
        </section>
      </div>

      {notice ? (
        <p className="mt-2 text-sm text-rose-600" role="alert">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="mt-2 text-sm text-rose-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function FileRow({
  item,
  disabled,
  onRemove,
}: {
  item: FileUploadItem;
  disabled: boolean;
  onRemove?: (id: string) => void;
}) {
  const progress = shownProgress(item);
  const canRemove =
    Boolean(item.removable && onRemove) &&
    item.status !== "uploading" &&
    !disabled;
  const barClass =
    item.status === "complete"
      ? "bg-[#3d7118]"
      : item.status === "error"
        ? "bg-rose-500"
        : "bg-[#0068c9]";

  return (
    <li className="grid grid-cols-[1rem_minmax(0,1fr)_2rem] items-center gap-x-3 gap-y-4 border-b border-neutral-300 py-3.5 md:py-4">
      <FaFile className="mx-auto h-3.5 w-3.5 text-neutral-900" aria-hidden />
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-x-1 text-[0.875rem] text-neutral-900">
          <span className="min-w-0 truncate" title={item.name}>
            {item.name}
          </span>
          {item.size != null ? (
            <span className="shrink-0 whitespace-nowrap text-neutral-500">
              {formatBytes(item.size)}
            </span>
          ) : null}
        </div>
        <StatusLabel item={item} progress={progress} />
      </div>
      {canRemove ? (
        <button
          type="button"
          className="col-start-3 row-span-2 row-start-1 grid h-8 w-8 place-items-center rounded text-neutral-900 transition-colors hover:bg-neutral-100 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
          aria-label={`Remove ${item.name}`}
          onClick={() => onRemove?.(item.id)}
        >
          <FiX className="h-4 w-4" strokeWidth={2.75} aria-hidden />
        </button>
      ) : null}
      <div
        className="col-start-2 row-start-2 h-2 md:h-3 overflow-hidden rounded-full bg-[#ddd]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-label={`${item.name} upload progress`}
      >
        <div
          className={clsx(
            "h-full transition-[width] duration-200 ease-out motion-reduce:transition-none",
            barClass,
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
      {item.error ? (
        <p className="col-start-2 col-end-4 -mt-2 break-words text-xs text-rose-600">
          {item.error}
        </p>
      ) : null}
    </li>
  );
}

function StatusLabel({
  item,
  progress,
}: {
  item: FileUploadItem;
  progress: number;
}) {
  if (item.status === "complete") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 text-sm tabular-nums text-neutral-900">
        100%
        <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#3d7118] text-white">
          <FiCheck className="h-2.5 w-2.5" aria-hidden />
        </span>
      </span>
    );
  }
  if (item.status === "error") {
    return (
      <span className="shrink-0 text-xs font-semibold text-rose-600">
        Failed
      </span>
    );
  }
  if (item.status === "uploading") {
    return (
      <span className="shrink-0 text-sm tabular-nums text-neutral-900">
        {progress}%
      </span>
    );
  }
  return (
    <span className="shrink-0 text-xs font-medium text-slate-400">Ready</span>
  );
}
