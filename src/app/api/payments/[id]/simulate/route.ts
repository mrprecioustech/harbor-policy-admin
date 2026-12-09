import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, payments } from "@/db";
import {
  apiErrorResponse,
  apiUser,
  readJson,
} from "@/lib/api";
import {
  canAccessPolicy,
  getPolicyDetail,
  simulatePayment,
} from "@/lib/policy-service";

const schema = z.object({
  outcome: z.enum(["succeeded", "failed"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await apiUser();
    const { id } = await context.params;
    const db = await getDb();
    const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
    if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    const detail = await getPolicyDetail(payment.policyId);
    if (!detail) return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    if (!canAccessPolicy(user, detail.customer.id)) {
      return NextResponse.json({ error: "You do not have access to this payment." }, { status: 403 });
    }
    const body = await readJson(request, schema);
    await simulatePayment(payment.id, body.outcome);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
