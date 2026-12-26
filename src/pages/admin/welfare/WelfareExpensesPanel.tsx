import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { TbCheck } from "react-icons/tb";
import { Button } from "@/components/ui/Button";
import { CenteredDialog } from "@/components/ui/CenteredDialog";
import { DataTable, type Column } from "@/components/ui/DataTable";
import Input from "@/components/ui/Input";
import { FigureStrip } from "@/components/ui/Panel";
import { ReasonDialog } from "@/components/ui/ReasonDialog";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import Select from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { getApiError, money } from "@/pages/admin/shared/adminFormatters";
import { api } from "@/services/api";
import { ledgerApi } from "@/services/ledgerApi";
import { useAuthStore } from "@/store/auth";
import { useUiStore } from "@/store/uiStore";
import type { FinancialYear } from "@/types/ledger";

type ExpenseSource = "WELFARE_KITTY" | "GROUP_INCOME" | "MEMBER_CONTRIBUTIONS";

type Expense = {
  id: string;
  description: string;
  payee: string;
  amount: number;
  status: string;
  paymentReference?: string | null;
  fundingSource?: ExpenseSource;
  createdAt?: string;
  financialYear: { name: string };
};

type SourceBalances = Partial<Record<ExpenseSource, number>>;

const sourceOptions: { value: ExpenseSource; label: string; note: string }[] = [
  {
    value: "WELFARE_KITTY",
    label: "Welfare kitty",
    note: "Deducted from the kitty",
  },
  {
    value: "GROUP_INCOME",
    label: "Group income",
    note: "Deducted from interest, fines and fees, which lowers the AGM surplus",
  },
  {
    value: "MEMBER_CONTRIBUTIONS",
    label: "Collected from members",
    note: "Members paid for it separately, so no group money is deducted",
  },
];

function sourceLabel(source?: ExpenseSource) {
  return (
    sourceOptions.find((option) => option.value === source)?.label ??
    "Welfare kitty"
  );
}

const emptyForm = {
  financialYearId: "",
  description: "",
  payee: "",
  amount: "",
  fundingSource: "" as ExpenseSource | "",
};

type ExpenseAction = { kind: "approve" | "pay" | "reject"; expense: Expense };

