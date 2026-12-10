import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  CircleDollarSign,
  ExternalLink,
  MessageSquare,
  ReceiptText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getPolicyDetail } from "@/lib/policy-service";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getEmailStatus, getFlutterwaveStatus } from "@/lib/integrations";
import {
  Badge,
  ButtonLink,
  InfoRow,
  PageHeader,
  SectionHeading,
  StatusPill,
} from "@/components/ui";
import { BrokerPolicyActions } from "@/components/broker-actions";
import {
  ActivityTimeline,
  CoverageCard,
  EmailList,
  PaymentHistory,
  PolicyFacts,
  RefundHistory,
  StatementTable,
} from "@/components/policy-ui";

export default async function BrokerPolicyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ issued?: string }>;
}) {
  await requireBroker();
  const { id } = await params;
  const query = await searchParams;
  const detail = await getPolicyDetail(id);
  if (!detail) notFound();

  const { policy, customer, statement } = detail;
  const flutterwave = getFlutterwaveStatus();
  const email = getEmailStatus();
  const paymentsReceivedCents = statement.totalPaymentsCents - statement.totalRefundsCents;
  const latestTxn = detail.transactions[0];
  const latestCorrectionCharge = [...detail.charges]
    .reverse()
    .find((charge) => charge.kind === "correction");
  const correctedCoverage = latestCorrectionCharge
    ? detail.coverages.find((coverage) => coverage.id === latestCorrectionCharge.coverageId)
    : null;
  const originalEndorsementCharge = correctedCoverage
    ? detail.charges.find(
        (charge) =>
          charge.coverageId === correctedCoverage.id &&
          (charge.kind === "endorsement" || charge.kind === "correction"),
      )
    : null;
  const coveragesForActions = detail.coverages.map((coverage) => ({
    id: coverage.id,
    code: coverage.code,
    name: coverage.name,
    effectiveDate: coverage.effectiveDate,
    annualPremiumCents: coverage.annualPremiumCents,
    charges: coverage.charges.map((charge) => ({ amountCents: charge.amountCents })),
  }));

  return (
    <div className="space-y-5">
      {query.issued === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-success/20 bg-success-100 px-4 py-2.5 text-[12px] text-success">
          <CheckCircle2 size={15} />
          Policy issued. The premium charge is now on the statement and ready to collect.
        </div>
      )}

      <div className="flex items-start gap-2 text-[11px] text-muted">
        <Link href="/broker/policies" className="inline-flex items-center gap-1 hover:text-pine">
          <ArrowLeft size={12} /> Policy book
        </Link>
        <span className="text-line-strong">/</span>
        <span className="mono">{policy.policyNumber}</span>
      </div>

      <PageHeader
        eyebrow={`${customer.name} · ${customer.city}, ${customer.state}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="mono text-[27px] tracking-[-0.02em] sm:text-[32px]">{policy.policyNumber}</span>
            <StatusPill status={policy.status} />
          </span>
        }
        subtitle={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{policy.productCode} · {formatDate(policy.startDate)} – {formatDate(policy.endDate)}</span>
            <span className="text-line-strong">·</span>
            <span>Term premium {formatMoney(policy.termPremiumCents)}</span>
            <span className="text-line-strong">·</span>
            <span>{detail.coverages.length} add-on coverage</span>
          </span>
        }
        actions={
          <>
            <ButtonLink href={`/portal/policies/${policy.id}`} variant="secondary" target="_blank">
              <ExternalLink size={14} /> Customer view
            </ButtonLink>
            <BrokerPolicyActions
              policyId={policy.id}
              policyNumber={policy.policyNumber}
              status={policy.status}
              startDate={policy.startDate}
              endDate={policy.endDate}
              balanceDueCents={statement.balanceDueCents}
              creditCents={statement.creditCents}
              pendingCents={statement.pendingPaymentsCents}
              paymentsReceivedCents={paymentsReceivedCents}
              coverages={coveragesForActions}
              charges={detail.charges.map((charge) => ({ kind: charge.kind, amountCents: charge.amountCents }))}
              cancellationDate={policy.cancellationDate}
            />
          </>
        }
      />

      <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-paper-2 p-1 text-[11px] font-semibold text-muted">
        {[
          ["coverage", "Coverage"],
          ["activity", "Activity & calculations"],
          ["statement", "Statement"],
          ["payments", "Payments & refunds"],
          ["messages", "Customer messages"],
        ].map(([anchor, label]) => (
          <a
            key={anchor}
            href={`#${anchor}`}
            className="rounded-lg px-3 py-2 transition-colors hover:bg-paper hover:text-pine"
          >
            {label}
          </a>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,0.78fr)]">
        <div className="min-w-0 space-y-5">
          <div id="coverage" className="scroll-mt-6">
            <CoverageCard detail={detail} />
          </div>

          <section id="activity" className="scroll-mt-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <SectionHeading
                title="Activity & calculations"
                subtitle="Actions are append-only. Each charge stores the calculation that produced it."
              />
              <span className="hidden text-[10px] uppercase tracking-[0.08em] text-muted sm:inline">
                {detail.transactions.length} actions
              </span>
            </div>
            <ActivityTimeline transactions={detail.transactions} />
          </section>

          <section id="statement" className="scroll-mt-6">
            <div className="mb-3 flex items-end justify-between gap-4">
              <SectionHeading
                title="Financial statement"
                subtitle="Charges, payments, and refunds in chronological order. Click a row to trace its source."
              />
              <a
                href={`/api/policies/${policy.id}/statement`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
              >
                <ReceiptText size={12} /> Export CSV
              </a>
            </div>
            <StatementTable statement={statement} />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-muted">
              <span>
                Balance = net charges − successful payments + refunds. Pending provider payments are
                excluded until confirmed.
              </span>
              <span className="mono">Balance {formatMoney(statement.balanceCents)}</span>
            </div>
          </section>

          <section id="payments" className="scroll-mt-6 grid gap-5 lg:grid-cols-2">
            <div>
              <div className="mb-3">
                <SectionHeading
                  title="Payment attempts"
                  subtitle="Pending, successful, and failed provider records"
                />
              </div>
              <PaymentHistory payments={detail.payments} />
            </div>
            <div>
              <div className="mb-3">
                <SectionHeading title="Refunds" subtitle="Separate records linked to cancellation" />
              </div>
              <RefundHistory refunds={detail.refunds} />
            </div>
          </section>

          <section id="messages" className="scroll-mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="mb-3">
                <SectionHeading
                  title="Customer messages"
                  subtitle={`${email.label} · every message is retained with its delivery status`}
                  action={
                    <Link href="/broker/integrations" className="text-[11px] font-semibold text-pine hover:underline">
                      Integration log
                    </Link>
                  }
                />
              </div>
              <EmailList emails={detail.emails} />
            </div>
            <div>
              <div className="mb-3">
                <SectionHeading title="Provider events" subtitle={flutterwave.label} />
              </div>
              <div className="space-y-2">
                {detail.events.length === 0 && (
                  <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[11px] text-muted">
                    No provider events for this policy yet.
                  </div>
                )}
                {detail.events.slice(0, 6).map((event) => (
                  <div key={event.id} className="rounded-xl border border-line bg-paper-2 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-ink">{event.eventType}</span>
                      <Badge tone={event.status === "failed" ? "red" : event.status === "simulated" ? "blue" : "green"}>
                        {event.status}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[10px] leading-4 text-muted">{event.summary}</div>
                    <div className="mt-0.5 text-[9.5px] text-muted/60">{formatDateTime(event.createdAt)}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <div className="card overflow-hidden">
            <div className="bg-pine px-5 py-5 text-paper">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-pine-100/60">
                  {statement.balanceDueCents > 0
                    ? "Amount due"
                    : statement.creditCents > 0
                      ? "Account credit"
                      : "Balance clear"}
                </span>
                <ShieldCheck size={15} className="text-amber" />
              </div>
              <div className="mt-2 font-serif text-[38px] font-semibold leading-none">
                {formatMoney(
                  statement.balanceDueCents > 0
                    ? statement.balanceDueCents
                    : statement.creditCents > 0
                      ? statement.creditCents
                      : 0,
                )}
              </div>
              <div className="mt-2 text-[11px] text-pine-100/65">
                {statement.pendingPaymentsCents > 0
                  ? `${formatMoney(statement.pendingPaymentsCents)} pending with provider`
                  : statement.creditCents > 0
                    ? "Refundable after cancellation"
                    : "Reconciled to the statement below"}
              </div>
            </div>
            <div className="px-5 py-3.5">
              <dl>
                <InfoRow label="Charges" value={formatMoney(statement.totalChargesCents)} />
                <InfoRow label="Payments" value={formatMoney(statement.totalPaymentsCents)} />
                <InfoRow label="Refunds" value={formatMoney(statement.totalRefundsCents)} />
                <InfoRow
                  label="Last action"
                  value={latestTxn ? `${latestTxn.type} · ${formatDate(latestTxn.createdAt.slice(0, 10))}` : "—"}
                />
              </dl>
              {latestTxn?.calculation && (
                <a
                  href={`#txn-${latestTxn.id}`}
                  className="mt-2 inline-flex items-center gap-1 text-[10.5px] font-semibold text-pine hover:underline"
                >
                  <Sparkles size={11} /> Trace latest calculation
                </a>
              )}
            </div>
          </div>

          <PolicyFacts detail={detail} />

          <div className="card p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <CircleDollarSign size={13} /> Money trail
            </div>
            <div className="mt-2 space-y-2 text-[10.5px] leading-4 text-muted">
              {latestCorrectionCharge && correctedCoverage ? (
                <p>
                  Original endorsement{" "}
                  <span className="mono text-ink">
                    {formatMoney(originalEndorsementCharge?.amountCents ?? 0)}
                  </span>{" "}
                  was posted on{" "}
                  {formatDate(
                    (originalEndorsementCharge?.createdAt ?? latestCorrectionCharge.createdAt).slice(0, 10),
                  )}{" "}
                  and paid. The correction on{" "}
                  {formatDate(latestCorrectionCharge.createdAt.slice(0, 10))} added{" "}
                  <span className="mono text-ink">
                    {formatMoney(latestCorrectionCharge.amountCents, { showSign: true })}
                  </span>{" "}
                  without changing the original.
                </p>
              ) : (
                <p>
                  Every premium charge is linked to the action that created it. Add coverage or correct a
                  date to create a new, separately traceable ledger line.
                </p>
              )}
              <p>
                Each line links to its transaction and stored calculation. Payments link to a provider
                record and applied charges.
              </p>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted/70">
              <MessageSquare size={11} /> {detail.emails.length} customer messages
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-paper-2 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Role view</div>
            <p className="mt-1.5 text-[11px] leading-5 text-muted">
              Open the customer view to see the exact policy, statement, and correction explanation a
              policyholder gets — without the broker controls.
            </p>
            <Link
              href={`/portal/policies/${policy.id}`}
              target="_blank"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
            >
              Open customer portal <ArrowUpRight size={12} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
