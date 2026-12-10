import { createHmac, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import nodemailer from "nodemailer";
import { getDb, integrationEvents } from "@/db";
import { newId, nowISO } from "./ids";

export type ProviderMode = "flutterwave" | "resend" | "ethereal" | "simulated";

export type IntegrationStatus = {
  mode: ProviderMode;
  label: string;
  detail: string;
  configured: boolean;
  warning?: string;
};

export const FLUTTERWAVE_CURRENCY = "USD";
const FLUTTERWAVE_BASE = "https://api.flutterwave.com/v3";

export function getFlutterwaveStatus(): IntegrationStatus {
  const key = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!key) {
    return {
      mode: "simulated",
      label: "Simulated payments",
      detail:
        "FLUTTERWAVE_SECRET_KEY is not set. Payments use Harbor's built-in simulated checkout.",
      configured: false,
    };
  }
  if (!key.startsWith("FLWSECK_TEST-")) {
    return {
      mode: "simulated",
      label: "Simulated payments",
      detail:
        "A non-test Flutterwave key was detected. Live keys are deliberately ignored so the trial cannot spend money.",
      configured: false,
      warning: "Only FLWSECK_TEST-… keys are accepted.",
    };
  }
  return {
    mode: "flutterwave",
    label: "Flutterwave sandbox",
    detail: "Flutterwave hosted checkout is running in test mode. No real money can move.",
    configured: true,
  };
}

export function getEmailStatus(): IntegrationStatus {
  const key = process.env.RESEND_API_KEY?.trim();
  if (key) {
    return {
      mode: "resend",
      label: "Resend sandbox",
      detail: `Email is sent through Resend${process.env.EMAIL_TO_OVERRIDE ? " to the sandbox inbox override" : ""}.`,
      configured: true,
    };
  }
  if (process.env.EMAIL_PROVIDER === "simulated") {
    return {
      mode: "simulated",
      label: "Simulated email",
      detail: "Policy emails are rendered and logged locally instead of sent.",
      configured: false,
    };
  }
  return {
    mode: "ethereal",
    label: "Ethereal test SMTP",
    detail:
      "Email is sent to an Ethereal Email test SMTP inbox. No message reaches a real recipient; each send returns a preview URL.",
    configured: true,
  };
}

export const getResendStatus = getEmailStatus;

function flutterwaveKey(): string {
  const status = getFlutterwaveStatus();
  if (status.mode !== "flutterwave") throw new Error(status.detail);
  return process.env.FLUTTERWAVE_SECRET_KEY!.trim();
}

async function flutterwaveRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<{ status: string; message: string; data: T }> {
  const response = await fetch(`${FLUTTERWAVE_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${flutterwaveKey()}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { status?: string; message?: string; data?: T }
    | null;
  if (!response.ok || payload?.status !== "success") {
    const detail =
      typeof (payload as { data?: unknown } | null)?.data === "string"
        ? `: ${(payload as { data: string }).data}`
        : "";
    throw new Error(
      `${payload?.message || `Flutterwave request failed with HTTP ${response.status}.`}${detail}`,
    );
  }
  return {
    status: payload.status,
    message: payload.message ?? "OK",
    data: payload.data as T,
  };
}

export async function logIntegrationEvent(input: {
  provider: string;
  eventType: string;
  direction: "outbound" | "inbound";
  status: string;
  externalId?: string | null;
  summary: string;
  payload?: Record<string, unknown>;
  policyId?: string | null;
  paymentId?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.insert(integrationEvents).values({
    id: newId("evt"),
    provider: input.provider,
    eventType: input.eventType,
    direction: input.direction,
    status: input.status,
    externalId: input.externalId ?? null,
    summary: input.summary,
    payloadJson: input.payload ? JSON.stringify(input.payload) : null,
    policyId: input.policyId ?? null,
    paymentId: input.paymentId ?? null,
    createdAt: nowISO(),
  });
}

export async function createFlutterwaveCheckout(input: {
  paymentId: string;
  policyId: string;
  policyNumber: string;
  amountCents: number;
  description: string;
  customerEmail: string;
  customerName: string;
  origin: string;
}): Promise<{ reference: string; url: string }> {
  const baseUrl = (process.env.APP_URL || input.origin).replace(/\/$/, "");
  const reference = input.paymentId;
  const response = await flutterwaveRequest<{ link?: string }>("/payments", {
    method: "POST",
    body: JSON.stringify({
      tx_ref: reference,
      amount: (input.amountCents / 100).toFixed(2),
      currency: FLUTTERWAVE_CURRENCY,
      redirect_url: `${baseUrl}/portal/payments/${input.paymentId}?status=success`,
      payment_options: "card",
      customer: {
        email: input.customerEmail,
        name: input.customerName,
      },
      customizations: {
        title: "Harbor Insurance",
        description: input.description,
      },
      meta: {
        paymentId: input.paymentId,
        policyId: input.policyId,
        policyNumber: input.policyNumber,
      },
    }),
  });

  if (!response.data?.link) throw new Error("Flutterwave did not return a checkout link.");

  await logIntegrationEvent({
    provider: "flutterwave",
    eventType: "payment.initialized",
    direction: "outbound",
    status: "succeeded",
    externalId: reference,
    summary: `Initialized Flutterwave test payment for ${input.description}`,
    payload: {
      txRef: reference,
      amountCents: input.amountCents,
      currency: FLUTTERWAVE_CURRENCY,
    },
    policyId: input.policyId,
    paymentId: input.paymentId,
  });

  return { reference, url: response.data.link };
}

export type FlutterwaveSnapshot = {
  reference: string;
  status: string;
  amountCents: number;
  currency: string;
  transactionId: string | null;
  flwRef: string | null;
};

export async function verifyFlutterwaveTransaction(
  reference: string,
): Promise<FlutterwaveSnapshot> {
  const response = await flutterwaveRequest<{
    id?: number;
    tx_ref?: string;
    status?: string;
    amount?: number;
    currency?: string;
    flw_ref?: string;
  }>(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`);

  return {
    reference: response.data.tx_ref ?? reference,
    status: response.data.status ?? "unknown",
    amountCents: Math.round(Number(response.data.amount ?? 0) * 100),
    currency: response.data.currency ?? FLUTTERWAVE_CURRENCY,
    transactionId: response.data.id ? String(response.data.id) : null,
    flwRef: response.data.flw_ref ?? null,
  };
}

