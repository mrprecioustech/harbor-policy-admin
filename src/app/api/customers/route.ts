import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse, apiUser, readJson, requireBroker } from "@/lib/api";
import { createCustomer } from "@/lib/policy-service";

const schema = z.object({
  name: z.string().min(2).max(120),
  contactName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  industryCode: z.string().min(1),
  annualRevenueCents: z.number().int().positive(),
  addressLine1: z.string().min(3).max(160),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(40),
  postalCode: z.string().min(3).max(12),
});

export async function POST(request: Request) {
  try {
    const user = await apiUser();
    requireBroker(user);
    const body = await readJson(request, schema);
    const customer = await createCustomer(body);
    return NextResponse.json({
      ok: true,
      customerId: customer.id,
      portalEmail: customer.email,
      demoPassword: "trial2026",
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
