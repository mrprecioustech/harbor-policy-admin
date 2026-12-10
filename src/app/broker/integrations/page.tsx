import Link from "next/link";
import { headers } from "next/headers";
import {
  ArrowUpRight,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  Mail,
  PlugZap,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getIntegrationLog } from "@/lib/policy-service";
import { getEmailStatus, getFlutterwaveStatus } from "@/lib/integrations";
import { formatDateTime } from "@/lib/dates";
import { Badge, ButtonLink, PageHeader, SectionHeading, StatusPill, cn } from "@/components/ui";

export default async function IntegrationsPage() {
  await requireBroker();
  const { events, recentEmails } = await getIntegrationLog();
  const flutterwave = getFlutterwaveStatus();
  const email = getEmailStatus();
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const proto = host.includes("localhost") || host.startsWith("127.") ? "http" : "https";
  const appUrl = (process.env.APP_URL || `${proto}://${host}`).replace(/\/$/, "");
  const webhookUrl = `${appUrl}/api/webhooks/flutterwave`;

  const flutterwaveEvents = events.filter((event) => event.provider === "flutterwave").length;
  const emailEvents = events.filter((event) => event.provider === "resend" || event.provider === "ethereal").length;
  const simulatedEvents = events.filter((event) => event.status === "simulated").length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evidence & configuration"
        title="Sandbox integrations"
        subtitle="Two external services support the workflow: Flutterwave for payment and refund records, and a live email sandbox (Resend or Ethereal) for customer notifications. Everything else is labeled as simulated."
        actions={
          <ButtonLink href="/api/integrations/events?download=1" variant="secondary">
            <Download size={14} /> Export event log
          </ButtonLink>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <IntegrationCard
          icon={CreditCard}
          name="Flutterwave"
          role="Payments & refunds"
          status={flutterwave}
          evidence={`${flutterwaveEvents} Flutterwave events`}
          detail={
            flutterwave.configured
              ? "Hosted checkout is initialized through Flutterwave v3 in test mode. The app verifies the transaction by reference, validates the USD amount, and stores the transaction ID for refunds."
              : "The built-in checkout is rendered by Harbor and clearly labeled simulated. Add a test secret key and webhook hash to exercise real Flutterwave Checkout."
          }
          env="FLUTTERWAVE_SECRET_KEY · FLUTTERWAVE_HASH"
        >
          <div className="mt-3 space-y-1.5 text-[10.5px]">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5">
              <span className="text-muted">Webhook endpoint</span>
              <span className="mono max-w-[240px] truncate text-ink">{webhookUrl}</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5">
              <span className="text-muted">Live keys</span>
              <span className="text-ink">Rejected by design</span>
            </div>
          </div>
        </IntegrationCard>

        <IntegrationCard
          icon={Mail}
          name="Email delivery"
          role="Transactional email"
          status={email}
          evidence={`${emailEvents} email events`}
          detail={
            email.mode === "resend"
              ? "Policy issued, payment receipt, endorsement, correction, cancellation, and refund messages are sent through Resend."
              : email.mode === "ethereal"
                ? "Messages are sent to an Ethereal Email test SMTP inbox with preview URLs. Add a Resend key to use a named provider."
                : "Emails are rendered and marked simulated. Configure Resend or Ethereal to send and capture provider IDs."
          }
          env="RESEND_API_KEY · EMAIL_FROM · EMAIL_TO_OVERRIDE"
        >
          <div className="mt-3 space-y-1.5 text-[10.5px]">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5">
              <span className="text-muted">From</span>
              <span className="max-w-[240px] truncate text-ink">
                {process.env.EMAIL_FROM || (email.mode === "ethereal" ? "Harbor Insurance <no-reply@harbor.test>" : "Harbor Insurance <onboarding@resend.dev>")}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5">
              <span className="text-muted">Sandbox override</span>
              <span className="max-w-[240px] truncate text-ink">
                {process.env.EMAIL_TO_OVERRIDE || "Not set"}
              </span>
            </div>
          </div>
        </IntegrationCard>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Total events</div>
          <div className="mt-2 font-serif text-[28px] font-semibold text-ink">{events.length}</div>
          <div className="mt-1 text-[10.5px] text-muted">Across providers and demo seed</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Simulated events</div>
          <div className="mt-2 font-serif text-[28px] font-semibold text-ink">{simulatedEvents}</div>
          <div className="mt-1 text-[10.5px] text-muted">Seeded history or fallback mode</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Environment</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={flutterwave.configured ? "green" : "blue"}>{flutterwave.configured ? "Flutterwave sandbox" : "Flutterwave sim"}</Badge>
            <Badge tone={email.configured ? "green" : "blue"}>{email.configured ? "Email live" : "Email sim"}</Badge>
          </div>
          <div className="mt-2 text-[10.5px] text-muted">Test credentials only</div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <SectionHeading
            title="Provider event log"
            subtitle="Outbound API calls and inbound webhooks, retained for audit evidence"
          />
          <div className="flex items-center gap-2">
            <Badge tone="sand">{events.length} records</Badge>
            <Link
              href="/api/integrations/events"
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-pine hover:underline"
            >
              JSON <ExternalLink size={11} />
            </Link>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-[11.5px]">
            <thead>
              <tr className="border-b border-line bg-paper/60">
                <th className="table-head px-4 py-2.5">Time</th>
                <th className="table-head px-4 py-2.5">Provider</th>
                <th className="table-head px-4 py-2.5">Event</th>
                <th className="table-head px-4 py-2.5">Status</th>
                <th className="table-head px-4 py-2.5">Summary</th>
                <th className="table-head px-4 py-2.5">Reference</th>
              </tr>
            </thead>
            <tbody>
              {events.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted">
                    No integration events yet. Run a payment or email to create one.
                  </td>
                </tr>
              )}
              {events.map((event) => (
                <tr key={event.id} className="border-b border-line/70 align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-3 text-[10.5px] text-muted">
                    {formatDateTime(event.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      {event.provider === "flutterwave" ? (
                        <CreditCard size={12} className="text-pine" />
                      ) : event.provider === "resend" || event.provider === "ethereal" ? (
                        <Mail size={12} className="text-pine" />
                      ) : (
                        <Terminal size={12} className="text-muted" />
                      )}
                      {event.provider}
                    </span>
                    <div className="mt-0.5 text-[9.5px] uppercase tracking-[0.06em] text-muted/60">
                      {event.direction}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="mono text-[10.5px] text-ink">{event.eventType}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        event.status === "failed"
                          ? "red"
                          : event.status === "simulated"
                            ? "blue"
                            : event.status === "received"
                              ? "amber"
                              : "green"
                      }
                    >
                      {event.status}
                    </Badge>
                  </td>
                  <td className="max-w-[340px] px-4 py-3 text-[11px] leading-5 text-muted">
                    {event.summary}
                    {event.payloadJson && (
                      <details className="mt-1">
                        <summary className="cursor-pointer text-[9.5px] font-semibold uppercase tracking-[0.06em] text-pine">
                          Show payload
                        </summary>
                        <pre className="mt-1 max-h-40 overflow-auto rounded-lg bg-white p-2 font-mono text-[9px] leading-4 text-muted">
                          {JSON.stringify(JSON.parse(event.payloadJson), null, 2)}
                        </pre>
                      </details>
                    )}
                  </td>
                  <td className="max-w-[170px] px-4 py-3">
                    <div className="mono truncate text-[9.5px] text-muted">{event.externalId ?? "—"}</div>
                    {event.policyId && (
                      <Link
                        href={`/broker/policies/${event.policyId}`}
                        className="mt-1 inline-flex items-center gap-1 text-[9.5px] font-semibold text-pine hover:underline"
                      >
                        Policy <ArrowUpRight size={10} />
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="card overflow-hidden">
          <div className="border-b border-line px-5 py-3.5">
            <SectionHeading title="Recent messages" subtitle="Rendered and retained even when simulated" />
          </div>
          <div className="divide-y divide-line">
            {recentEmails.length === 0 && (
              <div className="px-5 py-8 text-center text-[11px] text-muted">No messages yet.</div>
            )}
            {recentEmails.map((email) => (
              <Link
                key={email.id}
                href={`/emails/${email.id}`}
                className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-pine-50/40"
              >
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-medium text-ink">{email.subject}</div>
                  <div className="mt-0.5 text-[10px] text-muted">
                    {email.toEmail} · {formatDateTime(email.createdAt)}
                  </div>
                </div>
                <StatusPill status={email.status} />
              </Link>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
            <PlugZap size={13} /> Go live in the sandbox
          </div>
          <ol className="mt-3 space-y-3 text-[11px] leading-5 text-muted">
            <li>
              <span className="font-semibold text-ink">Flutterwave:</span> switch the dashboard to
              Test Mode, copy the test secret key to{" "}
              <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-pine">FLUTTERWAVE_SECRET_KEY</code>,
              and paste the webhook endpoint above with a secret hash in Settings. Store that hash as{" "}
              <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-pine">FLUTTERWAVE_HASH</code>.
              Test card: <span className="font-mono text-ink">4242 4242 4242 4242</span>, any future expiry,
              CVV <span className="font-mono text-ink">123</span>.
            </li>
            <li>
              <span className="font-semibold text-ink">Email:</span> set{" "}
              <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-pine">RESEND_API_KEY</code>,{" "}
              <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-pine">EMAIL_FROM</code>, and
              optionally <code className="rounded bg-paper px-1 py-0.5 font-mono text-[10px] text-pine">EMAIL_TO_OVERRIDE</code>{" "}
              to deliver sandbox messages to an inbox you control.
            </li>
            <li>
              <span className="font-semibold text-ink">No live charges:</span> the app always uses the
              Flutterwave sandbox endpoint and ignores live mode, so no real money can move.
            </li>
          </ol>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber/25 bg-amber-100/40 px-3 py-2.5 text-[10px] leading-4 text-amber-600">
            <ShieldAlert size={13} className="mt-0.5 shrink-0" />
            Seeded demo history is labeled <span className="font-semibold">demo / simulated</span>. New
            actions use the configured sandbox provider and appear as Flutterwave or Resend events.
          </div>
          <div className="mt-4 flex items-center gap-2 text-[10px] text-muted/70">
            <CheckCircle2 size={11} className="text-success" />
            Event payloads redact credentials and card data.
          </div>
        </div>
      </div>
    </div>
  );
}

function IntegrationCard({
  icon: Icon,
  name,
  role,
  status,
  evidence,
  detail,
  env,
  children,
}: {
  icon: typeof CreditCard;
  name: string;
  role: string;
  status: ReturnType<typeof getFlutterwaveStatus>;
  evidence: string;
  detail: string;
  env: string;
  children?: React.ReactNode;
}) {
  const live = status.configured;
  return (
    <div className={cn("card overflow-hidden", live && "border-pine/30")}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-start gap-3">
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", live ? "bg-pine text-paper" : "bg-paper text-muted")}>
            <Icon size={16} />
          </div>
          <div>
            <div className="text-[15px] font-semibold text-ink">{name}</div>
            <div className="mt-0.5 text-[10.5px] uppercase tracking-[0.08em] text-muted">{role}</div>
          </div>
        </div>
        <Badge tone={live ? "green" : "blue"} dot>
          {live ? "Live sandbox" : "Simulated"}
        </Badge>
      </div>
      <div className="px-5 py-4">
        <div className="flex items-center justify-between gap-3 text-[11px]">
          <span className="font-semibold text-ink">{status.label}</span>
          <span className="text-muted">{evidence}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-5 text-muted">{detail}</p>
        {status.warning && (
          <div className="mt-2 rounded-lg bg-danger-100 px-2.5 py-1.5 text-[10.5px] text-danger">{status.warning}</div>
        )}
        <div className="mt-2 font-mono text-[9.5px] text-muted/65">{env}</div>
        {children}
      </div>
    </div>
  );
}
