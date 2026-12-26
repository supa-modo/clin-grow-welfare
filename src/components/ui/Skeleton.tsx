import clsx from "clsx";
import Spinner from "@/components/ui/Spinner";

type SkeletonProps = {
  className?: string;
};

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={clsx("animate-pulse rounded-md bg-slate-200", className)}
    />
  );
}

export function StatCardSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={clsx(
        "animate-pulse rounded-[1.2rem] border border-gray-300 bg-white px-4 py-2.5 shadow-[0_1px_4px_rgba(0,0,0,0.06)]",
        className,
      )}
    >
      <div className="flex items-center gap-4">
        <div className="h-11 w-11 shrink-0 rounded-xl bg-slate-200" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-3.5 w-24 max-w-full rounded bg-slate-200" />
          <div className="h-7 w-16 rounded bg-slate-200" />
          <div className="h-3 w-32 max-w-full rounded bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

export function StatCardsSkeleton({
  count = 4,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {Array.from({ length: count }, (_, index) => (
        <StatCardSkeleton key={`stat-skeleton-${index}`} />
      ))}
    </div>
  );
}

export function TableBlockSkeleton({
  rows = 6,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-[1.3rem] border border-gray-300 bg-white shadow-sm"
      role="status"
    >
      <span className="sr-only">Loading table</span>
      <div className="flex gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }, (_, rowIndex) => (
          <div
            key={`table-skel-row-${rowIndex}`}
            className="flex items-center gap-3 px-4 py-4"
          >
            {Array.from({ length: columns }, (_, columnIndex) => (
              <Skeleton
                key={`table-skel-cell-${rowIndex}-${columnIndex}`}
                className="h-4 flex-1"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3" role="status">
      <span className="sr-only">Loading cards</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={`card-skel-${index}`}
          className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-56 max-w-full" />
              <Skeleton className="h-3 w-32" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="divide-y divide-ink-100" role="status">
      <span className="sr-only">Loading list</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={`list-skel-${index}`} className="space-y-2 p-4">
          <Skeleton className="h-4 w-48 max-w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function ChartCardSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={clsx(
        "rounded-2xl border border-ink-100 bg-white p-5 shadow-sm",
        className,
      )}
    >
      <Skeleton className="mb-4 h-4 w-36" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </div>
  );
}

export function CenteredPageLoader({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={clsx("grid min-h-[40vh] place-items-center", className)}
      role="status"
      aria-live="polite"
    >
      <Spinner size="lg" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">Loading dashboard</span>
      <StatCardsSkeleton count={4} />
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
      <TableBlockSkeleton rows={5} columns={4} />
    </div>
  );
}

export function MemberHomeSkeleton() {
  return (
    <div className="space-y-4 lg:space-y-6" role="status">
      <span className="sr-only">Loading your account overview</span>
      <div className="flex items-start justify-between gap-3 pt-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-56" />
        </div>
        <Skeleton className="hidden h-12 w-40 rounded-xl sm:block" />
      </div>
      <Skeleton className="h-48 w-full rounded-3xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton />
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">Loading details</span>
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <Skeleton className="h-9 w-24 rounded-lg" />
      </div>
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton
            key={`detail-tab-${index}`}
            className="h-9 w-24 rounded-full"
          />
        ))}
      </div>
      <TableBlockSkeleton rows={6} columns={4} />
    </div>
  );
}

export function SettingsPageSkeleton() {
  return (
    <div className="space-y-5" role="status">
      <span className="sr-only">Loading settings</span>
      <div className="rounded-[1.1rem] border border-ink-100 bg-white px-4 py-3 shadow-sm">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-2 h-3 w-72 max-w-full" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="space-y-2 rounded-[1.1rem] border border-ink-100 bg-white p-2 shadow-sm">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton
              key={`settings-nav-${index}`}
              className="h-12 w-full rounded-xl"
            />
          ))}
        </div>
        <div className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-sm">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-full" />
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={`settings-row-${index}`}
              className="flex items-center justify-between gap-4 border-t border-ink-50 pt-4"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48 max-w-full" />
              </div>
              <Skeleton className="h-10 w-40 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" role="status">
      <span className="sr-only">Loading profile</span>
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className="flex items-center gap-4 border-b border-gray-200 bg-[#f8fafc] px-6 py-5">
          <Skeleton className="h-24 w-24 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>
        <div className="grid gap-4 p-6 md:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={`profile-field-${index}`} className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DocumentPageSkeleton() {
  return (
    <div className="space-y-3 p-4" role="status">
      <span className="sr-only">Loading document</span>
      <Skeleton className="h-4 w-40" />
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton
          key={`doc-line-${index}`}
          className={index % 3 === 0 ? "h-4 w-5/6" : "h-4 w-full"}
        />
      ))}
    </div>
  );
}

export function FormPageSkeleton() {
  return (
    <div className="space-y-6" role="status">
      <span className="sr-only">Loading form</span>
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="ml-auto h-10 w-32 rounded-lg" />
      </div>
      <ListRowsSkeleton count={4} />
    </div>
  );
}

export type PageLoadingVariant =
  | "table"
  | "cards"
  | "dashboard"
  | "detail"
  | "settings"
  | "member-home"
  | "list"
  | "profile"
  | "document"
  | "form"
  | "spinner";

export function PageLoading({
  variant = "table",
  stats = 4,
  label,
}: {
  variant?: PageLoadingVariant;
  stats?: number;
  label?: string;
}) {
  if (variant === "spinner") return <CenteredPageLoader label={label} />;
  if (variant === "cards") return <CardListSkeleton />;
  if (variant === "dashboard") return <DashboardSkeleton />;
  if (variant === "detail") return <DetailPageSkeleton />;
  if (variant === "settings") return <SettingsPageSkeleton />;
  if (variant === "member-home") return <MemberHomeSkeleton />;
  if (variant === "list") return <ListRowsSkeleton />;
  if (variant === "profile") return <ProfilePageSkeleton />;
  if (variant === "document") return <DocumentPageSkeleton />;
  if (variant === "form") return <FormPageSkeleton />;
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">{label ?? "Loading"}</span>
      {stats > 0 ? <StatCardsSkeleton count={stats} /> : null}
      <TableBlockSkeleton />
    </div>
  );
}
