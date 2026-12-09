import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, apiUser, readJson, requireBroker } from "@/lib/api";
import { correctCoverageDate } from "@/lib/policy-service";

const schema = z.object({
  coverageId: z.string().min(1),
  correctedEffectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(3, "Add a short reason for the audit trail.").max(500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await apiUser();
    requireBroker(user);
    const { id } = await context.params;
    const body = await readJson(request, schema);
    await correctCoverageDate({
      policyId: id,
      coverageId: body.coverageId,
      correctedEffectiveDate: body.correctedEffectiveDate,
      reason: body.reason,
      actorUserId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
