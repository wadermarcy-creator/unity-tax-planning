export type BillingPlan =
  | "Essential"
  | "Advanced"
  | "Private"
  | "Business Essential"
  | "Business Advanced"
  | "Business Private"
  | "Standalone";
export const billingPlans: BillingPlan[] = [
  "Essential",
  "Advanced",
  "Private",
  "Business Essential",
  "Business Advanced",
  "Business Private",
  "Standalone",
];
export type SignedTerms = {
  id: string;
  entity_id: string;
  plan: BillingPlan;
  status: string;
  initial_cents: number;
  monthly_cents: number;
  tax_initial_cents: number;
  tax_monthly_cents: number;
  signed_on: string;
  starts_on: string;
  checkout_id: string | null;
  checkout_attempt: string;
  attempt_at: string;
};
export type InvoiceSummary = {
  stripe_id: string;
  status: string;
  amount_due_cents: number;
  amount_remaining_cents: number;
  amount_paid_cents: number;
  refunded_cents: number;
  created_at: string;
  paid_at: string | null;
};
export type BillingSummary = {
  terms: SignedTerms[];
  invoices: InvoiceSummary[];
  hasCustomer: boolean;
};

export function serviceLines(
  terms: Pick<
    SignedTerms,
    | "initial_cents"
    | "monthly_cents"
    | "tax_initial_cents"
    | "tax_monthly_cents"
  >,
) {
  const lines: {
    division: "tax" | "accounting";
    monthly: boolean;
    amount: number;
  }[] = [];
  for (const monthly of [false, true]) {
    const total = monthly ? terms.monthly_cents : terms.initial_cents;
    const tax = monthly ? terms.tax_monthly_cents : terms.tax_initial_cents;
    if (
      !Number.isSafeInteger(total) ||
      !Number.isSafeInteger(tax) ||
      total < 0 ||
      tax < 0 ||
      tax > total ||
      total > 99999999
    )
      throw Error("Invalid signed fees.");
    if (tax) lines.push({ division: "tax", monthly, amount: tax });
    if (total - tax)
      lines.push({ division: "accounting", monthly, amount: total - tax });
  }
  return lines;
}
