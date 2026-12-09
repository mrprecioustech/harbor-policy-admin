import { formatMoney } from "./money";

export type EmailTemplate =
  | "policy_issued"
  | "payment_request"
  | "payment_received"
  | "endorsement_added"
  | "correction"
  | "cancellation"
  | "refund";

export function renderPolicyEmail(input: {
  template: EmailTemplate;
  recipientName: string;
  policyNumber: string;
  amountCents?: number;
  rows?: Array<[string, string]>;
  body?: string;
  ctaUrl?: string;
}): { subject: string; html: string } {
  const firstName = input.recipientName.split(" ")[0] || "there";
  const map: Record<
    EmailTemplate,
    { subject: string; eyebrow: string; title: string; body: string }
  > = {
    policy_issued: {
      subject: `Your policy ${input.policyNumber} is active`,
      eyebrow: "Policy issued",
      title: `You're covered, ${firstName}.`,
      body:
        input.body ??
        "Your Harbor commercial general liability policy is active. Your coverage details and statement are available in your policyholder portal.",
    },
    payment_request: {
      subject: `Payment due for policy ${input.policyNumber}`,
      eyebrow: "Payment requested",
      title: "An amount is ready to pay.",
      body:
        input.body ??
        "Your broker has issued a payment request for your policy. You can review the calculation and pay securely from your portal.",
    },
    payment_received: {
      subject: `Payment received for ${input.policyNumber}`,
      eyebrow: "Payment received",
      title: "Thank you — your payment is in.",
      body:
        input.body ??
        "We received your payment. It has been applied to your policy statement and your receipt is available in the portal.",
    },
    endorsement_added: {
      subject: `Coverage added to policy ${input.policyNumber}`,
      eyebrow: "Coverage added",
      title: "Your coverage has been updated.",
      body:
        input.body ??
        "Your broker added coverage to your policy. The premium is prorated from the date the coverage takes effect through the end of the current term.",
    },
    correction: {
      subject: `A correction was made to policy ${input.policyNumber}`,
      eyebrow: "Statement correction",
      title: "Your policy statement was corrected.",
      body:
        input.body ??
        "A broker corrected the effective date of a coverage change. The original charge remains visible on your statement, and the correction is posted as a separate line.",
    },
    cancellation: {
      subject: `Policy ${input.policyNumber} has been cancelled`,
      eyebrow: "Policy cancelled",
      title: "Your policy is cancelled.",
      body:
        input.body ??
        "Your broker processed a pro-rata cancellation. The earned premium and any refund or balance due are shown below.",
    },
    refund: {
      subject: `Refund issued for policy ${input.policyNumber}`,
      eyebrow: "Refund issued",
      title: "Your refund is on its way.",
      body:
        input.body ??
        "We issued a refund to the original payment method. Your statement has been updated with the refund record.",
    },
  };
  const content = map[input.template];
  const rows = (input.rows ?? [])
    .map(
      ([label, value]) => `
      <tr>
        <td style="padding:9px 0;color:#68736d;font-size:13px;vertical-align:top;">${label}</td>
        <td style="padding:9px 0;color:#15221e;font-size:13px;text-align:right;font-weight:600;">${value}</td>
      </tr>`,
    )
    .join("");
  const amount = input.amountCents
    ? `<div style="margin:20px 0 4px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#68736d;">Amount</div>
       <div style="font-family:Georgia,serif;font-size:34px;color:#0d3b31;">${formatMoney(
         input.amountCents,
       )}</div>`
    : "";
  const cta = input.ctaUrl
    ? `<a href="${input.ctaUrl}" style="display:inline-block;background:#0d3b31;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 18px;border-radius:10px;margin-top:24px;">View your policy</a>`
    : "";

  return {
    subject: content.subject,
    html: `<!doctype html><html><body style="margin:0;background:#f3efe6;font-family:Inter,Arial,sans-serif;padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" style="max-width:580px;background:#fbf9f4;border:1px solid #e1dccf;border-radius:18px;overflow:hidden;">
          <tr><td style="background:#0d3b31;padding:22px 30px;color:#fbf9f4;">
            <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c9dbd3;">Harbor Insurance</div>
            <div style="font-family:Georgia,serif;font-size:26px;margin-top:8px;">${content.title}</div>
          </td></tr>
          <tr><td style="padding:28px 30px;">
            <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#c97c1e;font-weight:700;">${content.eyebrow}</div>
            <div style="color:#68736d;font-size:13px;margin-top:14px;">Policy ${input.policyNumber}</div>
            <p style="font-size:15px;line-height:1.7;color:#3f4b45;margin:12px 0 20px;">${content.body}</p>
            ${amount}
            <table role="presentation" width="100%" style="border-top:1px solid #e1dccf;border-bottom:1px solid #e1dccf;margin-top:18px;">${rows}</table>
            ${cta}
            <p style="font-size:12px;line-height:1.6;color:#68736d;margin:24px 0 0;">This is a work-trial demo using fictional customer data. No real policy, payment, or refund is in force.</p>
          </td></tr>
          <tr><td style="padding:16px 30px;background:#f3efe6;color:#68736d;font-size:11px;">Harbor Insurance · 400 Market Street, Portland, OR · USD</td></tr>
        </table>
      </td></tr></table>
    </body></html>`,
  };
}

export function calculateRows(quote: {
  lines: Array<{ label: string; value: string; emphasis?: boolean }>;
}): Array<[string, string]> {
  return quote.lines
    .filter((line) => line.emphasis)
    .slice(0, 4)
    .map((line) => [line.label, line.value] as [string, string]);
}

export function cancellationRows(quote: {
  totalEarnedCents: number;
  refundDueCents: number;
  balanceDueCents: number;
  calculation: { inputs: Record<string, string | number> };
}): Array<[string, string]> {
  return [
    ["Earned premium", formatMoney(quote.totalEarnedCents)],
    ["Cancellation effective", String(quote.calculation.inputs.cancellationDate ?? "")],
    [
      quote.refundDueCents > 0 ? "Refund due" : "Balance due",
      formatMoney(quote.refundDueCents > 0 ? quote.refundDueCents : quote.balanceDueCents),
    ],
  ];
}
