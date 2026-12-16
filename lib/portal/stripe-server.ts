import "server-only";
import Stripe from "stripe";
import { portalServiceClient } from "./server";
import { serviceLines, type SignedTerms } from "./billing";

export const sandboxAccount = "acct_1Un0zRGsFXwuMoLs";
export function sandboxStripe() {
  const key = process.env.PORTAL_STRIPE_TEST_KEY || "";
  if (
    process.env.VERCEL_ENV === "production" ||
    process.env.NEXT_PUBLIC_PORTAL_MODE !== "synthetic" ||
    process.env.PORTAL_STRIPE_ENABLED !== "test" ||
    !/^(rk|sk)_test_/.test(key)
  )
    throw Error("Sandbox unavailable.");
  return new Stripe(key, { maxNetworkRetries: 1, timeout: 10000 });
}
export async function verifyAccount(stripe: Stripe) {
  const account = await stripe.rawRequest("GET", "/v1/account");
  if (account.id !== sandboxAccount) throw Error("Wrong sandbox account.");
}
function returnOrigin() {
  const url = new URL(process.env.PORTAL_BILLING_RETURN_ORIGIN || "");
  if (
    url.username ||
    url.password ||
    url.hash ||
    url.search ||
    url.pathname !== "/" ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error("Invalid return origin.");
  return url.origin + "/portal";
}
export async function entityCustomer(
  entityId: string,
  stripe: Stripe,
  create: boolean,
) {
  const db = portalServiceClient();
  const query = () =>
    db
      .from("portal_billing_customers")
      .select("stripe_id")
      .eq("entity_id", entityId)
      .maybeSingle();
  const existing = await query();
  if (existing.error) throw Error("Billing unavailable.");
  if (existing.data?.stripe_id) return String(existing.data.stripe_id);
  if (!create) throw Error("Customer unavailable.");
  const customer = await stripe.customers.create(
    { metadata: { unity_entity: entityId } },
    { idempotencyKey: "unity-test-household-" + entityId },
  );
  if (customer.livemode) throw Error("Sandbox required.");
  // Never overwrite another concurrently bound customer.
  await db
    .from("portal_billing_customers")
    .insert({ entity_id: entityId, stripe_id: customer.id });
  const saved = await query();
  if (saved.error || !saved.data?.stripe_id)
    throw Error("Billing unavailable.");
  return String(saved.data.stripe_id);
}
export async function checkout(terms: SignedTerms, stripe: Stripe) {
  const target = returnOrigin();
  const customer = await entityCustomer(terms.entity_id, stripe, true);
  const db = portalServiceClient();
  if (terms.checkout_id) {
    const existing = await stripe.checkout.sessions.retrieve(terms.checkout_id);
    if (
      existing.livemode ||
      existing.customer !== customer ||
      existing.metadata?.unity_engagement !== terms.id
    )
      throw Error("Checkout unavailable.");
    if (existing.status === "open" && existing.url) return existing.url;
    if (existing.status !== "expired") throw Error("Checkout completed.");
    const replacement = await db
      .from("portal_billing_engagements")
      .update({
        checkout_id: null,
        checkout_attempt: crypto.randomUUID(),
        attempt_at: new Date().toISOString(),
      })
      .eq("entity_id", terms.entity_id)
      .eq("id", terms.id)
      .eq("checkout_id", existing.id)
      .eq("status", "signed")
      .select("checkout_attempt,attempt_at")
      .single();
    if (replacement.error || !replacement.data)
      throw Error("Checkout changed. Retry the existing engagement.");
    terms = { ...terms, checkout_id: null, ...replacement.data };
  }
  // Preserve an uncertain Stripe result for reconciliation past its guaranteed idempotency window.
  if (Date.now() - Date.parse(terms.attempt_at) > 23 * 60 * 60 * 1000)
    throw Error("Checkout requires reconciliation.");
  const recurring = terms.monthly_cents > 0;
  const metadata = {
    unity_entity: terms.entity_id,
    unity_engagement: terms.id,
  };
  const session = await stripe.checkout.sessions.create(
    {
      mode: recurring ? "subscription" : "payment",
      customer,
      success_url: target,
      cancel_url: target,
      integration_identifier: "unity_portal_kztmcswa",
      client_reference_id: terms.id,
      metadata,
      adaptive_pricing: { enabled: false },
      ...(recurring
        ? {
            subscription_data: {
              metadata,
              billing_mode: { type: "flexible" as const },
            },
          }
        : {
            invoice_creation: { enabled: true, invoice_data: { metadata } },
            payment_intent_data: { metadata },
          }),
      line_items: serviceLines(terms).map((line) => ({
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: line.amount,
          product_data: {
            name: `${line.division === "tax" ? "Tax planning" : "Accounting"} · ${line.monthly ? "monthly service" : "one-time fee"}`,
            metadata: { unity_division: line.division },
          },
          ...(line.monthly
            ? { recurring: { interval: "month" as const } }
            : {}),
        },
      })),
    },
    { idempotencyKey: "unity-test-checkout-" + terms.checkout_attempt },
  );
  if (session.livemode || !session.url)
    throw Error("Sandbox checkout unavailable.");
  const saved = await db
    .from("portal_billing_engagements")
    .update({ checkout_id: session.id, stripe_customer: customer })
    .eq("entity_id", terms.entity_id)
    .eq("id", terms.id)
    .eq("checkout_attempt", terms.checkout_attempt)
    .select("id")
    .single();
  if (saved.error || !saved.data) throw Error("Checkout not recorded.");
  return session.url;
}

export async function customerPortal(entityId: string, stripe: Stripe) {
  const customer = await entityCustomer(entityId, stripe, false);
  const config = process.env.PORTAL_STRIPE_PORTAL_CONFIGURATION;
  if (!config?.startsWith("bpc_")) throw Error("Portal not configured.");
  const c = await stripe.billingPortal.configurations.retrieve(config);
  if (c.livemode || !c.active || c.features.subscription_update.enabled)
    throw Error("Unsafe portal configuration.");
  const portal = await stripe.billingPortal.sessions.create({
    customer,
    configuration: config,
    return_url: returnOrigin(),
  });
  if (portal.livemode || portal.customer !== customer)
    throw Error("Sandbox required.");
  return portal.url;
}
