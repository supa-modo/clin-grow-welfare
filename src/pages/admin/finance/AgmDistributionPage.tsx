import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import clsx from "clsx";
import { TbAlertTriangle, TbCheck, TbRefresh } from "react-icons/tb";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import Input from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { FigureStrip, Panel } from "@/components/ui/Panel";
import { SearchBar } from "@/components/ui/SearchBar";
import { SegmentedTabs } from "@/components/ui/SegmentedTabs";
import Select from "@/components/ui/Select";
import { PageLoading } from "@/components/ui/Skeleton";
import { formatStatusLabel, StatusBadge } from "@/components/ui/StatusBadge";
import { MemberCell, TotalsTable, type TotalsColumn } from "@/components/ui/TotalsTable";
import { getApiError } from "@/pages/admin/shared/adminFormatters";
import { api } from "@/services/api";
import { ledgerApi } from "@/services/ledgerApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { FinancialYear } from "@/types/ledger";

const money = (v: unknown) =>
  `KES ${Number(v ?? 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const day = (value: string) =>
  new Date(value).toLocaleDateString("en-KE", { dateStyle: "medium" });

type MemberRow = {
  id?: string;
  memberId: string;
  memberName: string;
  membershipNumber: string;
  shareBalance: number;
  savingsBalance: number;
  allocatedAmount: number;
  totalPayout: number;
  paidAt?: string;
  paymentReference?: string;
};
type Overview = {
  financialYear: FinancialYear;
  closing?: { id: string; status: string } | null;
  members: MemberRow[];
  blockers: string[];
  memberCapital: number;
  surplus: number;
  totalPayout: number;
  paidAmount: number;
  remainingPayout: number;
  welfareKitty: number;
  availableCash: number;
};
type Step = "initiate" | "approve" | "post" | "finish";
type PayoutFilter = "all" | "due" | "paid";

const steps = [
  { title: "Prepare", note: "Work out each member's payout" },
  { title: "AGM approval", note: "Record the meeting's decision" },
  { title: "Pay members", note: "Record each payment" },
  { title: "Close the year", note: "Keep the welfare kitty" },
];

const stepCopy: Record<Step, { title: string; message: string; confirm: string }> = {
  initiate: {
    title: "Prepare distribution",
    message:
      "Collections and lending stop for this year while each member's payout is worked out.",
    confirm: "Prepare",
  },
  approve: {
    title: "Record AGM approval",
    message: "Confirm that the AGM approved this distribution register.",
    confirm: "Record approval",
  },
  post: {
    title: "Open payout register",
    message:
      "The year's income moves to surplus and payments to members can be recorded.",
    confirm: "Open register",
  },
  finish: {
    title: "Close the year",
    message:
      "Confirm that every member has been paid and only the welfare kitty remains. The year's records stay available.",
    confirm: "Close year",
  },
};

/** The server's word on the member's payout email. An older server sends none. */
const emailNotes: Record<string, string> = {
  QUEUED: "The confirmation email is queued.",
  NO_EMAIL: "The member has no email address, so no confirmation was sent.",
  TURNED_OFF: "No confirmation email was sent because these emails are turned off.",
  NOT_CONFIRMED: "The confirmation email may not have been sent. Tell the member directly.",
  ALREADY_RECORDED: "It was already recorded, so no new email was sent.",
};

const methodOptions = [
  { value: "BANK", label: "Bank transfer" },
  { value: "MPESA", label: "M-Pesa" },
  { value: "CASH", label: "Cash" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "OTHER", label: "Other" },
];

/** Index of the step in progress. 4 means the year is closed. */
function currentStep(data: Overview) {
  if (data.financialYear.status === "CLOSED") return 4;
  const status = data.closing?.status;
  if (status === "READY_FOR_AGM") return 1;
  if (status === "AGM_APPROVED") return 2;
  if (status === "POSTED") return Number(data.remainingPayout) === 0 ? 3 : 2;
  return 0;
}

export function AgmDistributionPage() {
  const loadSequence = useRef(0);
  const prefix = useLocation().pathname.startsWith("/officials")
    ? "/officials"
    : "/dashboard";
  const permissions = useAuthStore((s) => s.user?.permissions ?? []);
  const manage = permissions.includes("officialsPortal.yearEnd.manage");
  const approve = permissions.includes("officialsPortal.yearEnd.approve");
  const success = useUiStore((s) => s.toastSuccess);
  const warning = useUiStore((s) => s.toastWarning);
  const failure = useUiStore((s) => s.toastError);
  const [years, setYears] = useState<FinancialYear[]>([]);
  const [year, setYear] = useState("");
  const [data, setData] = useState<Overview | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState<Step | null>(null);
  const [paying, setPaying] = useState<MemberRow | null>(null);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("BANK");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PayoutFilter>("all");

  useEffect(() => {
    ledgerApi
      .listFinancialYears()
      .then((list) => {
        setYears(list);
        const selected =
          list.find((item) => ["OPEN", "CLOSING"].includes(item.status)) ?? list[0];
        if (selected) setYear(selected.id);
        else setError("There is no financial year yet.");
      })
      .catch(() => setError("Financial years could not be loaded."));
  }, []);

  const load = useCallback(async () => {
    if (!year) return;
    const sequence = ++loadSequence.current;
    setRefreshing(true);
    try {
      const response = await api.get(`/audit-year-end/year-end/${year}`);
      if (sequence !== loadSequence.current) return;
      setData(response.data.data);
      setError("");
    } catch (err) {
      if (sequence === loadSequence.current) setError(getApiError(err));
    } finally {
      if (sequence === loadSequence.current) setRefreshing(false);
    }
  }, [year]);

  useEffect(() => {
    setData(null);
    setError("");
    void load();
    return () => {
      loadSequence.current++;
    };
  }, [load]);

  const run = async (path: string, body: object, done: string) => {
    setBusy(true);
    try {
      const response = await api.post(path, body);
      setStep(null);
      setPaying(null);
      const email: string = response.data?.allocation?.confirmationEmail ?? "";
      const notify = ["NO_EMAIL", "TURNED_OFF", "NOT_CONFIRMED"].includes(email)
        ? warning
        : success;
      notify(done, emailNotes[email]);
      await load();
    } catch (err) {
      failure("The register could not be updated", getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmStep = () => {
    if (!step || !data) return;
    const id = step === "initiate" ? year : data.closing?.id;
    const done = {
      initiate: "Distribution prepared",
      approve: "AGM approval recorded",
      post: "Payout register opened",
      finish: "Financial year closed",
    }[step];
    void run(`/audit-year-end/year-end/${id}/${step}`, {}, done);
  };

  const status = data?.closing?.status;
  const yearStatus = data?.financialYear.status;
  const activeStep = data ? currentStep(data) : 0;
  const paymentsOpen = manage && status === "POSTED" && yearStatus === "CLOSING";
  const members = useMemo(() => data?.members ?? [], [data]);
  const paidCount = members.filter((member) => member.paidAt).length;
  const dueCount = members.filter(
    (member) => !member.paidAt && Number(member.totalPayout) > 0,
  ).length;

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return members.filter((member) => {
      if (filter === "paid" && !member.paidAt) return false;
      if (filter === "due" && (member.paidAt || Number(member.totalPayout) === 0))
        return false;
      return (
        !term ||
        member.memberName.toLowerCase().includes(term) ||
        member.membershipNumber.toLowerCase().includes(term)
      );
    });
  }, [filter, members, search]);

  const total = (key: "shareBalance" | "savingsBalance" | "allocatedAmount" | "totalPayout") =>
    money(rows.reduce((sum, row) => sum + Number(row[key]), 0));

  const columns: TotalsColumn<MemberRow>[] = [
    {
      key: "member",
      header: "Member",
      render: (row) => <MemberCell name={row.memberName} number={row.membershipNumber} />,
    },
    {
      key: "shares",
      header: "Shares",
      align: "right",
      render: (row) => money(row.shareBalance),
      total: total("shareBalance"),
    },
    {
      key: "savings",
      header: "Weekly savings",
      align: "right",
      render: (row) => money(row.savingsBalance),
      total: total("savingsBalance"),
    },
    {
      key: "surplus",
      header: "Surplus",
      align: "right",
      render: (row) => money(row.allocatedAmount),
      total: total("allocatedAmount"),
    },
    {
      key: "total",
      header: "Total payout",
      align: "right",
      strong: true,
      render: (row) => money(row.totalPayout),
      total: total("totalPayout"),
    },
    {
      key: "payment",
      header: "Payment",
      align: "right",
      render: (row) =>
        row.paidAt ? (
          <div>
            <p className="font-semibold text-primary-700">Paid {day(row.paidAt)}</p>
            <p className="text-xs text-ink-500">{row.paymentReference}</p>
          </div>
        ) : Number(row.totalPayout) === 0 ? (
          <span className="text-ink-500">Nothing due</span>
        ) : paymentsOpen ? (
          <Button
            size="sm"
            rounded="full"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setReference("");
              setMethod("BANK");
              setPaying(row);
            }}
          >
            Record payment
          </Button>
        ) : (
          <span className="text-ink-500">Not open yet</span>
        ),
    },
  ];

  const blocked = Boolean(data?.blockers.length);
  const actions = data ? (
    <>
      {manage &&
      yearStatus !== "CLOSED" &&
      (!status || ["READY_FOR_AGM", "PRECHECK_FAILED"].includes(status)) ? (
        <Button
          rounded="full"
          variant={status === "READY_FOR_AGM" ? "secondary" : "primary"}
          disabled={busy || blocked}
          onClick={() => setStep("initiate")}
        >
          {status === "READY_FOR_AGM" ? "Work out again" : "Prepare distribution"}
        </Button>
      ) : null}
      {approve && status === "READY_FOR_AGM" ? (
        <Button rounded="full" disabled={busy || blocked} onClick={() => setStep("approve")}>
          Record AGM approval
        </Button>
      ) : null}
      {manage && status === "AGM_APPROVED" ? (
        <Button rounded="full" disabled={busy} onClick={() => setStep("post")}>
          Open payout register
        </Button>
      ) : null}
      {paymentsOpen ? (
        <Button
          rounded="full"
          disabled={busy || Number(data.remainingPayout) !== 0}
          onClick={() => setStep("finish")}
        >
          Close year
        </Button>
      ) : null}
    </>
  ) : null;

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        title="AGM Distribution"
        subtitle="Return members' shares and savings with their part of the year's surplus."
        action={
          <>
            {years.length ? (
              <div className="w-52">
                <Select
                  aria-label="Financial year"
                  options={years.map((item) => ({
                    value: item.id,
                    label: `${item.name} (${formatStatusLabel(item.status).toLowerCase()})`,
                  }))}
                  value={year}
                  onChange={(event) => setYear(event.target.value)}
                />
              </div>
            ) : null}
            <Button
              rounded="full"
              variant="secondary"
              icon={<TbRefresh className="h-4 w-4" />}
              disabled={refreshing}
              onClick={() => void load()}
            >
              Refresh
            </Button>
          </>
        }
      />

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      {!data && !error ? <PageLoading variant="table" stats={4} /> : null}

      {data ? (
        <>
          <Panel>
            <ol className="grid gap-4 md:grid-cols-4" aria-label="Distribution steps">
              {steps.map((item, index) => {
                const done = index < activeStep;
                const active = index === activeStep;
                return (
                  <li
                    key={item.title}
                    aria-current={active ? "step" : undefined}
                    className="flex items-start gap-3"
                  >
                    <span
                      className={clsx(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold",
                        done
                          ? "bg-primary-700 text-white"
                          : active
                            ? "border-2 border-primary-700 text-primary-700"
                            : "bg-ink-100 text-ink-600",
                      )}
                    >
                      {done ? <TbCheck className="h-4 w-4" strokeWidth={3} aria-label="Done" /> : index + 1}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={clsx(
                          "block text-sm",
                          done || active ? "font-bold text-ink-900" : "font-medium text-ink-600",
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="block text-xs text-ink-500">{item.note}</span>
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-ink-100 pt-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-600">
                {yearStatus === "CLOSED" ? <StatusBadge variant="default">Year closed</StatusBadge> : null}
                <span>
                  AGM date:{" "}
                  <span className="font-semibold text-ink-900">
                    {data.financialYear.agmDate ? day(data.financialYear.agmDate) : "Not set"}
                  </span>
                </span>
                <Link
                  className="font-semibold text-brand-700 hover:text-brand-600"
                  to={`${prefix}/ledger/financial-years`}
                >
                  Financial years
                </Link>
                <Link
                  className="font-semibold text-brand-700 hover:text-brand-600"
                  to={`${prefix}/welfare?tab=expenses`}
                >
                  Welfare expenses
                </Link>
              </div>
              <div className="flex flex-wrap gap-2.5">{actions}</div>
            </div>
          </Panel>

          {blocked ? (
            <section className="rounded-2xl bg-amber-50 px-4 py-4 sm:px-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <TbAlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
                To settle before the distribution can go ahead
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-11 text-sm text-amber-900">
                {data.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <FigureStrip
            figures={[
              {
                label: "Members' shares and savings",
                value: money(data.memberCapital),
              },
              { label: "Surplus to share", value: money(data.surplus) },
              {
                label: "Still to pay out",
                value: money(data.remainingPayout),
                note: `${money(data.paidAmount)} paid of ${money(data.totalPayout)}`,
              },
              {
                label: "Cash and bank",
                value: money(data.availableCash),
                note: `${money(data.welfareKitty)} is welfare kitty and stays`,
              },
            ]}
          />

          <Panel bodyClassName="pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-4 sm:px-5">
              <h2 className="text-sm font-bold text-ink-900">Payout register</h2>
              <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
                <SegmentedTabs<PayoutFilter>
                  aria-label="Show members"
                  compact
                  className="sm:w-80"
                  value={filter}
                  onChange={setFilter}
                  tabs={[
                    { value: "all", label: "All", count: members.length },
                    { value: "due", label: "To pay", count: dueCount },
                    { value: "paid", label: "Paid", count: paidCount },
                  ]}
                />
                <SearchBar
                  wrapperClassName="relative w-full sm:w-64"
                  value={search}
                  onChange={setSearch}
                  placeholder="Search member"
                  aria-label="Search member"
                />
              </div>
            </div>
            <TotalsTable
              caption="Member payouts"
              columns={columns}
              rows={rows}
              getRowKey={(row) => row.memberId}
              totalLabel={rows.length === members.length ? "Total" : "Total shown"}
              emptyMessage={members.length ? "No members match." : "No members to pay in this year."}
            />
          </Panel>
        </>
      ) : null}

      <CenteredDialog
        open={Boolean(step)}
        title={step ? stepCopy[step].title : ""}
        description={step ? stepCopy[step].message : null}
        confirmLabel={step ? stepCopy[step].confirm : "Confirm"}
        loading={busy}
        onClose={() => setStep(null)}
        onConfirm={confirmStep}
      />

      <CenteredDialog
        open={Boolean(paying)}
        title="Record payment"
        description={
          paying ? (
            <>
              <strong>{money(paying.totalPayout)}</strong> paid to <strong>{paying.memberName}</strong>. The
              member is emailed to confirm that they received it.
            </>
          ) : null
        }
        confirmLabel="Record payment"
        confirmDisabled={reference.trim().length < 3}
        loading={busy}
        closeOnBackdrop={false}
        onClose={() => setPaying(null)}
        onConfirm={() => {
          if (paying)
            void run(
              `/audit-year-end/allocations/${paying.id}/pay`,
              { paymentReference: reference.trim(), paymentMethod: method },
              `Payment to ${paying.memberName} recorded`,
            );
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Payment method"
            aria-label="Payment method"
            dense={false}
            options={methodOptions}
            value={method}
            onChange={(event) => setMethod(event.target.value)}
          />
          <Input
            label="Payment reference"
            aria-label="Payment reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            maxLength={120}
            required
          />
        </div>
      </CenteredDialog>
    </div>
  );
}