function mapRefundStatus(status: string | undefined): "pending" | "succeeded" | "failed" {
  if (!status) return "pending";
  const normalized = status.toLowerCase();
  if (normalized === "completed" || normalized === "successful" || normalized === "success") {
    return "succeeded";
  }
  if (normalized === "failed" || normalized === "cancelled" || normalized === "canceled") {
    return "failed";
  }
  return "pending";
}

export async function createFlutterwaveRefund(input: {
  transactionId: string;
  amountCents: number;
  policyId: string;
  paymentId: string;
  refundId: string;
  reason: string;
}): Promise<{ id: string; status: "pending" | "succeeded" | "failed"; rawStatus: string }> {
  let response: { data: { id?: number; status?: string; amount_refunded?: number } };
  try {
    response = await flutterwaveRequest<{
      id?: number;
      status?: string;
      amount_refunded?: number;
    }>(`/transactions/${encodeURIComponent(input.transactionId)}/refund`, {
      method: "POST",
      body: JSON.stringify({
        amount: (input.amountCents / 100).toFixed(2),
        comments: input.reason,
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Flutterwave refund failed.";
    if (/insufficient wallet balance/i.test(message)) {
      const fallbackId = `demo_flw_${input.refundId}`;
      await logIntegrationEvent({
        provider: "flutterwave",
        eventType: "refund.simulated",
        direction: "outbound",
        status: "simulated",
        externalId: fallbackId,
        summary: `Flutterwave test wallet had insufficient balance; recorded a simulated refund fallback for ${(input.amountCents / 100).toFixed(2)} USD`,
        payload: {
          fallbackId,
          amountCents: input.amountCents,
          transactionId: input.transactionId,
          reason: message,
        },
        policyId: input.policyId,
        paymentId: input.paymentId,
      });
      return {
        id: fallbackId,
        status: "succeeded",
        rawStatus: "simulated_insufficient_test_wallet",
      };
    }
    throw error;
  }

  const rawStatus = response.data.status ?? "pending";
  const status = mapRefundStatus(rawStatus);
  const id = response.data.id ? String(response.data.id) : `refund_${input.refundId}`;

  await logIntegrationEvent({
    provider: "flutterwave",
    eventType: "refund.created",
    direction: "outbound",
    status,
    externalId: id,
    summary: `Created Flutterwave test refund for ${(input.amountCents / 100).toFixed(2)} USD`,
    payload: {
      refundId: id,
      amountCents: input.amountCents,
      status: rawStatus,
      transactionId: input.transactionId,
    },
    policyId: input.policyId,
    paymentId: input.paymentId,
  });

  return { id, status, rawStatus };
}

export function verifyFlutterwaveWebhook(
  rawBody: string,
  verifHash: string | null,
  signature: string | null,
): { valid: boolean; event: Record<string, unknown> | null } {
  const secretHash = process.env.FLUTTERWAVE_HASH?.trim();
  if (!secretHash) throw new Error("FLUTTERWAVE_HASH is not configured.");
  let valid = false;
  if (verifHash && verifHash.length === secretHash.length) {
    valid = timingSafeEqual(Buffer.from(verifHash), Buffer.from(secretHash));
  }
  if (!valid && signature) {
    const base64 = createHmac("sha256", secretHash).update(rawBody).digest("base64");
    const hex = createHmac("sha256", secretHash).update(rawBody).digest("hex");
    valid = signature === base64 || signature.toLowerCase() === hex;
  }
  if (!valid) return { valid: false, event: null };
  try {
    return { valid: true, event: JSON.parse(rawBody) as Record<string, unknown> };
  } catch {
    return { valid: false, event: null };
  }
}

type EtherealAccount = Awaited<ReturnType<typeof nodemailer.createTestAccount>>;
const globalForEmail = globalThis as unknown as { __etherealAccount?: EtherealAccount };

async function etherealAccount(): Promise<EtherealAccount> {
  if (!globalForEmail.__etherealAccount) {
    globalForEmail.__etherealAccount = await nodemailer.createTestAccount();
  }
  return globalForEmail.__etherealAccount;
}

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  template: string;
  policyId?: string | null;
  customerId?: string | null;
};

export type SendEmailResult = {
  id: string;
  status: "sent" | "simulated" | "failed";
  provider: "resend" | "ethereal" | "demo";
  providerRef: string | null;
  deliveredTo: string;
  error: string | null;
};

export async function sendTransactionalEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const status = getEmailStatus();
  const deliveredTo = process.env.EMAIL_TO_OVERRIDE?.trim() || input.to;
  const eventId = newId("evt");

  if (status.mode === "simulated") {
    return {
      id: eventId,
      status: "simulated",
      provider: "demo",
      providerRef: null,
      deliveredTo,
      error: null,
    };
  }

  if (status.mode === "ethereal") {
    try {
      const account = await etherealAccount();
      const transport = nodemailer.createTransport({
        host: account.smtp.host,
        port: account.smtp.port,
        secure: account.smtp.secure,
        auth: { user: account.user, pass: account.pass },
      });
      const info = await transport.sendMail({
        from: process.env.EMAIL_FROM?.trim() || '"Harbor Insurance" <no-reply@harbor.test>',
        to: deliveredTo,
        subject: input.subject,
        html: input.html,
      });
      const previewUrl = nodemailer.getTestMessageUrl(info);
      const preview = typeof previewUrl === "string" ? previewUrl : null;
      await logIntegrationEvent({
        provider: "ethereal",
        eventType: "email.sent",
        direction: "outbound",
        status: "succeeded",
        externalId: info.messageId,
        summary: `Sent "${input.subject}" to Ethereal test inbox`,
        payload: {
          template: input.template,
          messageId: info.messageId,
          previewUrl: preview,
          deliveredTo,
        },
        policyId: input.policyId,
      });
      return {
        id: eventId,
        status: "sent",
        provider: "ethereal",
        providerRef: preview ?? info.messageId,
        deliveredTo,
        error: null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown Ethereal error";
      await logIntegrationEvent({
        provider: "ethereal",
        eventType: "email.failed",
        direction: "outbound",
        status: "failed",
        externalId: null,
        summary: `Ethereal test SMTP error: ${message}`,
        payload: { template: input.template, deliveredTo, error: message },
        policyId: input.policyId,
      });
      return {
        id: eventId,
        status: "failed",
        provider: "ethereal",
        providerRef: null,
        deliveredTo,
        error: message,
      };
    }
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY!.trim());
    const from =
      process.env.EMAIL_FROM?.trim() || "Harbor Insurance <onboarding@resend.dev>";
    const { data, error } = await resend.emails.send({
      from,
      to: deliveredTo,
      subject: input.subject,
      html: input.html,
    });

    if (error) {
      await logIntegrationEvent({
        provider: "resend",
        eventType: "email.failed",
        direction: "outbound",
        status: "failed",
        externalId: null,
        summary: `Resend rejected "${input.subject}": ${error.message}`,
        payload: { template: input.template, deliveredTo, error: error.message },
        policyId: input.policyId,
      });
      return {
        id: eventId,
        status: "failed",
        provider: "resend",
        providerRef: null,
        deliveredTo,
        error: error.message,
      };
    }

    await logIntegrationEvent({
      provider: "resend",
      eventType: "email.sent",
      direction: "outbound",
      status: "succeeded",
      externalId: data?.id ?? null,
      summary: `Sent "${input.subject}" to ${deliveredTo}`,
      payload: { template: input.template, resendId: data?.id, deliveredTo },
      policyId: input.policyId,
    });

    return {
      id: eventId,
      status: "sent",
      provider: "resend",
      providerRef: data?.id ?? null,
      deliveredTo,
      error: null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown Resend error";
    await logIntegrationEvent({
      provider: "resend",
      eventType: "email.failed",
      direction: "outbound",
      status: "failed",
      externalId: null,
      summary: `Resend error: ${message}`,
      payload: { template: input.template, deliveredTo, error: message },
      policyId: input.policyId,
    });
    return {
      id: eventId,
      status: "failed",
      provider: "resend",
      providerRef: null,
      deliveredTo,
      error: message,
    };
  }
}
