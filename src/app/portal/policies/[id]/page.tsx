import Link from "next/link";
import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Download,
  Info,
  Mail,
  ReceiptText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPolicy, getPolicyDetail } from "@/lib/policy-service";
import { getIndustry, getLimit } from "@/lib/calc";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge, cn, InfoRow, PageHeader, SectionHeading, StatusPill } from "@/components/ui";
import { PortalPayButton } from "@/components/portal-pay-button";
import {
  ActivityTimeline,
  EmailList,
  PaymentHistory,
  RefundHistory,
  StatementTable,
} from "@/components/policy-ui";

export default async function PortalPolicyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const detail = await getPolicyDetail(id);
  if (!detail) notFound();
  if (!canAccessPolicy(user, detail.customer.id)) notFound();

  const { policy, customer, statement } = detail;
  const limit = getLimit(policy.limitCode);
  const industry = getIndustry(customer.industryCode);
  const pendingPayment = detail.payments.find((payment) => payment.status === "pending");
  const latestTxn = detail.transactions[0];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href="/portal" className="inline-flex items-center gap-1 hover:text-pine">
          <ArrowLeft size={12} /> My coverage
        </Link>
        <span className="text-line-strong">/</span>
        <span className="mono">{policy.policyNumber}</span>
      </div>

      <PageHeader
        eyebrow={`${customer.name} · ${formatDate(policy.startDate)} – ${formatDate(policy.endDate)}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Your {policy.productCode} policy
            <StatusPill status={policy.status} />
          </span>
        }
        subtitle={`Policy ${policy.policyNumber} · ${limit.label} · ${industry.label}`}
        actions={
          <a href={`/api/policies/${policy.id}/statement`} className="btn-secondary">
            <Download size={14} /> Download statement
          </a>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.75fr]">
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card px-4 py-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Amount due</div>
              <div className="mt-1.5 font-serif text-[26px] font-semibold text-ink">
                {formatMoney(statement.balanceDueCents)}
              </div>
              <div className="mt-1 text-[10px] text-muted">
                {pendingPayment ? "Payment pending" : statement.balanceDueCents > 0 ? "Ready to pay" : "Nothing due"}
              </div>
            </div>
            <div className="card px-4 py-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Paid to date</div>
              <div className="mt-1.5 font-serif text-[26px] font-semibold text-ink">
                {formatMoney(statement.totalPaymentsCents)}
              </div>
              <div className="mt-1 text-[10px] text-muted">Successful payments</div>
            </div>
            <div className="card px-4 py-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Refunds</div>
              <div className="mt-1.5 font-serif text-[26px] font-semibold text-ink">
                {formatMoney(statement.totalRefundsCents)}
              </div>
              <div className="mt-1 text-[10px] text-muted">
                {statement.creditCents > 0 ? `${formatMoney(statement.creditCents)} credit pending` : "Issued to original method"}
              </div>
            </div>
          </div>

          <div className="card p-5">
            <SectionHeading
              title="What you're covered for"
              subtitle="The coverage in force and the premium attached to it"
              action={<Badge tone="sand">{limit.label}</Badge>}
            />
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <dl>
                  <InfoRow label="Insured" value={customer.name} />
                  <InfoRow label="Policy term" value={`${formatDate(policy.startDate)} – ${formatDate(policy.endDate)}`} />
                  <InfoRow label="Deductible" value={formatMoney(policy.deductibleCents)} />
                  <InfoRow label="Base term premium" value={formatMoney(policy.termPremiumCents)} />
                </dl>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Add-on coverage</div>
                {detail.coverages.length === 0 ? (
                  <p className="mt-2 text-[12px] leading-5 text-muted">No add-on coverage is active on this policy.</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {detail.coverages.map((coverage) => (
                      <div key={coverage.id} className="rounded-xl border border-line bg-paper px-3 py-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[12px] font-semibold text-ink">{coverage.name}</div>
                            <div className="mt-0.5 text-[10.5px] text-muted">
                              Effective {formatDate(coverage.effectiveDate)} · billed{" "}
                              {formatMoney(coverage.billedCents)}
                              {coverage.openCents > 0
                                ? ` · ${formatMoney(coverage.openCents)} open`
                                : " · paid"}
                            </div>
                          </div>
                          <span className="mono text-[11px] font-semibold text-pine">{formatMoney(coverage.annualPremiumCents)}/yr</span>
                        </div>
                        {coverage.originalEffectiveDate !== coverage.effectiveDate && (
                          <div className="mt-1.5 rounded-md bg-amber-100/60 px-2 py-1 text-[10px] text-amber-600">
                            Broker corrected the effective date from {formatDate(coverage.originalEffectiveDate)}.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <section id="activity" className="scroll-mt-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <SectionHeading
                title="Coverage history"
                subtitle="Every change is dated and shows the math behind the amount"
              />
              {latestTxn?.calculation && (
                <span className="hidden items-center gap-1 text-[10px] text-muted sm:flex">
                  <Sparkles size={11} /> Calculations included
                </span>
              )}
            </div>
            <ActivityTimeline transactions={detail.transactions} />
          </section>

          <section id="statement" className="scroll-mt-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <SectionHeading
                title="Your statement"
                subtitle="Charges, payments, and refunds in one running balance"
              />
              <a
                href={`/api/policies/${policy.id}/statement`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
              >
                <ReceiptText size={12} /> CSV
              </a>
            </div>
            <StatementTable statement={statement} />
          </section>

          <section id="payments" className="scroll-mt-6 grid gap-5 lg:grid-cols-2">
            <div>
              <SectionHeading title="Payments" subtitle="Every attempt, including failures" />
              <div className="mt-3">
                <PaymentHistory
                  payments={detail.payments}
                  hrefFor={(paymentId) => `/portal/payments/${paymentId}`}
                />
              </div>
            </div>
            <div>
              <SectionHeading title="Refunds" subtitle="Any money returned to you" />
              <div className="mt-3">
                <RefundHistory refunds={detail.refunds} />
              </div>
            </div>
          </section>

          <section id="messages" className="scroll-mt-6">
            <SectionHeading title="Messages" subtitle="Receipts and coverage updates from your broker" />
            <div className="mt-3">
              <EmailList emails={detail.emails} />
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <div className="card overflow-hidden">
            <div className={cn("px-5 py-5 text-paper", policy.status === "cancelled" ? "bg-[#4c5551]" : "bg-pine")}>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-pine-100/60">
                  {statement.balanceDueCents > 0
                    ? "Amount due"
                    : statement.creditCents > 0
                      ? "Credit on account"
                      : "Balance clear"}
                </span>
                <ShieldCheck size={15} className="text-amber" />
              </div>
              <div className="mt-2 font-serif text-[40px] font-semibold leading-none">
                {formatMoney(
                  statement.balanceDueCents > 0 ? statement.balanceDueCents : statement.creditCents,
                )}
              </div>
              <div className="mt-2 text-[11px] leading-5 text-pine-100/65">
                {pendingPayment
                  ? "A payment is being confirmed by the provider."
                  : statement.balanceDueCents > 0
                    ? "Use the test card to pay. No real charge is made."
                    : statement.creditCents > 0
                      ? "Your broker will send this back to the original payment method."
                      : "Everything is paid and reconciled."}
              </div>
              {statement.balanceDueCents > 0 && (
                <div className="mt-4">
                  <PortalPayButton
                    policyId={policy.id}
                    amountCents={statement.balanceDueCents}
                    pendingPaymentId={pendingPayment?.id ?? null}
                  />
                </div>
              )}
              {statement.creditCents > 0 && detail.refunds.length === 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-[10.5px] leading-4 text-pine-100/70">
                  <Clock3 size={13} className="mt-0.5 shrink-0 text-amber" />
                  Refund is pending broker action. You will see a separate refund record once processed.
                </div>
              )}
            </div>
            <div className="px-5 py-3">
              <dl>
                <InfoRow label="Charges" value={formatMoney(statement.totalChargesCents)} />
                <InfoRow label="Payments" value={formatMoney(statement.totalPaymentsCents)} />
                <InfoRow label="Refunds" value={formatMoney(statement.totalRefundsCents)} />
              </dl>
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <Info size={13} /> If you see a correction
            </div>
            <p className="mt-2 text-[11px] leading-5 text-muted">
              A correction does not erase the original charge. You will see the original line, the
              broker&apos;s correction, and the revised amount due — each with its own calculation.
            </p>
            {latestTxn?.type === "correction" && (
              <Link
                href={`#txn-${latestTxn.id}`}
                className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold text-pine hover:underline"
              >
                See the latest correction <Sparkles size={11} />
              </Link>
            )}
          </div>

          <div className="card p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <Mail size={13} /> Questions?
            </div>
            <p className="mt-2 text-[11px] leading-5 text-muted">
              Contact your broker, Alex Morgan, at Harbor Brokerage. This is a fictional work-trial
              environment and no real coverage is in force.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted/70">
              <CheckCircle2 size={11} className="text-success" />
              Fictional customer data · USD · test mode
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
