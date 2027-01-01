import { useState } from "react";
import { FiDownload } from "react-icons/fi";
import { TbHeartbeat } from "react-icons/tb";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { NotificationModal } from "@/components/ui/NotificationModal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { readBlobError } from "@/pages/admin/shared/adminFormatters";
import { api } from "@/services/api";
import { ledgerApi } from "@/services/ledgerApi";
import { useUiStore } from "@/store/uiStore";
import { PanelNote, SettingsPanel } from "./SettingsPanel";
import { apiError } from "./settingsModel";

type LoanIntegrityIssue = {
  code: string;
  severity: "ERROR" | "WARNING";
  category: string;
  loanNumber: string;
  memberName: string;
  message: string;
  expected?: string | number;
  actual?: string | number;
};
type LoanIntegrityResult = {
  generatedAt: string;
  checkedLoans: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  healthy: boolean;
  issues: LoanIntegrityIssue[];
};

export function MaintenanceSection({ canEdit }: { canEdit: boolean }) {
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);
  const [backupConfirmOpen, setBackupConfirmOpen] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [auditingLoans, setAuditingLoans] = useState(false);
  const [loanAudit, setLoanAudit] = useState<LoanIntegrityResult | null>(null);

  const downloadBackup = async () => {
    setBackingUp(true);
    try {
      await ledgerApi.downloadDatabaseBackup();
      setBackupConfirmOpen(false);
      toastSuccess("Database backup downloaded.");
    } catch (error) {
      toastError(await readBlobError(error));
    } finally {
      setBackingUp(false);
    }
  };

  const runLoanIntegrityAudit = async () => {
    setAuditingLoans(true);
    try {
      const response = await api.post("/loans/integrity-audit");
      setLoanAudit(response.data.data);
    } catch (error) {
      toastError(apiError(error));
    } finally {
      setAuditingLoans(false);
    }
  };

  return (
    <div className="space-y-5">
      {canEdit ? (
        <SettingsPanel
          title="Database backup"
          description="Download a full copy of the welfare database for disaster recovery."
          action={
            <Button
              size="sm"
              rounded="full"
              variant="secondary"
              icon={<FiDownload />}
              isLoading={backingUp}
              onClick={() => setBackupConfirmOpen(true)}
            >
              Download backup
            </Button>
          }
        >
          <PanelNote>
            The file contains sensitive member and financial data. Store it
            securely and do not share it casually.
          </PanelNote>
        </SettingsPanel>
      ) : null}
      <SettingsPanel
        title="Loan records integrity"
        description="A read-only check that does not change loan records."
        action={
          <Button
            size="sm"
            rounded="full"
            variant="secondary"
            icon={<TbHeartbeat />}
            isLoading={auditingLoans}
            onClick={() => void runLoanIntegrityAudit()}
          >
            Check active loans
          </Button>
        }
      >
        <PanelNote>
          Checks every active loan for balance mismatches, repayment allocation
          errors, incorrect return dates, rollover gaps, stale statuses, and
          missing journal links.
        </PanelNote>
      </SettingsPanel>

      <Modal
        open={Boolean(loanAudit)}
        title={
          loanAudit?.healthy
            ? "All active loans passed"
            : "Loan integrity issues found"
        }
        subtitle={
          loanAudit
            ? `${loanAudit.checkedLoans} active loan(s) checked · ${loanAudit.errorCount} errors · ${loanAudit.warningCount} warnings`
            : undefined
        }
        size="xl"
        onClose={() => setLoanAudit(null)}
        footer={
          <div className="flex justify-end">
            <Button onClick={() => setLoanAudit(null)}>Close</Button>
          </div>
        }
      >
        {loanAudit?.healthy ? (
          <div className="rounded-xl border border-green-200 bg-green-50 p-5 text-sm font-semibold text-green-800">
            Balances, repayment allocations, dates, rollovers, statuses, and
            journal links are internally consistent as of this check.
          </div>
        ) : (
          <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {loanAudit?.issues.map((issue, index) => (
              <article
                key={`${issue.loanNumber}-${issue.code}-${index}`}
                className={`rounded-xl border p-4 ${issue.severity === "ERROR" ? "border-red-200 bg-red-50/70" : "border-amber-200 bg-amber-50/70"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-ink-900">
                      {issue.loanNumber} · {issue.memberName}
                    </p>
                    <p className="mt-1 text-sm text-ink-700">{issue.message}</p>
                  </div>
                  <div className="flex gap-2">
                    <StatusBadge
                      status={issue.severity}
                      variant={
                        issue.severity === "ERROR" ? "danger" : "warning"
                      }
                    />
                    <Badge tone="neutral">{issue.category}</Badge>
                  </div>
                </div>
                {issue.expected !== undefined || issue.actual !== undefined ? (
                  <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-lg bg-white/80 px-3 py-2">
                      <span className="font-bold text-ink-500">Expected:</span>{" "}
                      <span className="font-semibold text-ink-800">
                        {String(issue.expected ?? "—")}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/80 px-3 py-2">
                      <span className="font-bold text-ink-500">Recorded:</span>{" "}
                      <span className="font-semibold text-ink-800">
                        {String(issue.actual ?? "—")}
                      </span>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </Modal>

      <NotificationModal
        isOpen={backupConfirmOpen}
        onClose={() => !backingUp && setBackupConfirmOpen(false)}
        title="Download database backup?"
        message="This will create a compressed SQL dump of the full database and download it to this computer. The process may take a minute depending on database size."
        confirmText="Download backup"
        onConfirm={() => void downloadBackup()}
      />
    </div>
  );
}
