import { Resend } from "resend";
import nodemailer from "nodemailer";
import { getDb, integrationEvents } from "@/db";
import { newId, nowISO } from "./ids";

export type ProviderMode = "paypal" | "resend" | "ethereal" | "simulated";
export type EmailProviderMode = "resend" | "simulated";

export type IntegrationStatus = {
  mode: ProviderMode;
  label: string;
  detail: string;
  configured: boolean;
  warning?: string;
};

export const PAYPAL_CURRENCY = "USD";
const PAYPAL_BASE = "https://api-m.sandbox.paypal.com";

export function getPaypalStatus(): IntegrationStatus {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const secret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !secret) {
    return {
      mode: "simulated",
      label: "Simulated payments",
      detail:
        "PayPal sandbox credentials are not set. Payments use Harbor's built-in simulated checkout.",
      configured: false,
    };
  }
  if (process.env.PAYPAL_ENVIRONMENT === "live") {
    return {
      mode: "simulated",
      label: "Simulated payments",
      detail:
        "A live PayPal environment was requested. Live mode is deliberately ignored so the trial cannot spend money.",
      configured: false,
      warning: "Only the PayPal sandbox is accepted during this trial.",
    };
  }
  return {
    mode: "paypal",
    label: "PayPal Sandbox",
    detail: "PayPal Orders v2 is running against the sandbox. No real money can move.",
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

type CachedToken = { token: string; expiresAt: number };
const globalForPaypal = globalThis as unknown as { __paypalToken?: CachedToken };

async function paypalAccessToken(): Promise<string> {
  const cached = globalForPaypal.__paypalToken;
  if (cached && cached.expiresAt > Date.now() + 30_000) return cached.token;

  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const secret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !secret) throw new Error("PayPal sandbox credentials are not configured.");

  const response = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error_description?: string }
    | null;
  if (!response.ok || !payload?.access_token) {
    throw new Error(payload?.error_description || "Could not authenticate with PayPal.");
  }
  const token = payload.access_token;
  globalForPaypal.__paypalToken = {
    token,
    expiresAt: Date.now() + Math.max(60, (payload.expires_in ?? 300) - 60) * 1000,
  };
  return token;
}

