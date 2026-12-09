import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, ArrowUpRight, Mail, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { emails, getDb } from "@/db";
import { canAccessPolicy, getPolicyDetail } from "@/lib/policy-service";
import { formatDateTime } from "@/lib/dates";
import { Badge, StatusPill } from "@/components/ui";

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = await getDb();
  const [email] = await db.select().from(emails).where(eq(emails.id, id)).limit(1);
  if (!email) notFound();
  const detail = email.policyId ? await getPolicyDetail(email.policyId) : null;
  if (!detail) notFound();
  if (!canAccessPolicy(user, detail.customer.id)) notFound();
  const backHref =
    user.role === "broker"
      ? `/broker/policies/${detail.policy.id}`
      : `/portal/policies/${detail.policy.id}`;

  return (
    <div className="min-h-screen bg-paper">
      <div className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted hover:text-pine"
          >
            <ArrowLeft size={12} /> Back to policy
          </Link>
          <div className="flex items-center gap-2">
            <Badge tone={email.status === "sent" ? "green" : email.status === "simulated" ? "blue" : "red"}>
              {email.status}
            </Badge>
            <StatusPill status={email.provider === "resend" || email.provider === "ethereal" ? "sent" : "simulated"} />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-5 py-6">
        <div className="mb-4 rounded-2xl border border-line bg-paper-2 px-4 py-3">
          <div className="flex items-start gap-2.5">
            <Mail size={15} className="mt-0.5 text-pine" />
            <div>
              <div className="text-[13px] font-semibold text-ink">{email.subject}</div>
              <div className="mt-0.5 text-[10.5px] text-muted">
                To {email.toEmail} · {formatDateTime(email.createdAt)} · template {email.template}
              </div>
              {email.error && <div className="mt-1 text-[10.5px] text-danger">{email.error}</div>}
              {email.providerRef?.startsWith("http") && (
                <a
                  href={email.providerRef}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-pine hover:underline"
                >
                  Open sandbox preview <ArrowUpRight size={10} />
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-line bg-[#e9e5dc] p-2">
          <iframe
            title={`Email: ${email.subject}`}
            srcDoc={email.html}
            sandbox=""
            className="h-[900px] w-full rounded-xl bg-white"
          />
        </div>
        <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-muted/60">
          <ShieldCheck size={11} /> Rendered email · fictional data · no real policy
        </div>
      </div>
    </div>
  );
}
