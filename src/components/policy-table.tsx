import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import type { PolicySummary } from "@/lib/policy-service";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn, StatusPill } from "./ui";

export function PolicyTable({
  summaries,
  compact = false,
  showCustomer = true,
}: {
  summaries: PolicySummary[];
  compact?: boolean;
  showCustomer?: boolean;
}) {
  if (summaries.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-line px-5 py-12 text-center text-[12px] text-muted">
        No policies match this view.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full border-collapse text-[12px]", compact ? "min-w-[560px]" : "min-w-[680px]")}>
        <thead>
          <tr className="border-b border-line">
            <th className="table-head px-4 py-2.5">Policy</th>
            {showCustomer && <th className="table-head px-4 py-2.5">Insured</th>}
            <th className="table-head px-4 py-2.5">Status</th>
            {!compact && <th className="table-head px-4 py-2.5">Term</th>}
            {!compact && <th className="table-head px-4 py-2.5 text-right">Term premium</th>}
            <th className="table-head px-4 py-2.5 text-right">Balance</th>
            <th className="table-head px-4 py-2.5" />
          </tr>
        </thead>
        <tbody>
          {summaries.map((summary) => {
            const { policy, customer } = summary;
            return (
              <tr key={policy.id} className="group border-b border-line/70 last:border-0 hover:bg-pine-50/40">
                <td className="px-4 py-3">
                  <Link href={`/broker/policies/${policy.id}`} className="block">
                    <div className="mono whitespace-nowrap text-[11px] font-semibold text-pine">{policy.policyNumber}</div>
                    <div className="mt-0.5 text-[10.5px] text-muted">
                      {policy.productCode} · updated {formatDate(summary.lastActivityAt.slice(0, 10))}
                    </div>
                  </Link>
                </td>
                {showCustomer && (
                  <td className="px-4 py-3">
                    <Link href={`/broker/customers/${customer.id}`} className="block">
                      <div className="font-medium text-ink group-hover:text-pine">{customer.name}</div>
                      <div className="mt-0.5 text-[10.5px] text-muted">
                        {customer.city}, {customer.state}
                        {compact && (
                          <>
                            {" "}· {formatDate(policy.startDate)} – {formatDate(policy.endDate)}
                          </>
                        )}
                      </div>
                    </Link>
                  </td>
                )}
                <td className="px-4 py-3">
                  <StatusPill status={policy.status} />
                </td>
                {!compact && (
                  <td className="whitespace-nowrap px-4 py-3 text-[11px] text-muted">
                    {formatDate(policy.startDate)} – {formatDate(policy.endDate)}
                  </td>
                )}
                {!compact && (
                  <td className="mono whitespace-nowrap px-4 py-3 text-right text-ink">
                    {formatMoney(policy.termPremiumCents)}
                  </td>
                )}
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {summary.pendingCents > 0 ? (
                    <span className="chip bg-amber-100 text-amber-600">Pending</span>
                  ) : summary.balanceDueCents > 0 ? (
                    <span className="mono font-semibold text-ink">{formatMoney(summary.balanceDueCents)}</span>
                  ) : summary.creditCents > 0 ? (
                    <span className="mono font-semibold text-blue">{formatMoney(summary.creditCents)} credit</span>
                  ) : (
                    <span className="text-muted">Clear</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={`/broker/policies/${policy.id}`}
                    className={cn(
                      "inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors",
                      "hover:bg-white hover:text-pine",
                    )}
                    aria-label={`Open ${policy.policyNumber}`}
                  >
                    <ChevronRight size={15} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PolicyListCard({
  summaries,
  title,
  href,
  actionLabel = "View all",
}: {
  summaries: PolicySummary[];
  title: string;
  href: string;
  actionLabel?: string;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        <Link href={href} className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline">
          {actionLabel} <ArrowUpRight size={12} />
        </Link>
      </div>
      <PolicyTable summaries={summaries} />
    </div>
  );
}
