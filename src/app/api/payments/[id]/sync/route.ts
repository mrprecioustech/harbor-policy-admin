import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, payments } from "@/db";
import { apiErrorResponse, apiUser } from "@/lib/api";
import { canAccessPolicy, getPolicyDetail, syncPayment } from "@/lib/policy-service";

export async function POST(
  _request: Request,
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
    const updated = await syncPayment(payment.id);
    return NextResponse.json({
      ok: true,
      status: updated?.status ?? payment.status,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