async function paypalRequest<T>(
  path: string,
  init?: RequestInit,
  options?: { auth?: boolean },
): Promise<T> {
  const token = options?.auth === false ? null : await paypalAccessToken();
  const response = await fetch(`${PAYPAL_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { message?: string; details?: Array<{ description?: string }> })
    | null;
  if (!response.ok) {
    const detail =
      payload?.details?.map((item) => item.description).filter(Boolean).join("; ") ||
      payload?.message ||
      `PayPal request failed with HTTP ${response.status}.`;
    throw new Error(detail);
  }
  return payload as T;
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

type PaypalLink = { href?: string; rel?: string; method?: string };
type PaypalAmount = { currency_code?: string; value?: string };
type PaypalCapture = {
  id?: string;
  status?: string;
  amount?: PaypalAmount;
  create_time?: string;
  update_time?: string;
};
type PaypalOrder = {
  id?: string;
  status?: string;
  links?: PaypalLink[];
  purchase_units?: Array<{
    reference_id?: string;
    custom_id?: string;
    payments?: { captures?: PaypalCapture[] };
  }>;
};

export async function createPaypalCheckout(input: {
  paymentId: string;
  policyId: string;
  policyNumber: string;
  amountCents: number;
  description: string;
  customerEmail: string;
  origin: string;
}): Promise<{ orderId: string; url: string }> {
  const baseUrl = (process.env.APP_URL || input.origin).replace(/\/$/, "");
  const value = (input.amountCents / 100).toFixed(2);
  const order = await paypalRequest<PaypalOrder>("/v2/checkout/orders", {
    method: "POST",
    headers: { "PayPal-Request-Id": `order-${input.paymentId}` },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: input.paymentId,
          custom_id: input.paymentId,
          description: `${input.description} · ${input.policyNumber}`,
          amount: { currency_code: PAYPAL_CURRENCY, value },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Harbor Insurance",
            landing_page: "LOGIN",
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW",
            return_url: `${baseUrl}/portal/payments/${input.paymentId}?status=success`,
            cancel_url: `${baseUrl}/portal/payments/${input.paymentId}?status=cancelled`,
          },
        },
      },
      application_context: {
        brand_name: "Harbor Insurance",
        landing_page: "LOGIN",
        shipping_preference: "NO_SHIPPING",
        user_action: "PAY_NOW",
        return_url: `${baseUrl}/portal/payments/${input.paymentId}?status=success`,
        cancel_url: `${baseUrl}/portal/payments/${input.paymentId}?status=cancelled`,
      },
    }),
  });

  if (!order.id) throw new Error("PayPal did not return an order ID.");
  const approve = order.links?.find(
    (link) => link.rel === "approve" || link.rel === "payer-action",
  )?.href;
  if (!approve) throw new Error("PayPal did not return an approval URL.");

  await logIntegrationEvent({
    provider: "paypal",
    eventType: "order.created",
    direction: "outbound",
    status: order.status ?? "created",
    externalId: order.id,
    summary: `Created PayPal sandbox order for ${input.description}`,
    payload: {
      orderId: order.id,
      amountCents: input.amountCents,
      currency: PAYPAL_CURRENCY,
      environment: "sandbox",
    },
    policyId: input.policyId,
    paymentId: input.paymentId,
  });

  return { orderId: order.id, url: approve };
}

export type PaypalOrderSnapshot = {
  orderId: string;
  status: string;
  captureId: string | null;
  captureStatus: string | null;
  amountCents: number | null;
  currency: string | null;
  captured: boolean;
};

function snapshotFromOrder(order: PaypalOrder): PaypalOrderSnapshot {
  const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
  const amount = capture?.amount;
  return {
    orderId: order.id ?? "",
    status: order.status ?? "UNKNOWN",
    captureId: capture?.id ?? null,
    captureStatus: capture?.status ?? null,
    amountCents: amount?.value ? Math.round(Number(amount.value) * 100) : null,
    currency: amount?.currency_code ?? null,
    captured: order.status === "COMPLETED" && Boolean(capture?.id),
  };
}

export async function getPaypalOrder(orderId: string): Promise<PaypalOrderSnapshot> {
  const order = await paypalRequest<PaypalOrder>(`/v2/checkout/orders/${orderId}`);
  return snapshotFromOrder(order);
}

export async function capturePaypalOrder(orderId: string): Promise<PaypalOrderSnapshot> {
  try {
    const order = await paypalRequest<PaypalOrder>(`/v2/checkout/orders/${orderId}/capture`, {
      method: "POST",
      headers: { "PayPal-Request-Id": `capture-${orderId}` },
      body: "{}",
    });
    return snapshotFromOrder(order);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/already captured/i.test(message)) {
      return getPaypalOrder(orderId);
    }
    throw error;
  }
}

function mapRefundStatus(status: string | undefined): "pending" | "succeeded" | "failed" {
  if (!status) return "pending";
  const normalized = status.toUpperCase();
  if (normalized === "COMPLETED" || normalized === "SUCCESS") return "succeeded";
  if (normalized === "FAILED" || normalized === "CANCELLED" || normalized === "DENIED") {
    return "failed";
  }
  return "pending";
}

export async function createPaypalRefund(input: {
  captureId: string;
  amountCents: number;
  policyId: string;
  paymentId: string;
  refundId: string;
  reason: string;
}): Promise<{ id: string; status: "pending" | "succeeded" | "failed"; rawStatus: string }> {
  const refund = await paypalRequest<{
    id?: string;
    status?: string;
    amount?: PaypalAmount;
  }>(`/v2/payments/captures/${input.captureId}/refund`, {
    method: "POST",
    headers: { "PayPal-Request-Id": `refund-${input.refundId}-${input.paymentId}` },
    body: JSON.stringify({
      amount: {
        value: (input.amountCents / 100).toFixed(2),
        currency_code: PAYPAL_CURRENCY,
      },
      note_to_payer: input.reason.slice(0, 255),
    }),
  });

  const rawStatus = refund.status ?? "PENDING";
  const status = mapRefundStatus(rawStatus);
  const id = refund.id ?? `refund_${input.refundId}`;

  await logIntegrationEvent({
    provider: "paypal",
    eventType: "refund.created",
    direction: "outbound",
    status,
    externalId: id,
    summary: `Created PayPal sandbox refund for ${(input.amountCents / 100).toFixed(2)} USD`,
    payload: {
      refundId: id,
      amountCents: input.amountCents,
      status: rawStatus,
      captureId: input.captureId,
    },
    policyId: input.policyId,
    paymentId: input.paymentId,
  });

  return { id, status, rawStatus };
}

export async function verifyPaypalRefund(
  refundId: string,
): Promise<"pending" | "succeeded" | "failed"> {
  const refund = await paypalRequest<{ status?: string }>(`/v2/payments/refunds/${refundId}`);
  return mapRefundStatus(refund.status);
}

export type PaypalWebhookHeaders = {
  transmissionId: string | null;
  transmissionTime: string | null;
  certUrl: string | null;
  authAlgo: string | null;
  transmissionSig: string | null;
};

export async function verifyPaypalWebhook(
  headers: PaypalWebhookHeaders,
  event: Record<string, unknown>,
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!webhookId) throw new Error("PAYPAL_WEBHOOK_ID is not configured.");
  if (
    !headers.transmissionId ||
    !headers.transmissionTime ||
    !headers.certUrl ||
    !headers.authAlgo ||
    !headers.transmissionSig
  ) {
    return false;
  }
  const response = await paypalRequest<{ verification_status?: string }>(
    "/v1/notifications/verify-webhook-signature",
    {
      method: "POST",
      body: JSON.stringify({
        auth_algo: headers.authAlgo,
        cert_url: headers.certUrl,
        transmission_id: headers.transmissionId,
        transmission_sig: headers.transmissionSig,
        transmission_time: headers.transmissionTime,
        webhook_id: webhookId,
        webhook_event: event,
      }),
    },
  );
  return response.verification_status === "SUCCESS";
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
