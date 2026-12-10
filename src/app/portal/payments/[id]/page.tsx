import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  CreditCard,
  ExternalLink,
  RefreshCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDb, payments } from "@/db";
import { canAccessPolicy, getPolicyDetail } from "@/lib/policy-service";
import { formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge, ButtonLink, PageHeader, StatusPill, cn } from "@/components/ui";
import { PaymentPoller } from "@/components/payment-poller";
import { PortalPayButton } from "@/components/portal-pay-button";

export default async function PaymentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const query = await searchParams;
  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) notFound();
  const detail = await getPolicyDetail(payment.policyId);
  if (!detail) notFound();
  if (!canAccessPolicy(user, detail.customer.id)) notFound();

  const paymentView = detail.payments.find((item) => item.id === payment.id);
  if (!paymentView) notFound();
  const events = detail.events.filter((event) => event.paymentId === payment.id);
  const pendingElsewhere = detail.payments.find(
    (item) => item.status === "pending" && item.id !== payment.id,
  );
  const isDemo = payment.provider === "demo";
  const backHref = `/portal/policies/${payment.policyId}`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href={backHref} className="inline-flex items-center gap-1 hover:text-pine">
          <ArrowLeft size={12} /> Back to policy
        </Link>
        <span className="text-line-strong">/</span>
        <span className="mono">{payment.id}</span>
      </div>

      <PageHeader
        eyebrow={`${detail.customer.name} · ${detail.policy.policyNumber}`}
        title="Payment status"
        subtitle={
          payment.status === "succeeded"
            ? "The provider confirmed this payment and it has been applied to the statement."
            : payment.status === "pending"
              ? "The payment is still awaiting a provider result."
              : "This payment attempt did not succeed and did not change the balance."
        }
        actions={<StatusPill status={payment.status} />}
      />

      {query.status === "success" && payment.status === "pending" && (
        <div className="flex items-center gap-2 rounded-xl border border-amber/25 bg-amber-100/40 px-4 py-2.5 text-[12px] text-amber-600">
          <Clock3 size={14} /> Flutterwave returned successfully. We are confirming the transaction now.
        </div>
      )}
      {query.status === "success" && payment.status === "succeeded" && (
        <div className="flex items-center gap-2 rounded-xl border border-success/20 bg-success-100 px-4 py-2.5 text-[12px] text-success">
          <CheckCircle2 size={14} /> Payment confirmed and applied to the policy statement.
        </div>
      )}
      {query.status === "cancelled" && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-paper px-4 py-2.5 text-[12px] text-muted">
          Checkout was closed before completion. The balance is unchanged.
        </div>
      )}

      <div
        className={cn(
          "card overflow-hidden",
          payment.status === "succeeded"
            ? "border-success/25"
            : payment.status === "failed"
              ? "border-danger/20"
              : "border-amber/30",
        )}
      >
        <div
          className={cn(
            "px-5 py-6",
            payment.status === "succeeded"
              ? "bg-success-100/40"
              : payment.status === "failed"
                ? "bg-danger-100/50"
                : "bg-amber-100/35",
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                Payment amount
              </div>
              <div className="mt-2 font-serif text-[42px] font-semibold leading-none text-ink">
                {formatMoney(payment.amountCents)}
              </div>
              <div className="mt-2 text-[11px] text-muted">{payment.description}</div>
            </div>
            <div
              className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl",
                payment.status === "succeeded"
                  ? "bg-success-100 text-success"
                  : payment.status === "failed"
                    ? "bg-danger-100 text-danger"
                    : "bg-amber-100 text-amber-600",
              )}
            >
              {payment.status === "succeeded" ? (
                <CheckCircle2 size={20} />
              ) : payment.status === "failed" ? (
                <XCircle size={20} />
              ) : (
                <Clock3 size={20} />
              )}
            </div>
          </div>
        </div>

        <div className="divide-y divide-line px-5">
          <Row label="Provider" value={payment.provider === "flutterwave" ? "Flutterwave Sandbox" : payment.provider === "demo" ? "Simulated checkout" : payment.provider} />
          <Row label="Started" value={formatDateTime(payment.createdAt)} />
          <Row
            label={payment.status === "pending" ? "Last checked" : "Completed"}
            value={payment.completedAt ? formatDateTime(payment.completedAt) : formatDateTime(payment.createdAt)}
          />
          <Row label="Reference" value={<span className="mono text-[10px]">{payment.providerRef ?? payment.id}</span>} />
          {paymentView.appliedTo.length > 0 && (
            <div className="py-3">
              <div className="text-[11px] text-muted">Applied to</div>
              <div className="mt-2 space-y-1.5">
                {paymentView.appliedTo.map((allocation) => (
                  <div key={allocation.chargeId} className="flex items-center justify-between gap-3 rounded-lg bg-paper px-2.5 py-1.5 text-[11px]">
                    <span className="text-muted">{allocation.description}</span>
                    <span className="mono font-semibold text-ink">{formatMoney(allocation.amountCents)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {payment.failureMessage && (
            <div className="py-3">
              <div className="rounded-xl bg-danger-100 px-3 py-2 text-[11.5px] text-danger">{payment.failureMessage}</div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line bg-paper/50 px-5 py-3.5">
          {payment.status === "pending" && isDemo && (
            <ButtonLink href={`/checkout/${payment.id}`}>
              <CreditCard size={14} /> Continue simulated checkout
            </ButtonLink>
          )}
          {payment.status === "pending" && !isDemo && payment.checkoutUrl && (
            <>
              <ButtonLink href={payment.checkoutUrl}>
                <CreditCard size={14} /> Continue Flutterwave checkout
              </ButtonLink>
              <span className="inline-flex items-center gap-2 text-[11px] text-muted">
                <RefreshCcw size={13} /> Waiting for Flutterwave…
              </span>
            </>
          )}
          {payment.status === "failed" && detail.statement.balanceDueCents > 0 && !pendingElsewhere && (
            <PortalPayButton
              policyId={payment.policyId}
              amountCents={detail.statement.balanceDueCents}
              pendingPaymentId={null}
            />
          )}
          <ButtonLink href={backHref} variant="secondary">
            View policy statement
          </ButtonLink>
        </div>
      </div>

      <PaymentPoller paymentId={payment.id} initialStatus={payment.status} isFlutterwave={payment.provider === "flutterwave"} />

      <div className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13px] font-semibold text-ink">Provider events</div>
            <div className="mt-0.5 text-[10.5px] text-muted">The audit trail behind this payment</div>
          </div>
          <Link href="/broker/integrations" className="text-[10px] font-semibold uppercase tracking-[0.08em] text-pine">
            All events
          </Link>
        </div>
        <div className="mt-3 space-y-2">
          {events.length === 0 && (
            <div className="rounded-xl border border-dashed border-line px-3 py-5 text-center text-[11px] text-muted">
              No provider events recorded for this payment.
            </div>
          )}
          {events.map((event) => (
            <div key={event.id} className="rounded-xl border border-line bg-paper-2 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="mono text-[10.5px] text-ink">{event.eventType}</span>
                <Badge tone={event.status === "failed" ? "red" : event.status === "simulated" ? "blue" : "green"}>
                  {event.status}
                </Badge>
              </div>
              <div className="mt-0.5 text-[10px] text-muted">{event.summary}</div>
              <div className="mt-0.5 text-[9px] text-muted/60">{formatDateTime(event.createdAt)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-muted/60">
        <ShieldCheck size={11} /> Test credentials only · no real charge
        <span className="text-line-strong">·</span>
        <Link href={backHref} className="inline-flex items-center gap-1 hover:text-pine">
          Policy {detail.policy.policyNumber} <ExternalLink size={9} />
        </Link>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-[11.5px]">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium text-ink">{value}</span>
    </div>
  );
}
