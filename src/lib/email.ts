import { getDb, emails } from "@/db";
import { newId, nowISO } from "./ids";
import { renderPolicyEmail, type EmailTemplate } from "./email-templates";
import { sendTransactionalEmail } from "./integrations";

export type PolicyEmailInput = {
  template: EmailTemplate;
  policyId: string;
  policyNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  amountCents?: number;
  rows?: Array<[string, string]>;
  body?: string;
  ctaUrl?: string;
};

export function portalUrl(path = ""): string {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export async function sendPolicyEmail(input: PolicyEmailInput): Promise<{
  id: string;
  status: "sent" | "simulated" | "failed";
  error: string | null;
}> {
  const rendered = renderPolicyEmail({
    template: input.template,
    recipientName: input.customerName,
    policyNumber: input.policyNumber,
    amountCents: input.amountCents,
    rows: input.rows,
    body: input.body,
    ctaUrl: input.ctaUrl ?? portalUrl(`/portal/policies/${input.policyId}`),
  });

  const result = await sendTransactionalEmail({
    to: input.customerEmail,
    subject: rendered.subject,
    html: rendered.html,
    template: input.template,
    policyId: input.policyId,
    customerId: input.customerId,
  });

  const db = await getDb();
  const id = newId("eml");
  await db.insert(emails).values({
    id,
    policyId: input.policyId,
    customerId: input.customerId,
    toEmail: result.deliveredTo,
    subject: rendered.subject,
    template: input.template,
    status: result.status,
    provider: result.provider,
    providerRef: result.providerRef,
    html: rendered.html,
    error: result.error,
    sentAt: result.status === "failed" ? null : nowISO(),
    createdAt: nowISO(),
  });

  return { id, status: result.status, error: result.error };
}
