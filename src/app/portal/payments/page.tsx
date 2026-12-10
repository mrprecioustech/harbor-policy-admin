import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowUpRight, CheckCircle2, Clock3, ReceiptText, XCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { customers, getDb, payments, policies } from "@/db";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge, EmptyState, PageHeader, StatCard, StatusPill } from "@/components/ui";

export default async function PortalPaymentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const db = await getDb();
  const rows = await db
    .select({ payment: payments, policy: policies, customer: customers })
    .from(payments)
    .innerJoin(policies, eq(payments.policyId, policies.id))
    .innerJoin(customers, eq(policies.customerId, customers.id))
    .orderBy(desc(payments.createdAt));
  const visible =
    user.role === "broker" ? rows : rows.filter((row) => row.customer.id === user.customerId);

  const succeeded = visible.filter((row) => row.payment.status === "succeeded");
  const pending = visible.filter((row) => row.payment.status === "pending");
  const failed = visible.filter((row) => row.payment.status === "failed");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Billing history"
        title="Payments"
        subtitle="Every payment attempt, its provider status, and the policy charges it settled."
        actions={<Badge tone="green" dot>USD · test mode</Badge>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Paid" value={formatMoney(succeeded.reduce((sum, row) => sum + row.payment.amountCents, 0))} detail={`${succeeded.length} successful payments`} />
        <StatCard label="Pending" value={formatMoney(pending.reduce((sum, row) => sum + row.payment.amountCents, 0))} detail={`${pending.length} awaiting provider`} tone={pending.length ? "warn" : "default"} />
        <StatCard label="Failed attempts" value={failed.length} detail={failed.length ? "Retry from the policy statement" : "No declines on file"} />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No payments yet"
          body="When you pay a policy premium, the attempt and its result will appear here."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="border-b border-line px-5 py-3.5">
            <div className="text-[15px] font-semibold text-ink">Payment records</div>
            <div className="mt-0.5 text-[11px] text-muted">Provider reference, amount, and current status</div>
          </div>
          <div className="divide-y divide-line">
            {visible.map(({ payment, policy, customer }) => (
              <Link
                key={payment.id}
                href={`/portal/payments/${payment.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-pine-50/40"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      payment.status === "succeeded"
                        ? "bg-success-100 text-success"
                        : payment.status === "pending"
                          ? "bg-amber-100 text-amber-600"
                          : "bg-danger-100 text-danger"
                    }`}
                  >
                    {payment.status === "succeeded" ? (
                      <CheckCircle2 size={15} />
                    ) : payment.status === "pending" ? (
                      <Clock3 size={15} />
                    ) : (
                      <XCircle size={15} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-ink">
                      {formatMoney(payment.amountCents)} · {customer.name}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-muted">
                      <span className="mono">{policy.policyNumber}</span> ·{" "}
                      {payment.provider === "flutterwave" ? "Flutterwave sandbox" : payment.provider === "demo" ? "Demo" : payment.provider} ·{" "}
                      {formatDate(payment.createdAt.slice(0, 10))}
                    </div>
                    {payment.failureMessage && (
                      <div className="mt-0.5 text-[10px] text-danger">{payment.failureMessage}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={payment.status} />
                  <ArrowUpRight size={13} className="text-muted" />
                </div>
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-line bg-paper/40 px-5 py-2.5 text-[10px] text-muted">
            <ReceiptText size={11} /> Each record links to the policy statement and provider event log.
          </div>
        </div>
      )}
    </div>
  );
}
