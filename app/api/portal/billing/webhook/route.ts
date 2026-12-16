import { readLimited } from "@/lib/portal/vault-validation";
import { sandboxStripe, verifyAccount } from "@/lib/portal/stripe-server";
import { parseSandboxEvent } from "@/lib/portal/stripe-signature";
import { syncBillingEvent } from "@/lib/portal/stripe-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.PORTAL_STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret?.startsWith("whsec_"))
    return new Response(null, { status: 400 });
  const payload = await readLimited(request, 256 * 1024);
  if (!payload) return new Response(null, { status: 413 });
  try {
    const stripe = sandboxStripe();
    let event;
    try {
      event = parseSandboxEvent(stripe, payload, signature, secret);
    } catch {
      return new Response(null, { status: 400 });
    }
    await verifyAccount(stripe);
    await syncBillingEvent(stripe, event);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
