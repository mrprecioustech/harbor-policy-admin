import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, apiUser, readJson, requireBroker } from "@/lib/api";
import { addCoverage } from "@/lib/policy-service";

const schema = z.object({
  addOnCode: z.string().min(1),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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
    await addCoverage({
      policyId: id,
      addOnCode: body.addOnCode,
      effectiveDate: body.effectiveDate,
      actorUserId: user.id,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
