import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, payments } from "@/db";
import { completePaypalPaymentFromWebhook } from "@/lib/policy-service";
import {
  getPaypalStatus,
  logIntegrationEvent,
  verifyPaypalWebhook,
} from "@/lib/integrations";
import { nowISO } from "@/lib/ids";

type PaypalWebhookEvent = {
  id?: string;
  event_type?: string;
  resource?: {
    id?: string;
    status?: string;
    amount?: { value?: string; currency_code?: string };
    supplementary_data?: { related_ids?: { order_id?: string; capture_id?: string } };
    custom_id?: string;
    invoice_id?: string;
  };
};

export async function POST(request: Request) {
  try {
    if (getPaypalStatus().mode !== "paypal") {
      return NextResponse.json({ error: "PayPal is not configured." }, { status: 400 });
    }
    const rawBody = await request.text();
    const event = JSON.parse(rawBody) as PaypalWebhookEvent;
    const headers = {
      transmissionId: request.headers.get("paypal-transmission-id"),
      transmissionTime: request.headers.get("paypal-transmission-time"),
      certUrl: request.headers.get("paypal-cert-url"),
      authAlgo: request.headers.get("paypal-auth-algo"),
      transmissionSig: request.headers.get("paypal-transmission-sig"),
    };

    let verified = false;
    try {
      verified = await verifyPaypalWebhook(headers, event as Record<string, unknown>);
    } catch (error) {
      console.error("PayPal webhook verification unavailable", error);
    }

    const eventType = event.event_type ?? "unknown";
    const resource = event.resource ?? {};
    const orderId = resource.supplementary_data?.related_ids?.order_id ?? null;
    const captureId = resource.supplementary_data?.related_ids?.capture_id ?? resource.id ?? null;
    const amountCents = resource.amount?.value
      ? Math.round(Number(resource.amount.value) * 100)
      : null;

    await logIntegrationEvent({
      provider: "paypal",
      eventType,
      direction: "inbound",
      status: verified ? "verified" : "unverified",
      externalId: event.id ?? null,
      summary: `PayPal webhook ${eventType}${orderId ? ` · order ${orderId}` : ""}`,
      payload: {
        eventId: event.id,
        eventType,
        orderId,
        captureId,
        status: resource.status,
        amountCents,
        currency: resource.amount?.currency_code,
        verified,
      },
      policyId: null,
      paymentId: null,
    });

    if (!verified) {
      // Capture-on-return remains the source of truth if a webhook cannot be verified.
      return NextResponse.json({ received: true, verified: false });
    }

    if (eventType === "PAYMENT.CAPTURE.COMPLETED" && orderId) {
      await completePaypalPaymentFromWebhook({
        orderId,
        captureId,
        amountCents,
        currency: resource.amount?.currency_code,
        eventType,
      });
    }

    if (eventType === "PAYMENT.CAPTURE.DENIED" && orderId) {
      const db = await getDb();
      const [payment] = await db
        .select()
        .from(payments)
        .where(eq(payments.providerRef, orderId))
        .limit(1);
      if (payment && payment.status === "pending") {
        await db
          .update(payments)
          .set({
            status: "failed",
            failureMessage: "PayPal denied the capture.",
            completedAt: nowISO(),
          })
          .where(eq(payments.id, payment.id));
      }
    }

    return NextResponse.json({ received: true, verified: true });
  } catch (error) {
    console.error("PayPal webhook error", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
