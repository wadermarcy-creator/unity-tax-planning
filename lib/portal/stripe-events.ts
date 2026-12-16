import "server-only";
import Stripe from "stripe";
import { portalServiceClient } from "./server";
import { billingProjection, idOf } from "./stripe-projection";

export async function syncBillingEvent(stripe: Stripe, event: Stripe.Event) {
  const object = event.data.object as unknown as {
    id: string;
    object: string;
    customer?: string;
    charge?: string;
    payment_intent?: string;
  };
  const invoiceIds = new Set<string>();
  const subscriptionIds = new Set<string>();
  let customer = object.customer;
  let chargeId: string | undefined;
  if (event.type.startsWith("checkout.session.")) {
    const session = await stripe.checkout.sessions.retrieve(object.id);
    customer = idOf(session.customer);
    const invoice = idOf(session.invoice),
      sub = idOf(session.subscription);
    if (invoice) invoiceIds.add(invoice);
    if (sub) subscriptionIds.add(sub);
  } else if (object.object === "subscription") subscriptionIds.add(object.id);
  else if (
    object.object === "invoice" &&
    object.id &&
    event.type !== "invoice.upcoming" &&
    event.type !== "invoice.deleted"
  )
    invoiceIds.add(object.id);
  else if (event.type === "charge.refunded") chargeId = object.id;
  else if (object.object === "refund") chargeId = object.charge;
  else return;
  if (chargeId) {
    const charge = await stripe.charges.retrieve(chargeId);
    customer = idOf(charge.customer);
    const pi = idOf(charge.payment_intent);
    if (pi)
      for await (const allocation of stripe.invoicePayments.list({
        payment: { type: "payment_intent", payment_intent: pi },
        limit: 100,
      })) {
        const invoice = idOf(allocation.invoice);
        if (invoice) invoiceIds.add(invoice);
      }
  }
  if (!customer || (!invoiceIds.size && !subscriptionIds.size)) return;
  const db = portalServiceClient();
  const mapping = await db
    .from("portal_billing_customers")
    .select("entity_id")
    .eq("stripe_id", customer)
    .maybeSingle();
  if (mapping.error) throw Error("Mapping unavailable.");
  if (!mapping.data) return;
  const entity = String(mapping.data.entity_id),
    token = crypto.randomUUID();
  const claim = await db.rpc("portal_webhook_claim", {
    p_entity: entity,
    p_event: event.id,
    p_token: token,
  });
  if (claim.error || claim.data === "busy") throw Error("Retry sync.");
  if (claim.data === "done") return;
  if (claim.data !== "claimed") throw Error("Unknown lease.");
  const { invoices, states } = await billingProjection(
    stripe,
    entity,
    customer,
    invoiceIds,
    subscriptionIds,
  );
  const finish = await db.rpc("portal_webhook_finish", {
    p_entity: entity,
    p_event: event.id,
    p_token: token,
    p_invoices: invoices,
    p_states: states,
  });
  if (finish.error) throw Error("Retry sync.");
}