export function WelfareExpensesPanel({
  createOpen,
  onCreateClose,
  refreshKey = 0,
}: {
  createOpen: boolean;
  onCreateClose: () => void;
  refreshKey?: number;
}) {
  const permissions = useAuthStore((s) => s.user?.permissions ?? []);
  const canApprove = permissions.includes("officialsPortal.welfareClaims.approve");
  const canPay = permissions.includes("officialsPortal.welfareClaims.pay");
  const success = useUiStore((s) => s.toastSuccess);
  const failure = useUiStore((s) => s.toastError);
  const [rows, setRows] = useState<Expense[]>([]);
  const [sources, setSources] = useState<SourceBalances | null>(null);
  const [years, setYears] = useState<FinancialYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<ExpenseAction | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [paymentReference, setPaymentReference] = useState("");
  const [formError, setFormError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [expenses, financialYears] = await Promise.all([
        api.get("/welfare/expenses"),
        ledgerApi.listFinancialYears(),
      ]);
      setRows(expenses.data.data ?? []);
      setSources(expenses.data.sources ?? null);
      setYears(
        financialYears.filter((year) => ["OPEN", "CLOSING"].includes(year.status)),
      );
      setError("");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (!createOpen) return;
    setForm(emptyForm);
    setFormError("");
  }, [createOpen]);

  const financialYearId = form.financialYearId || years[0]?.id || "";
  const amount = Number(form.amount);
  const available = form.fundingSource ? sources?.[form.fundingSource] : undefined;
  const overBalance =
    available != null && Number.isFinite(amount) && amount > available;
  const formValid =
    Boolean(financialYearId) &&
    Boolean(form.fundingSource) &&
    form.description.trim().length >= 5 &&
    form.payee.trim().length >= 2 &&
    amount > 0 &&
    !overBalance;

  const create = async () => {
    setBusy(true);
    setFormError("");
    try {
      await api.post("/welfare/expenses", {
        financialYearId,
        description: form.description.trim(),
        payee: form.payee.trim(),
        amount,
        fundingSource: form.fundingSource,
      });
      onCreateClose();
      success("Expense added", "It can be paid once it is approved.");
      await load();
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const act = async (body: Record<string, string> = {}) => {
    if (!action) return;
    setBusy(true);
    try {
      await api.post(`/welfare/expenses/${action.expense.id}/${action.kind}`, body);
      success(
        action.kind === "approve"
          ? "Expense approved"
          : action.kind === "pay"
            ? "Payment recorded"
            : "Expense rejected",
        action.expense.description,
      );
      setAction(null);
      await load();
    } catch (err) {
      failure("Expense could not be updated", getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) =>
      [row.description, row.payee, row.status, row.paymentReference, sourceLabel(row.fundingSource)].some(
        (value) => String(value ?? "").toLowerCase().includes(term),
      ),
    );
  }, [rows, search]);

  const total = (status: string) =>
    rows
      .filter((row) => row.status === status)
      .reduce((sum, row) => sum + Number(row.amount), 0);

  const columns: Column<Expense>[] = [
    {
      key: "description",
      header: "Expense",
      render: (row) => (
        <div className="min-w-32 max-w-xs">
          <p className="font-semibold text-ink-900">{row.description}</p>
          <p className="text-xs text-ink-500">{row.payee}</p>
          <p className="text-xs font-semibold tabular-nums text-ink-900 sm:hidden">{money(row.amount)}</p>
        </div>
      ),
    },
    { key: "year", header: "Year", cellClassName: "whitespace-nowrap", render: (row) => row.financialYear.name },
    { key: "source", header: "Paid from", cellClassName: "whitespace-nowrap", render: (row) => sourceLabel(row.fundingSource) },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <div>
          <StatusBadge status={row.status}>
            {row.status === "SUBMITTED" ? "Awaiting approval" : undefined}
          </StatusBadge>
          {row.paymentReference ? (
            <p className="mt-1 text-xs text-ink-500">{row.paymentReference}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      headerClassName: "text-right",
      cellClassName: "whitespace-nowrap text-right",
      render: (row) => (
        <span className="font-semibold tabular-nums text-ink-900">{money(row.amount)}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          {row.status === "SUBMITTED" && canApprove ? (
            <Button
              size="sm"
              rounded="full"
              disabled={busy}
              onClick={() => setAction({ kind: "approve", expense: row })}
            >
              Approve
            </Button>
          ) : null}
          {row.status === "APPROVED" && canPay ? (
            <Button
              size="sm"
              rounded="full"
              disabled={busy}
              onClick={() => {
                setPaymentReference("");
                setAction({ kind: "pay", expense: row });
              }}
            >
              Record payment
            </Button>
          ) : null}
          {canApprove && ["SUBMITTED", "APPROVED"].includes(row.status) ? (
            <RowActionsMenu
              ariaLabel={`More actions for ${row.description}`}
              items={[
                {
                  key: "reject",
                  label: "Reject",
                  variant: "danger",
                  disabled: busy,
                  onClick: () => setAction({ kind: "reject", expense: row }),
                },
              ]}
            />
          ) : null}
        </div>
      ),
    },
  ];

  const expense = action?.expense;
  const outsideFunds = expense?.fundingSource === "MEMBER_CONTRIBUTIONS";

  return (
    <>
      {error ? (
        <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
      <FigureStrip
        className="mb-4"
        figures={[
          ...(sources
            ? [
                {
                  label: "Welfare kitty available",
                  value: money(sources.WELFARE_KITTY),
                },
                {
                  label: "Group income available",
                  value: money(sources.GROUP_INCOME),
                },
              ]
            : []),
          { label: "Awaiting approval", value: money(total("SUBMITTED")) },
          { label: "Approved, not paid", value: money(total("APPROVED")) },
        ]}
      />
      <DataTable
        rows={filteredRows}
        columns={columns}
        getRowKey={(row) => row.id}
        tableLoading={loading}
        showAutoNumber
        search
        searchValue={search}
        onSearchChange={setSearch}
        hasSearched={Boolean(search.trim())}
        searchPlaceholder="Search expense, payee or source"
        emptyTitle="No expenses"
        emptyMessage="AGM and other welfare costs will be listed here."
      />

      <CenteredDialog
        open={createOpen}
        title="Add expense"
        confirmLabel="Add expense"
        confirmDisabled={!formValid}
        loading={busy}
        loadingText="Saving..."
        closeOnBackdrop={false}
        onClose={onCreateClose}
        onConfirm={() => void create()}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="What it is for"
            aria-label="Expense description"
            wrapperClassName="sm:col-span-2"
            placeholder="For example, hall hire for the AGM"
            maxLength={500}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            required
          />
          <Input
            label="Paid to"
            aria-label="Expense payee"
            maxLength={150}
            value={form.payee}
            onChange={(event) => setForm({ ...form, payee: event.target.value })}
            required
          />
          <Input
            label="Amount (KES)"
            aria-label="Expense amount"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            value={form.amount}
            onChange={(event) => setForm({ ...form, amount: event.target.value })}
            error={overBalance ? "More than the money available" : undefined}
            required
          />
          {years.length > 1 ? (
            <Select
              label="Financial year"
              dense={false}
              wrapperClassName="sm:col-span-2"
              options={years.map((year) => ({ value: year.id, label: year.name }))}
              value={financialYearId}
              onChange={(event) => setForm({ ...form, financialYearId: event.target.value })}
            />
          ) : null}
        </div>
        <fieldset>
          <legend className="mb-1.5 pl-2 text-xs font-medium text-ink-500 lg:text-sm">
            Where the money comes from <span className="text-red-600">*</span>
          </legend>
          <div className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-200">
            {sourceOptions.map((option) => {
              const selected = form.fundingSource === option.value;
              const balance = sources?.[option.value];
              return (
                <label
                  key={option.value}
                  className={clsx(
                    "flex cursor-pointer items-start gap-3 px-4 py-3 transition focus-within:bg-primary-50",
                    selected ? "bg-primary-50" : "hover:bg-ink-50",
                  )}
                >
                  <input
                    type="radio"
                    name="expense-source"
                    className="sr-only"
                    value={option.value}
                    checked={selected}
                    onChange={() => setForm({ ...form, fundingSource: option.value })}
                  />
                  <span
                    aria-hidden
                    className={clsx(
                      "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                      selected
                        ? "border-primary-700 bg-primary-700 text-white"
                        : "border-gray-400 bg-white",
                    )}
                  >
                    {selected ? <TbCheck className="h-3.5 w-3.5" strokeWidth={3} /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink-900">{option.label}</span>
                    <span className="block text-xs text-ink-500">{option.note}</span>
                  </span>
                  {balance != null ? (
                    <span className="shrink-0 text-right text-xs text-ink-500">
                      Available
                      <span className="block font-semibold tabular-nums text-ink-900">
                        {money(balance)}
                      </span>
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        </fieldset>
        {!loading && !years.length ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            There is no open financial year to record this in.
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {formError}
          </p>
        ) : null}
      </CenteredDialog>

      <CenteredDialog
        open={action?.kind === "approve"}
        title="Approve expense"
        description={
          expense ? (
            <>
              {expense.description}: <strong>{money(expense.amount)}</strong> to {expense.payee}.{" "}
              {outsideFunds
                ? "Members are paying for this separately."
                : `It will be paid from the ${sourceLabel(expense.fundingSource).toLowerCase()}.`}
            </>
          ) : null
        }
        confirmLabel="Approve"
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={() => void act()}
      />
      <CenteredDialog
        open={action?.kind === "pay"}
        title="Record payment"
        description={
          expense ? (
            <>
              {expense.description}: <strong>{money(expense.amount)}</strong> to {expense.payee}.{" "}
              {outsideFunds
                ? "No group money is deducted."
                : `This deducts the amount from the ${sourceLabel(expense.fundingSource).toLowerCase()}.`}
            </>
          ) : null
        }
        confirmLabel="Record payment"
        confirmDisabled={paymentReference.trim().length < 3}
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={() => void act({ paymentReference: paymentReference.trim() })}
      >
        <Input
          label="Payment reference"
          aria-label="Expense payment reference"
          placeholder="M-Pesa code or cheque number"
          maxLength={120}
          value={paymentReference}
          onChange={(event) => setPaymentReference(event.target.value)}
          required
        />
      </CenteredDialog>
      <ReasonDialog
        open={action?.kind === "reject"}
        title="Reject expense"
        description={expense ? `${expense.description}, ${money(expense.amount)}` : null}
        confirmLabel="Reject expense"
        tone="danger"
        loading={busy}
        onClose={() => setAction(null)}
        onConfirm={(reason) => void act({ reason })}
      />
    </>
  );
}
