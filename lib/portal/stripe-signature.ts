import type Stripe from "stripe";

export function parseSandboxEvent(
  stripe: Stripe,
  payload: Buffer,
  signature: string,
  secret: string,
) {
  const event = stripe.webhooks.constructEvent(payload, signature, secret);
  if (event.livemode !== false || event.account)
    throw Error("Unexpected event source.");
  return event;
}
