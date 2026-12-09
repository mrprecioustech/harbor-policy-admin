import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  FileText,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getPolicyDetail, getPolicySummaries } from "@/lib/policy-service";
import { getLimit } from "@/lib/calc";
import { formatDate, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge, ButtonLink, PageHeader, StatCard, StatusPill } from "@/components/ui";
import { PortalPayButton } from "@/components/portal-pay-button";

export default async function PortalHome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const allSummaries = await getPolicySummaries();
  const summaries =
    user.role === "broker"
      ? allSummaries
      : allSummaries.filter((summary) => summary.customer.id === user.customerId);
  if (summaries.length === 0) {
    return (
      <div className="card p-10 text-center">
        <h1 className="font-serif text-[28px] font-semibold text-ink">No policies yet</h1>
        <p className="mt-2 text-[13px] text-muted">
          Your broker has not linked a policy to this account.
        </p>
      </div>
    );
  }

  const details = await Promise.all(summaries.map((summary) => getPolicyDetail(summary.policy.id)));
  const validDetails = details.filter((detail): detail is NonNullable<typeof detail> => Boolean(detail));
  const primary = validDetails.find((detail) => detail.policy.status === "active") ?? validDetails[0];
  const firstName = primary.customer.contactName.split(" ")[0];
  const totalDue = summaries.reduce((sum, summary) => sum + summary.balanceDueCents, 0);
  const pendingPayment = primary.payments.find((payment) => payment.status === "pending");
  const limit = getLimit(primary.policy.limitCode);
  const activeCount = summaries.filter((summary) => summary.policy.status === "active").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${formatDate(todayISO(), { weekday: "long" })} · policyholder view`}
        title={user.role === "broker" ? "Policyholder portal preview" : `Hello, ${firstName}.`}
        subtitle={
          user.role === "broker"
            ? "This is the customer-facing view. Use the broker workspace to service the policy."
            : "Here is your coverage, what you owe, and every payment or refund on your account."
        }
        actions={
          user.role === "broker" ? (
            <ButtonLink href={`/broker/policies/${primary.policy.id}`} variant="secondary">
              <ArrowRight size={14} /> Open in broker workspace
            </ButtonLink>
          ) : primary.statement.balanceDueCents > 0 ? (
            <Badge tone="amber" dot>
              {formatMoney(primary.statement.balanceDueCents)} due
            </Badge>
          ) : primary.statement.creditCents > 0 ? (
            <Badge tone="blue" dot>
              Refund pending
            </Badge>
          ) : (
            <Badge tone="green" dot>
              Paid in full
            </Badge>
          )
        }
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Active policies" value={activeCount} detail={`${summaries.length} total on your account`} />
        <StatCard
          label="Amount due"
          value={formatMoney(totalDue)}
          detail={pendingPayment ? "A payment is pending" : totalDue > 0 ? "Ready to pay online" : "Nothing due right now"}
          tone={totalDue > 0 ? "warn" : "default"}
        />
        <StatCard
          label="Coverage in force"
          value={formatMoney(primary.policy.termPremiumCents)}
          detail={`${limit.label} · ${formatDate(primary.policy.startDate)} – ${formatDate(primary.policy.endDate)}`}
        />
      </div>

      <div className="card overflow-hidden">
        <div className="grid lg:grid-cols-[1.35fr_0.65fr]">
          <div className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-600">
                  Commercial general liability
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-[26px] font-semibold text-ink">{primary.customer.name}</h2>
                  <StatusPill status={primary.policy.status} />
                </div>
                <div className="mt-1 text-[11px] text-muted">
                  Policy <span className="mono font-semibold text-pine">{primary.policy.policyNumber}</span> ·{" "}
                  {formatDate(primary.policy.startDate)} – {formatDate(primary.policy.endDate)}
                </div>
              </div>
              <Badge tone="sand">{primary.policy.productCode} · {limit.label}</Badge>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
                <div className="text-[10px] uppercase tracking-[0.08em] text-muted">What&apos;s covered</div>
                <div className="mt-1 text-[13px] font-semibold text-ink">{limit.label}</div>
                <div className="mt-1 text-[10.5px] leading-4 text-muted">
                  General liability for {primary.customer.name} at {primary.customer.city}, {primary.customer.state}.
                  Deductible {formatMoney(primary.policy.deductibleCents)}.
                </div>
              </div>
              <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
                <div className="text-[10px] uppercase tracking-[0.08em] text-muted">Add-on coverage</div>
                {primary.coverages.length === 0 ? (
                  <div className="mt-1 text-[13px] font-semibold text-ink">None</div>
                ) : (
                  <div className="mt-1 space-y-1">
                    {primary.coverages.map((coverage) => (
                      <div key={coverage.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-ink">{coverage.name}</span>
                        <span className="mono text-muted">{formatMoney(coverage.billedCents)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-1 text-[10px] text-muted">Prorated from the effective date</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/portal/policies/${primary.policy.id}`} className="btn-secondary">
                <FileText size={14} /> View full coverage & statement
              </Link>
              <Link href={`/portal/policies/${primary.policy.id}#activity`} className="btn-ghost">
                <MessageSquare size={14} /> Explain a charge
              </Link>
            </div>
          </div>

          <div className="border-t border-line bg-pine p-5 text-paper lg:border-l lg:border-t-0 sm:p-6">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-pine-100/60">
              {primary.statement.balanceDueCents > 0
                ? "Amount due"
                : primary.statement.creditCents > 0
                  ? "Credit on account"
                  : "Balance clear"}
            </div>
            <div className="mt-2 font-serif text-[44px] font-semibold leading-none">
              {formatMoney(
                primary.statement.balanceDueCents > 0
                  ? primary.statement.balanceDueCents
                  : primary.statement.creditCents > 0
                    ? primary.statement.creditCents
                    : 0,
              )}
            </div>
            <div className="mt-2 text-[11px] leading-5 text-pine-100/65">
              {primary.statement.pendingPaymentsCents > 0
                ? `${formatMoney(primary.statement.pendingPaymentsCents)} is pending with the payment provider.`
                : primary.statement.balanceDueCents > 0
                  ? "Pay securely with the test card. No real money moves."
                  : primary.statement.creditCents > 0
                    ? "Your broker will process the refund to the original payment method."
                    : "Everything on this policy is paid and reconciled."}
            </div>
            <div className="mt-4">
              {primary.statement.balanceDueCents > 0 ? (
                <PortalPayButton
                  policyId={primary.policy.id}
                  amountCents={primary.statement.balanceDueCents}
                  pendingPaymentId={pendingPayment?.id ?? null}
                />
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2.5 text-[11px] text-pine-100/75">
                  <CheckCircle2 size={14} className="text-amber" />
                  {primary.statement.creditCents > 0 ? "Refund pending broker action" : "No payment needed"}
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[9.5px] uppercase tracking-[0.08em] text-pine-100/40">
              <ShieldCheck size={11} /> USD · test mode · fictional data
            </div>
          </div>
        </div>
      </div>

      {validDetails.length > 1 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[18px] font-semibold text-ink">Other policies</h2>
            <span className="text-[10px] uppercase tracking-[0.08em] text-muted">{validDetails.length - 1} more</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {validDetails
              .filter((detail) => detail.policy.id !== primary.policy.id)
              .map((detail) => {
                const pending = detail.payments.find((payment) => payment.status === "pending");
                return (
                  <div key={detail.policy.id} className="card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[13px] font-semibold text-ink">{detail.customer.name}</div>
                        <div className="mt-0.5 text-[10.5px] text-muted">
                          <span className="mono">{detail.policy.policyNumber}</span> ·{" "}
                          {formatDate(detail.policy.startDate)} – {formatDate(detail.policy.endDate)}
                        </div>
                      </div>
                      <StatusPill status={detail.policy.status} />
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-paper px-3 py-2 text-[11px]">
                      <span className="text-muted">
                        {detail.statement.balanceDueCents > 0
                          ? `${formatMoney(detail.statement.balanceDueCents)} due`
                          : detail.statement.creditCents > 0
                            ? `${formatMoney(detail.statement.creditCents)} credit`
                            : "Balance clear"}
                      </span>
                      <Link href={`/portal/policies/${detail.policy.id}`} className="inline-flex items-center gap-1 font-semibold text-pine">
                        View <ChevronRight size={12} />
                      </Link>
                    </div>
                    {detail.statement.balanceDueCents > 0 && (
                      <div className="mt-2">
                        <PortalPayButton
                          policyId={detail.policy.id}
                          amountCents={detail.statement.balanceDueCents}
                          pendingPaymentId={pending?.id ?? null}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Link href={`/portal/policies/${primary.policy.id}#statement`} className="card flex items-start gap-3 p-4 hover:border-pine/30">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-pine-100 text-pine">
            <CalendarDays size={14} />
          </div>
          <div>
            <div className="text-[12px] font-semibold text-ink">Understand your statement</div>
            <div className="mt-0.5 text-[10.5px] leading-4 text-muted">Every charge and payment line is linked to its source.</div>
          </div>
        </Link>
        <Link href={`/portal/policies/${primary.policy.id}#activity`} className="card flex items-start gap-3 p-4 hover:border-pine/30">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
            <FileText size={14} />
          </div>
          <div>
            <div className="text-[12px] font-semibold text-ink">See how a charge was calculated</div>
            <div className="mt-0.5 text-[10.5px] leading-4 text-muted">Open the calculation on any policy action.</div>
          </div>
        </Link>
        <Link href={`/portal/policies/${primary.policy.id}#messages`} className="card flex items-start gap-3 p-4 hover:border-pine/30">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue">
            <MessageSquare size={14} />
          </div>
          <div>
            <div className="text-[12px] font-semibold text-ink">Messages from your broker</div>
            <div className="mt-0.5 text-[10.5px] leading-4 text-muted">Receipts, endorsement updates, and corrections.</div>
          </div>
        </Link>
      </div>
    </div>
  );
}
