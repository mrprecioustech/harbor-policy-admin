import { NextResponse } from "next/server";
import { apiErrorResponse, apiUser } from "@/lib/api";
import { canAccessPolicy, getPolicyDetail, getStatementCsv } from "@/lib/policy-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await apiUser();
    const { id } = await context.params;
    const detail = await getPolicyDetail(id);
    if (!detail) return NextResponse.json({ error: "Policy not found." }, { status: 404 });
    if (!canAccessPolicy(user, detail.customer.id)) {
      return NextResponse.json({ error: "You do not have access to this policy." }, { status: 403 });
    }
    const csv = await getStatementCsv(id);
    if (!csv) return NextResponse.json({ error: "Statement not found." }, { status: 404 });
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${detail.policy.policyNumber}-statement.csv"`,
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
