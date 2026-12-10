import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, payments } from "@/db";
import { completeFlutterwavePaymentFromWebhook } from "@/lib/policy-service";
import {
  getFlutterwaveStatus,
  logIntegrationEvent,
  verifyFlutterwaveWebhook,
} from "@/lib/integrations";
import { nowISO } from "@/lib/ids";

type FlutterwaveEvent = {
  event?: string;
  data?: {
    id?: number;
    tx_ref?: string;
    flw_ref?: string;
    amount?: number;
    currency?: string;
    status?: string;
    meta?: Record<string, unknown> | string | null;
    customer?: { email?: string; name?: string };
  };
};

function paymentIdFromMeta(meta: Record<string, unknown> | string | null | undefined): string | null {
  if (!meta) return null;
  if (typeof meta === "string") {
    try {
      const parsed = JSON.parse(meta) as Record<string, unknown>;
      return typeof parsed.paymentId === "string" ? parsed.paymentId : null;
    } catch {
      return null;
    }
  }
  return typeof meta.paymentId === "string" ? meta.paymentId : null;
}

export async function POST(request: Request) {
  try {
    if (getFlutterwaveStatus().mode !== "flutterwave") {
      return NextResponse.json({ error: "Flutterwave is not configured." }, { status: 400 });
    }
    const rawBody = await request.text();
    const verified = verifyFlutterwaveWebhook(
      rawBody,
      request.headers.get("verif-hash"),
      request.headers.get("flutterwave-signature"),
    );
    if (!verified.valid || !verified.event) {
      return NextResponse.json({ error: "Invalid Flutterwave signature." }, { status: 401 });
    }

    const event = verified.event as FlutterwaveEvent;
    const eventType = event.event ?? "unknown";
    const data = event.data ?? {};
    const txRef = data.tx_ref ?? null;
    const paymentId = paymentIdFromMeta(data.meta);
    const db = await getDb();

    let payment = paymentId
      ? (await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1))[0]
      : undefined;
    if (!payment && txRef) {
      payment = (
        await db.select().from(payments).where(eq(payments.providerRef, txRef)).limit(1)
      )[0];
    }

    await logIntegrationEvent({
      provider: "flutterwave",
      eventType,
      direction: "inbound",
      status: "received",
      externalId: data.id ? String(data.id) : txRef,
      summary: `Flutterwave webhook ${eventType}${txRef ? ` · ${txRef}` : ""}`,
      payload: {
        event: eventType,
        txRef,
        flwRef: data.flw_ref,
        status: data.status,
        amount: data.amount,
        currency: data.currency,
        paymentId,
      },
      policyId: payment?.policyId ?? null,
      paymentId: payment?.id ?? null,
    });

    if (payment && eventType === "charge.completed" && data.status === "successful") {
      const amountCents = Math.round(Number(data.amount ?? 0) * 100);
      if (amountCents !== payment.amountCents || data.currency !== "USD") {
        await db
          .update(payments)
          .set({
            status: "failed",
            failureMessage: `Flutterwave returned ${amountCents} ${data.currency ?? "unknown"}; expected ${payment.amountCents} USD.`,
            completedAt: nowISO(),
          })
          .where(eq(payments.id, payment.id));
      } else {
        await completeFlutterwavePaymentFromWebhook({
          paymentId: payment.id,
          txRef: txRef ?? payment.providerRef ?? payment.id,
          transactionId: data.id ? String(data.id) : null,
          amountCents,
          currency: data.currency,
          eventType,
        });
      }
    }

    if (payment && (eventType === "charge.failed" || data.status === "failed")) {
      if (payment.status === "pending") {
        await db
          .update(payments)
          .set({
            status: "failed",
            failureMessage: "Flutterwave reported a failed charge.",
            completedAt: nowISO(),
          })
          .where(eq(payments.id, payment.id));
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Flutterwave webhook error", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
