import { NextResponse } from "next/server";
import { apiErrorResponse, apiUser, requireBroker } from "@/lib/api";
import { createRefundForPolicy } from "@/lib/policy-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await apiUser();
    requireBroker(user);
    const { id } = await context.params;
    const refund = await createRefundForPolicy({ policyId: id, actorUserId: user.id });
    return NextResponse.json({ ok: true, refund });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
