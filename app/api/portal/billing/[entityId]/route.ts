import { authorizePortal, portalError } from "@/lib/portal/server";
import {
  checkout,
  customerPortal,
  entityCustomer,
  sandboxStripe,
  verifyAccount,
} from "@/lib/portal/stripe-server";
import type { SignedTerms } from "@/lib/portal/billing";
import { readLimited } from "@/lib/portal/vault-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
type Context = { params: Promise<{ entityId: string }> };

export async function POST(request: Request, context: Context) {
  try {
    const { entityId } = await context.params;
    const { client, role } = await authorizePortal(request, entityId);
    if (role === "professional")
      return Response.json(
        { error: "Billing unavailable." },
        { status: 403, headers },
      );
    const bytes = await readLimited(request, 4096);
    if (!bytes) throw Error();
    const data = JSON.parse(bytes.toString());
    const action = String(data?.action);
    if (
      ![
        "read",
        "membership",
        "sign",
        "checkout",
        "copy_checkout",
        "portal",
        "invoice",
      ].includes(action)
    )
      throw Error();
    if (action === "copy_checkout" && role !== "admin")
      return Response.json(
        { error: "Billing unavailable." },
        { status: 403, headers },
      );
    const recordOnly =
      action === "read" || action === "membership" || action === "sign";
    const stripe = recordOnly ? null : sandboxStripe();
    const result = await client.rpc("portal_billing_action", {
      p_entity: entityId,
      p_action: action,
      p_data: data?.values || {},
    });
    if (result.error) throw Error();
    if (!stripe) return Response.json(result.data, { headers });
    await verifyAccount(stripe);
    let href: string | null = null;
    if (action === "checkout" || action === "copy_checkout")
      href = await checkout(result.data as SignedTerms, stripe);
    if (action === "portal") href = await customerPortal(entityId, stripe);
    if (action === "invoice") {
      const invoice = await stripe.invoices.retrieve(String(data.values.id));
      if (
        invoice.livemode ||
        invoice.customer !== (await entityCustomer(entityId, stripe, false))
      )
        throw Error();
      href = invoice.hosted_invoice_url ?? null;
    }
    if (
      !href ||
      !/^https:\/\/(checkout|billing|invoice)\.stripe\.com\//.test(href)
    )
      throw Error();
    return Response.json({ href }, { headers });
  } catch (error) {
    return portalError(error);
  }
}
