import { NextResponse } from "next/server";
import {
  apiErrorResponse,
  apiUser,
  originFromRequest,
} from "@/lib/api";
import { canAccessPolicy, createPayment, getPolicyDetail } from "@/lib/policy-service";

export async function POST(request: Request) {
  try {
    const user = await apiUser();
    const url = new URL(request.url);
    const policyId = url.pathname.split("/")[3];
    const detail = await getPolicyDetail(policyId);
    if (!detail) return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    if (!canAccessPolicy(user, detail.customer.id)) {
      return NextResponse.json({ error: "You do not have access to this policy." }, { status: 403 });
    }

    const payment = await createPayment({
      policyId: detail.policy.id,
      origin: originFromRequest(request),
      actorEmail: user.email,
    });
    const redirectUrl =
      payment.provider === "flutterwave" && payment.checkoutUrl
        ? payment.checkoutUrl
        : `/checkout/${payment.id}`;

    return NextResponse.json({
      ok: true,
      paymentId: payment.id,
      provider: payment.provider,
      redirectUrl,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
