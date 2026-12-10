import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  FilePlus2,
  PencilLine,
  Plus,
  ShieldCheck,
  ShieldPlus,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getDashboardData } from "@/lib/policy-service";
import { formatDate, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getEmailStatus, getFlutterwaveStatus } from "@/lib/integrations";
import { Badge, ButtonLink, PageHeader, StatCard, StatusPill } from "@/components/ui";
import { PolicyTable } from "@/components/policy-table";
import { cn } from "@/components/ui";

const txnIcon = {
  issue: FilePlus2,
  endorsement: ShieldPlus,
  correction: PencilLine,
  cancellation: XCircle,
} as const;

const txnLabel = {
  issue: "Policy issued",
  endorsement: "Coverage added",
  correction: "Correction posted",
  cancellation: "Policy cancelled",
} as const;

export default async function BrokerDashboard() {
  const user = await requireBroker();
  const data = await getDashboardData();
  const flutterwave = getFlutterwaveStatus();
  const email = getEmailStatus();
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${formatDate(todayISO(), { weekday: "long" })} · work trial`}
        title={`Welcome back, ${firstName}.`}
        subtitle="Issue and service commercial policies, follow every dollar, and keep both sides of the transaction in view."
        actions={
          <>
            <ButtonLink href="/broker/integrations" variant="secondary">
              Sandbox status
            </ButtonLink>
            <ButtonLink href="/broker/policies/new">
              <Plus size={15} /> New policy
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active policies"
          value={data.activePolicies}
          detail={`${data.cancelledPolicies} cancelled · ${data.summaries.length} total`}
        />
        <StatCard
          label="Premium in force"
          value={formatMoney(data.premiumInForceCents)}
          detail="Term premium on active policies"
          tone="accent"
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(data.outstandingCents)}
          detail={data.pendingPaymentCount > 0 ? `${data.pendingPaymentCount} payment pending` : "No pending payments"}
          tone={data.outstandingCents > 0 ? "warn" : "default"}
        />
        <StatCard
          label="Sandbox integrations"
          value={`${(flutterwave.configured ? 1 : 0) + (email.configured ? 1 : 0)} of 2 live`}
          detail={
            <span className="flex flex-col gap-0.5">
              <span>{flutterwave.label}</span>
              <span>{email.label}</span>
            </span>
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Policy book</h2>
                <p className="mt-0.5 text-[11px] text-muted">Fictional customers · balances reconcile to statement</p>
              </div>
              <Link
                href="/broker/policies"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
              >
                All policies <ArrowUpRight size={12} />
              </Link>
            </div>
            <PolicyTable summaries={data.summaries.slice(0, 5)} compact />
          </div>

          <div className="card">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Recent policy activity</h2>
                <p className="mt-0.5 text-[11px] text-muted">Every action keeps its stored calculation</p>
              </div>
              <Clock3 size={15} className="text-muted" />
            </div>
            <div className="divide-y divide-line">
              {data.recentTransactions.map(({ transaction, policy, customer, calculation }) => {
                const Icon = txnIcon[transaction.type];
                return (
                  <Link
                    key={transaction.id}
                    href={`/broker/policies/${policy.id}#txn-${transaction.id}`}
                    className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-pine-50/40"
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        transaction.type === "correction"
                          ? "bg-amber-100 text-amber-600"
                          : transaction.type === "cancellation"
                            ? "bg-danger-100 text-danger"
                            : transaction.type === "endorsement"
                              ? "bg-blue-100 text-blue"
                              : "bg-pine-100 text-pine",
                      )}
                    >
                      <Icon size={14} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[12px] font-semibold text-ink">{txnLabel[transaction.type]}</span>
                        <span className="text-[10.5px] text-muted">· {customer.name}</span>
                        <span className="text-[10.5px] text-muted/60">· {policy.policyNumber}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-muted">{transaction.summary}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="mono text-[12px] font-semibold text-ink">
                        {calculation ? formatMoney(calculation.resultCents, { showSign: calculation.resultCents > 0 }) : "—"}
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted">
                        {formatDate(transaction.createdAt.slice(0, 10))}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="card">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <div className="flex items-center gap-2">
                <TriangleAlert size={15} className="text-amber-600" />
                <h2 className="text-[14px] font-semibold text-ink">Needs attention</h2>
              </div>
              <Badge tone="amber">{data.needsAttention.length}</Badge>
            </div>
            <div className="divide-y divide-line">
              {data.needsAttention.length === 0 && (
                <div className="px-4 py-8 text-center text-[12px] text-muted">Everything is settled.</div>
              )}
              {data.needsAttention.map((summary) => (
                <Link
                  key={summary.policy.id}
                  href={`/broker/policies/${summary.policy.id}`}
                  className="block px-4 py-3 transition-colors hover:bg-pine-50/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[12px] font-semibold text-ink">{summary.customer.name}</div>
                    <StatusPill status={summary.policy.status} />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted">
                    <span className="mono">{summary.policy.policyNumber}</span>
                    <span>
                      {summary.pendingCents > 0 ? (
                        <span className="font-semibold text-amber-600">{formatMoney(summary.pendingCents)} pending</span>
                      ) : summary.balanceDueCents > 0 ? (
                        <span className="font-semibold text-ink">{formatMoney(summary.balanceDueCents)} due</span>
                      ) : (
                        "Active · balance clear"
                      )}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            <div className="border-t border-line bg-paper/50 px-4 py-2.5">
              <Link href="/broker/policies" className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine">
                Open policy book <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-ink">Sandbox connections</h2>
              <Link href="/broker/integrations" className="text-[10px] font-semibold uppercase tracking-[0.08em] text-pine">
                Details
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                {
                  name: "Flutterwave",
                  detail: flutterwave.mode === "flutterwave" ? "Test Checkout · webhooks" : "Simulated fallback",
                  ok: flutterwave.configured,
                  status: flutterwave.label,
                },
                {
                  name: "Resend",
                  detail: `${email.label} · retained message log`,
                  ok: email.configured,
                  status: email.label,
                },
              ].map((integration) => (
                <div key={integration.name} className="rounded-xl border border-line bg-paper-2 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink">{integration.name}</span>
                    <span
                      className={cn(
                        "chip",
                        integration.ok ? "bg-success-100 text-success" : "bg-blue-100 text-blue",
                      )}
                    >
                      {integration.ok ? "Live" : "Simulated"}
                    </span>
                  </div>
                  <div className="mt-1 text-[10.5px] text-muted">{integration.detail}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted/70">
              <ShieldCheck size={11} />
              Only test credentials and fictional customers
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-paper-2 p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
              <CalendarDays size={13} /> Review-ready scenario
            </div>
            <p className="mt-2 text-[11.5px] leading-5 text-muted">
              Brightleaf Coffee has paid base premium + cyber coverage. The correction posted today
              leaves <span className="font-semibold text-ink">$23.02</span> due and keeps the original
              $844.93 charge visible.
            </p>
            <Link
              href="/broker/policies/pol_brightleaf"
              className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
            >
              Open the scenario <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
