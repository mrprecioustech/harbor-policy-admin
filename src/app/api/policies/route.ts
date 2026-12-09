import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, apiUser, readJson, requireBroker } from "@/lib/api";
import { issuePolicy } from "@/lib/policy-service";

const schema = z.object({
  customerId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  limitCode: z.string().min(1),
  deductibleCents: z.number().int().min(0),
});

export async function POST(request: Request) {
  try {
    const user = await apiUser();
    requireBroker(user);
    const body = await readJson(request, schema);
    const detail = await issuePolicy({ ...body, actorUserId: user.id });
    return NextResponse.json({ ok: true, policyId: detail.policy.id });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
