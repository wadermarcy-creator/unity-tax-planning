import type Stripe from "stripe";

type InvoiceRecord = {
  stripe_id: string;
  engagement_id: string;
  currency: string;
  status: string;
  amount_due_cents: number;
  amount_remaining_cents: number;
  amount_paid_cents: number;
  refunded_cents: number;
  tax_paid_cents: number;
  accounting_paid_cents: number;
  tax_refunded_cents: number;
  accounting_refunded_cents: number;
  created_at: string;
  paid_at: string | null;
};
type Update = { engagement_id: string; subscription?: string; status: string };
const iso = (unix: number) => new Date(unix * 1000).toISOString();
export const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : value?.id;

async function refundedAmount(stripe: Stripe, invoice: Stripe.Invoice) {
  let refunds = 0;
  for await (const payment of stripe.invoicePayments.list({
    invoice: invoice.id,
    status: "paid",
    limit: 100,
  })) {
    let chargeId = idOf(payment.payment.charge);
    const pi = idOf(payment.payment.payment_intent);
    if (pi)
      chargeId = idOf((await stripe.paymentIntents.retrieve(pi)).latest_charge);
    if (!chargeId) continue;
    const charge = await stripe.charges.retrieve(chargeId);
    if (charge.livemode || idOf(charge.customer) !== idOf(invoice.customer))
      throw Error("Unexpected charge.");
    if (charge.amount_refunded > 0 && charge.amount_captured > 0) {
      const portion = Math.min(
        payment.amount_paid ?? 0,
        charge.amount_captured,
      );
      refunds += allocate(
        charge.amount_refunded,
        portion,
        charge.amount_captured,
      ).tax;
    }
  }
  return Math.min(refunds, invoice.amount_paid);
}

async function invoiceRecord(
  stripe: Stripe,
  invoice: Stripe.Invoice,
  engagementId: string,
): Promise<InvoiceRecord> {
  if (!invoice.status || invoice.currency !== "usd" || invoice.livemode)
    throw Error("Unsupported invoice.");
  let taxWeight = 0,
    totalWeight = 0;
  const division = new Map<string, string>();
  for await (const line of stripe.invoices.listLineItems(invoice.id, {
    limit: 100,
  })) {
    const product = line.pricing?.price_details?.product;
    if (!product || line.amount < 0)
      throw Error("Invoice line needs reconciliation.");
    if (!division.has(product))
      division.set(
        product,
        (await stripe.products.retrieve(product)).metadata.unity_division,
      );
    const kind = division.get(product);
    if (kind !== "tax" && kind !== "accounting")
      throw Error("Unclassified fee.");
    totalWeight += line.amount;
    if (kind === "tax") taxWeight += line.amount;
  }
  const refunded = await refundedAmount(stripe, invoice);
  const paid = allocate(invoice.amount_paid, taxWeight, totalWeight);
  const reversed = allocate(refunded, paid.tax, invoice.amount_paid);
  return {
    stripe_id: invoice.id,
    engagement_id: engagementId,
    currency: "usd",
    status: invoice.status,
    amount_due_cents: invoice.amount_due,
    amount_remaining_cents: invoice.amount_remaining,
    amount_paid_cents: invoice.amount_paid,
    refunded_cents: refunded,
    tax_paid_cents: paid.tax,
    accounting_paid_cents: paid.accounting,
    tax_refunded_cents: reversed.tax,
    accounting_refunded_cents: reversed.accounting,
    created_at: iso(invoice.created),
    paid_at: invoice.status_transitions.paid_at
      ? iso(invoice.status_transitions.paid_at)
      : null,
  };
}

export async function billingProjection(
  stripe: Stripe,
  entity: string,
  customer: string,
  invoiceIds: Set<string>,
  subscriptionIds: Set<string>,
) {
  const invoices: InvoiceRecord[] = [];
  const states: Update[] = [];
  for (const id of invoiceIds) {
    const invoice = await stripe.invoices.retrieve(id);
    if (invoice.livemode || idOf(invoice.customer) !== customer)
      throw Error("Unexpected invoice.");
    const parent = invoice.parent?.subscription_details;
    const sub = idOf(parent?.subscription);
    const metadata = parent?.metadata ?? invoice.metadata;
    if (metadata?.unity_entity !== entity || !metadata.unity_engagement)
      continue;
    invoices.push(
      await invoiceRecord(stripe, invoice, metadata.unity_engagement),
    );
    if (sub) subscriptionIds.add(sub);
    else if (invoice.status === "paid")
      states.push({
        engagement_id: metadata.unity_engagement,
        status: "ended",
      });
  }
  for (const id of subscriptionIds) {
    const sub = await stripe.subscriptions.retrieve(id);
    if (sub.livemode || idOf(sub.customer) !== customer)
      throw Error("Unexpected subscription.");
    if (sub.metadata.unity_entity !== entity || !sub.metadata.unity_engagement)
      continue;
    states.push({
      engagement_id: sub.metadata.unity_engagement,
      subscription: id,
      status: subscriptionState(sub.status),
    });
  }
  return { invoices, states };
}

// Avoid floating-point proportional allocation. The last division receives the remainder cent.
export function allocate(
  amount: number,
  taxWeight: number,
  totalWeight: number,
) {
  if (
    ![amount, taxWeight, totalWeight].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) ||
    taxWeight > totalWeight ||
    (amount > 0 && !totalWeight)
  )
    throw Error("Unable to allocate invoice.");
  const tax = totalWeight
    ? Number(
        (BigInt(amount) * BigInt(taxWeight) +
          BigInt(Math.floor(totalWeight / 2))) /
          BigInt(totalWeight),
      )
    : 0;
  return { tax, accounting: amount - tax };
}
export function subscriptionState(status: string) {
  if (status === "active" || status === "trialing") return "active";
  if (status === "past_due" || status === "unpaid") return "past_due";
  if (status === "paused") return "paused";
  if (status === "canceled" || status === "incomplete_expired") return "ended";
  if (status === "incomplete") return "signed";
  throw Error("Unknown subscription state.");
}
