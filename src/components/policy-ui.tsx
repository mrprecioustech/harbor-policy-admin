import Link from "next/link";
import {
  Calculator,
  ChevronDown,
  CircleDollarSign,
  FilePlus2,
  Mail,
  PencilLine,
  RefreshCcw,
  ShieldPlus,
  XCircle,
} from "lucide-react";
import type {
  EmailRow,
  PaymentView,
  PolicyDetail,
  RefundView,
  Statement,
  TransactionView,
} from "@/lib/policy-service";
import type { Calculation } from "@/lib/calc";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getIndustry, getLimit, getRevenueBand } from "@/lib/calc";
import { Badge, cn, InfoRow, SectionHeading, StatusPill } from "./ui";

export function CalculationPanel({
  calculation,
  defaultOpen = false,
}: {
  calculation: Calculation | null;
  defaultOpen?: boolean;
}) {
  if (!calculation) return null;
  return (
    <details
      open={defaultOpen}
      className="group mt-4 overflow-hidden rounded-xl border border-line bg-paper/60"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-[12px] font-semibold text-pine transition-colors hover:bg-pine-50 [&::-webkit-details-marker]:hidden">
        <Calculator size={14} />
        How this amount was calculated
        <ChevronDown size={14} className="ml-auto text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line bg-paper-2 px-3.5 py-3.5">
        <div className="rounded-lg border border-line bg-white px-3 py-2 font-mono text-[11px] leading-5 text-muted">
          {calculation.formula}
        </div>
        <dl className="mt-2 divide-y divide-line">
          {calculation.lines.map((line, index) => (
            <div
              key={`${line.label}-${index}`}
              className={cn(
                "grid grid-cols-[1fr_auto] gap-3 py-2 text-[12px]",
                line.emphasis && "font-semibold text-pine",
              )}
            >
              <dt className={cn("text-muted", line.emphasis && "text-pine")}>
                {line.label}
                {line.note && (
                  <span className="mt-0.5 block text-[10.5px] font-normal leading-4 text-muted/75">
                    {line.note}
                  </span>
                )}
              </dt>
              <dd className="mono whitespace-nowrap text-right">{line.value}</dd>
            </div>
          ))}
        </dl>
        {calculation.notes.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-line pt-3">
            {calculation.notes.map((note) => (
              <li key={note} className="flex gap-2 text-[10.5px] leading-4 text-muted/80">
                <span className="mt-[5px] h-1 w-1 shrink-0 rounded-full bg-amber" />
                {note}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 text-[10px] uppercase tracking-[0.08em] text-muted/60">
          Calculation v{calculation.version} · stored with the ledger entry
        </div>
      </div>
    </details>
  );
}

export function StatementTable({
  statement,
  className,
  compact = false,
}: {
  statement: Statement;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border border-line bg-paper-2", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5">
        <div>
          <div className="text-[14px] font-semibold text-ink">Statement</div>
          <div className="mt-0.5 text-[11px] text-muted">
            Every charge, payment, and refund — running balance in USD
          </div>
        </div>
        <Badge tone={statement.balanceDueCents > 0 ? "amber" : statement.creditCents > 0 ? "blue" : "green"}>
          {statement.balanceDueCents > 0
            ? `${formatMoney(statement.balanceDueCents)} due`
            : statement.creditCents > 0
              ? `${formatMoney(statement.creditCents)} credit`
              : "Balance clear"}
        </Badge>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-[12px]">
          <thead>
            <tr className="border-b border-line bg-paper/70">
              <th className="table-head px-4 py-2.5">Date</th>
              <th className="table-head px-4 py-2.5">Item</th>
              <th className="table-head px-4 py-2.5 text-right">Charge / credit</th>
              <th className="table-head px-4 py-2.5 text-right">Payment</th>
              <th className="table-head px-4 py-2.5 text-right">Refund</th>
              <th className="table-head px-4 py-2.5 text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {statement.rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">
                  No financial activity yet.
                </td>
              </tr>
            )}
            {statement.rows.map((row) => {
              const href = row.transactionId
                ? `#txn-${row.transactionId}`
                : row.paymentId
                  ? `#payment-${row.paymentId}`
                  : row.refundId
                    ? `#refund-${row.refundId}`
                    : null;
              return (
                <tr
                  key={row.id}
                  id={row.id}
                  className="group border-b border-line/70 last:border-0 hover:bg-pine-50/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-muted">
                    {formatDate(row.at.slice(0, 10))}
                  </td>
                  <td className="max-w-[340px] px-4 py-3">
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          "mt-[5px] h-1.5 w-1.5 shrink-0 rounded-full",
                          row.type === "payment"
                            ? "bg-success"
                            : row.type === "refund"
                              ? "bg-blue"
                              : row.type === "credit"
                                ? "bg-amber"
                                : "bg-pine",
                        )}
                      />
                      <div>
                        <div className="font-medium text-ink">
                          {href ? (
                            <Link href={href} className="hover:text-pine hover:underline underline-offset-2">
                              {row.description}
                            </Link>
                          ) : (
                            row.description
                          )}
                        </div>
                        <div className="mt-0.5 text-[10.5px] uppercase tracking-[0.06em] text-muted/70">
                          {row.type === "charge"
                            ? "Charge"
                            : row.type === "credit"
                              ? "Credit"
                              : row.type === "payment"
                                ? "Payment"
                                : "Refund"}{" "}
                          · {row.detail}
                          {!compact && row.calculation ? " · calculation attached" : ""}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="mono whitespace-nowrap px-4 py-3 text-right text-ink">
                    {row.chargeCents !== null && row.chargeCents !== 0
                      ? formatMoney(row.chargeCents, { showSign: row.chargeCents < 0 })
                      : "—"}
                  </td>
                  <td className="mono whitespace-nowrap px-4 py-3 text-right text-success">
                    {row.paymentCents !== null ? `−${formatMoney(row.paymentCents)}` : "—"}
                  </td>
                  <td className="mono whitespace-nowrap px-4 py-3 text-right text-blue">
                    {row.refundCents !== null ? `+${formatMoney(row.refundCents)}` : "—"}
                  </td>
                  <td className="mono whitespace-nowrap px-4 py-3 text-right font-semibold text-ink">
                    {formatMoney(row.balanceCents)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line bg-paper/70">
              <td colSpan={2} className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Net totals
              </td>
              <td className="mono px-4 py-3 text-right font-semibold">
                {formatMoney(statement.totalChargesCents)}
              </td>
              <td className="mono px-4 py-3 text-right font-semibold text-success">
                {formatMoney(statement.totalPaymentsCents)}
              </td>
              <td className="mono px-4 py-3 text-right font-semibold text-blue">
                {formatMoney(statement.totalRefundsCents)}
              </td>
              <td className="mono px-4 py-3 text-right font-bold text-ink">
                {formatMoney(statement.balanceCents)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {statement.pendingPaymentsCents > 0 && (
        <div className="border-t border-amber/20 bg-amber-100/40 px-4 py-2.5 text-[11px] text-amber-600">
          {formatMoney(statement.pendingPaymentsCents)} is pending with the payment provider and is not
          reflected in the balance until it succeeds.
        </div>
      )}
    </div>
  );
}

const txnMeta = {
  issue: { label: "Policy issued", icon: FilePlus2, tone: "bg-pine-100 text-pine" },
  endorsement: { label: "Coverage added", icon: ShieldPlus, tone: "bg-blue-100 text-blue" },
  correction: { label: "Correction", icon: PencilLine, tone: "bg-amber-100 text-amber-600" },
  cancellation: { label: "Cancellation", icon: XCircle, tone: "bg-danger-100 text-danger" },
} as const;

export function ActivityTimeline({
  transactions,
  className,
  showCalculation = true,
}: {
  transactions: TransactionView[];
  className?: string;
  showCalculation?: boolean;
}) {
  return (
    <div className={cn("space-y-3", className)}>
      {transactions.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-[12px] text-muted">
          No policy activity yet.
        </div>
      )}
      {transactions.map((txn) => {
        const meta = txnMeta[txn.type];
        const Icon = meta.icon;
        return (
          <div
            key={txn.id}
            id={`txn-${txn.id}`}
            className="scroll-mt-24 rounded-2xl border border-line bg-paper-2 p-4"
          >
            <div className="flex items-start gap-3">
              <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.tone)}>
                <Icon size={15} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[13px] font-semibold text-ink">{meta.label}</span>
                  <span className="text-[11px] text-muted">· {formatDate(txn.createdAt.slice(0, 10))}</span>
                  <span className="text-[11px] text-muted">· effective {formatDate(txn.effectiveDate)}</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-5 text-muted">{txn.summary}</p>
                <div className="mt-1 text-[10.5px] text-muted/65">
                  {txn.actorName ? `By ${txn.actorName}` : "Recorded by broker"} ·{" "}
                  {formatDateTime(txn.createdAt)}
                </div>

                {txn.charges.length > 0 && (
                  <div className="mt-3 space-y-1.5">
                    {txn.charges.map((charge) => (
                      <div
                        key={charge.id}
                        id={`charge-${charge.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 py-2 text-[11.5px]"
                      >
                        <span className="text-muted">{charge.description}</span>
                        <span className="mono font-semibold text-ink">
                          {formatMoney(charge.amountCents, { showSign: charge.amountCents > 0 })} ·{" "}
                          <span className="text-[10px] font-normal text-muted">
                            {charge.isCredit
                              ? "credit"
                              : charge.openCents === 0
                                ? "paid"
                                : `${formatMoney(charge.openCents)} open`}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {showCalculation && <CalculationPanel calculation={txn.calculation} />}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CoverageCard({ detail }: { detail: PolicyDetail }) {
  const { policy, customer } = detail;
  const industry = getIndustry(customer.industryCode);
  const limit = getLimit(policy.limitCode);
  return (
    <div className="card overflow-hidden">
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-600">
            Commercial general liability
          </div>
          <div className="mt-1 font-serif text-[21px] font-semibold text-ink">
            {policy.productCode} · {limit.label}
          </div>
        </div>
        <StatusPill status={policy.status} />
      </div>
      <div className="grid gap-0 sm:grid-cols-2">
        <div className="border-b border-line px-5 py-4 sm:border-b-0 sm:border-r">
          <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
            Base coverage
          </div>
          <dl className="mt-2 space-y-1 text-[12px]">
            <InfoRow label="Insured" value={customer.name} />
            <InfoRow label="Industry" value={industry.label} />
            <InfoRow label="Term" value={`${formatDate(policy.startDate)} – ${formatDate(policy.endDate)}`} />
            <InfoRow label="Deductible" value={formatMoney(policy.deductibleCents)} />
            <InfoRow label="Annual premium" value={formatMoney(policy.baseAnnualPremiumCents)} />
            <InfoRow label="Term premium" value={formatMoney(policy.termPremiumCents)} />
          </dl>
        </div>
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              Add-on coverage
            </div>
            <span className="text-[10px] uppercase tracking-[0.08em] text-muted/60">
              {detail.coverages.length} active
            </span>
          </div>
          {detail.coverages.length === 0 ? (
            <p className="mt-4 text-[12px] leading-5 text-muted">
              No add-on coverage. The broker can add cyber, liquor, equipment breakdown, or hired
              &amp; non-owned auto coverage mid-term.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {detail.coverages.map((coverage) => (
                <div key={coverage.id} className="rounded-xl border border-line bg-white px-3 py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[12.5px] font-semibold text-ink">{coverage.name}</div>
                      <div className="mt-0.5 text-[10.5px] text-muted">
                        Effective {formatDate(coverage.effectiveDate)} · through{" "}
                        {formatDate(policy.endDate)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="mono text-[12.5px] font-semibold text-ink">
                        {formatMoney(coverage.billedCents)}
                      </div>
                      <div className="text-[10px] text-muted">
                        {coverage.openCents > 0 ? `${formatMoney(coverage.openCents)} open` : "paid"}
                      </div>
                    </div>
                  </div>
                  {coverage.originalEffectiveDate !== coverage.effectiveDate && (
                    <div className="mt-2 rounded-md bg-amber-100/60 px-2 py-1 text-[10px] text-amber-600">
                      Corrected from {formatDate(coverage.originalEffectiveDate)}
                    </div>
                  )}
                  <div className="mt-1.5 text-[10px] text-muted/70">
                    Annual rate {formatMoney(coverage.annualPremiumCents)} · prorated to term end
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function PolicyFacts({ detail }: { detail: PolicyDetail }) {
  const { policy, customer } = detail;
  const industry = getIndustry(customer.industryCode);
  const band = getRevenueBand(customer.annualRevenueCents);
  const limit = getLimit(policy.limitCode);
  return (
    <div className="card p-5">
      <SectionHeading title="Policy facts" subtitle="Underwriting and account context" />
      <dl className="mt-3">
        <InfoRow label="Policy number" value={<span className="mono">{policy.policyNumber}</span>} />
        <InfoRow label="Status" value={<StatusPill status={policy.status} />} />
        <InfoRow label="Insured" value={customer.name} />
        <InfoRow label="Contact" value={customer.contactName} />
        <InfoRow label="Industry" value={industry.label} />
        <InfoRow
          label="Annual revenue"
          value={`${formatMoney(customer.annualRevenueCents)} · ${band.label} band`}
        />
        <InfoRow label="Limits" value={limit.label} />
        <InfoRow label="Deductible" value={formatMoney(policy.deductibleCents)} />
        <InfoRow label="Policy term" value={`${formatDate(policy.startDate)} – ${formatDate(policy.endDate)}`} />
        {policy.status === "cancelled" && (
          <>
            <InfoRow label="Cancellation effective" value={formatDate(policy.cancellationDate ?? "")} />
            <InfoRow label="Reason" value={policy.cancellationReason ?? "—"} />
          </>
        )}
        <InfoRow label="Created" value={formatDate(policy.createdAt.slice(0, 10))} />
      </dl>
      <div className="mt-3 rounded-xl bg-paper px-3 py-2.5 text-[10.5px] leading-4 text-muted">
        Address: {customer.addressLine1}, {customer.city}, {customer.state} {customer.postalCode}
        <br />
        Billing email: {customer.email}
      </div>
    </div>
  );
}

export function PaymentHistory({
  payments,
  hrefFor,
  className,
  compact = false,
}: {
  payments: PaymentView[];
  hrefFor?: (paymentId: string) => string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {payments.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-muted">
          No payment attempts yet.
        </div>
      )}
      {payments.map((payment) => {
        const content = (
          <div
            id={`payment-${payment.id}`}
            className="scroll-mt-24 rounded-xl border border-line bg-paper-2 px-3.5 py-3 transition-colors hover:border-pine/30"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div
                  className={cn(
                    "mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg",
                    payment.status === "succeeded"
                      ? "bg-success-100 text-success"
                      : payment.status === "pending"
                        ? "bg-amber-100 text-amber-600"
                        : "bg-danger-100 text-danger",
                  )}
                >
                  {payment.status === "succeeded" ? (
                    <CircleDollarSign size={14} />
                  ) : payment.status === "pending" ? (
                    <RefreshCcw size={14} />
                  ) : (
                    <XCircle size={14} />
                  )}
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold text-ink">
                    {formatMoney(payment.amountCents)} ·{" "}
                    {payment.provider === "flutterwave" ? "Flutterwave sandbox" : payment.provider === "demo" ? "Demo" : payment.provider}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-muted">
                    {payment.status === "succeeded"
                      ? `Succeeded ${payment.completedAt ? formatDateTime(payment.completedAt) : ""}`
                      : payment.status === "pending"
                        ? `Started ${formatDateTime(payment.createdAt)}`
                        : `Failed ${payment.completedAt ? formatDateTime(payment.completedAt) : ""}`}
                    {!compact && ` · ${payment.id}`}
                  </div>
                  {payment.failureMessage && (
                    <div className="mt-1 text-[10.5px] text-danger">{payment.failureMessage}</div>
                  )}
                  {payment.appliedTo.length > 0 && !compact && (
                    <div className="mt-1.5 text-[10px] leading-4 text-muted/75">
                      Applied to:{" "}
                      {payment.appliedTo
                        .map((allocation) => `${formatMoney(allocation.amountCents)} ${allocation.description}`)
                        .join("; ")}
                    </div>
                  )}
                </div>
              </div>
              <StatusPill status={payment.status} />
            </div>
          </div>
        );
        return hrefFor ? (
          <Link key={payment.id} href={hrefFor(payment.id)} className="block">
            {content}
          </Link>
        ) : (
          <div key={payment.id}>{content}</div>
        );
      })}
    </div>
  );
}

export function RefundHistory({
  refunds,
  className,
}: {
  refunds: RefundView[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {refunds.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-muted">
          No refunds issued.
        </div>
      )}
      {refunds.map((refund) => (
        <div
          key={refund.id}
          id={`refund-${refund.id}`}
          className="scroll-mt-24 rounded-xl border border-line bg-paper-2 px-3.5 py-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[12.5px] font-semibold text-ink">
                Refund {formatMoney(refund.amountCents)}
              </div>
              <div className="mt-0.5 text-[10.5px] text-muted">
                {refund.provider === "flutterwave"
                  ? "Flutterwave sandbox refund"
                  : refund.provider === "flutterwave+demo"
                    ? "Flutterwave sandbox + demo refund"
                    : "Demo refund"}
                {refund.providerRef?.includes("demo_flw_") ? " · simulated fallback" : ""} ·{" "}
                {refund.completedAt ? formatDateTime(refund.completedAt) : formatDateTime(refund.createdAt)}
              </div>
              <div className="mt-1 text-[10.5px] leading-4 text-muted/75">{refund.reason}</div>
            </div>
            <StatusPill status={refund.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmailList({ emails, className }: { emails: EmailRow[]; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {emails.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-muted">
          No customer messages yet.
        </div>
      )}
      {emails.map((email) => (
        <Link
          key={email.id}
          href={`/emails/${email.id}`}
          className="flex items-start gap-2.5 rounded-xl border border-line bg-paper-2 px-3.5 py-2.5 transition-colors hover:border-pine/30"
        >
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-paper text-muted">
            <Mail size={13} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] font-medium text-ink">{email.subject}</div>
            <div className="mt-0.5 text-[10.5px] text-muted">
              {email.status === "sent" ? "Sent" : email.status === "simulated" ? "Simulated" : "Failed"} ·{" "}
              {formatDateTime(email.createdAt)}
              {email.error ? ` · ${email.error}` : ""}
            </div>
          </div>
          <StatusPill status={email.status} />
        </Link>
      ))}
    </div>
  );
}
