import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { getDb, payments } from "@/db";
import { canAccessPolicy, getPolicyDetail } from "@/lib/policy-service";
import { SimulatedCheckout } from "@/components/simulated-checkout";

export default async function CheckoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) notFound();
  const detail = await getPolicyDetail(payment.policyId);
  if (!detail) notFound();
  if (!canAccessPolicy(user, detail.customer.id)) notFound();

  if (payment.provider === "flutterwave" && payment.checkoutUrl) {
    redirect(payment.checkoutUrl);
  }
  if (payment.status !== "pending") {
    redirect(`/portal/payments/${payment.id}`);
  }

  return (
    <SimulatedCheckout
      paymentId={payment.id}
      amountCents={payment.amountCents}
      policyNumber={detail.policy.policyNumber}
      customerName={detail.customer.name}
      description={payment.description}
    />
  );
}
