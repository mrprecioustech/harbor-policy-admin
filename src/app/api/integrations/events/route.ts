import { NextResponse } from "next/server";
import { apiErrorResponse, apiUser, requireBroker } from "@/lib/api";
import {
  getIntegrationLog,
  getPolicySummaries,
} from "@/lib/policy-service";
import { getEmailStatus, getFlutterwaveStatus } from "@/lib/integrations";

export async function GET(request: Request) {
  try {
    const user = await apiUser();
    requireBroker(user);
    const { events, recentEmails } = await getIntegrationLog();
    const summaries = await getPolicySummaries();
    const payload = {
      exportedAt: new Date().toISOString(),
      environment: {
        flutterwave: getFlutterwaveStatus(),
        email: getEmailStatus(),
        payments: summaries.filter((summary) => summary.pendingCents > 0).length,
      },
      events: events.map((event) => ({
        id: event.id,
        provider: event.provider,
        eventType: event.eventType,
        direction: event.direction,
        status: event.status,
        externalId: event.externalId,
        summary: event.summary,
        policyId: event.policyId,
        paymentId: event.paymentId,
        createdAt: event.createdAt,
        payload: event.payloadJson ? JSON.parse(event.payloadJson) : null,
      })),
      emails: recentEmails.map((email) => ({
        id: email.id,
        to: email.toEmail,
        subject: email.subject,
        template: email.template,
        status: email.status,
        provider: email.provider,
        providerRef: email.providerRef,
        sentAt: email.sentAt,
        error: email.error,
      })),
    };
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        ...(download
          ? { "Content-Disposition": 'attachment; filename="harbor-integration-events.json"' }
          : {}),
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
