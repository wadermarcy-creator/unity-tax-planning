# Test billing for Unity

The merchant is **Unity Tax & Accounting sandbox**, account `acct_1Un0zRGsFXwuMoLs`. Each business or household gets its own Stripe customer. Staff record a reference to the signed agreement, the agreed one-time and monthly amounts, the tax-planning and accounting portions, and the earliest start date. Only an assigned owner can record these terms or copy a test checkout link. Assigned clients can open their own checkout, invoices and billing portal. Amanda’s professional role has no access to client billing.

## Owner setup for Unity

The connected Unity sandbox is ready for testing. You can use the same Stripe login you use for Understand Your Retirement. In the Stripe Dashboard, open the account menu at the top left and select Unity’s live account when you are ready to verify it. If Unity has no live account, select **New account** and set it up in the Unity LLC’s legal name. Enter the business verification and payout details directly in Stripe. Confirm the customer-facing business name, statement descriptor and support contact. [Stripe account switching](https://docs.stripe.com/get-started/account/multiple-accounts) · [Account setup](https://docs.stripe.com/get-started/account/set-up)

The owner records the client's signed fees in the portal. The client pays through Stripe Checkout. Verified Stripe events supply the client’s invoice history and Unity’s collections in Operations. The professional submits compensation to Unity for review. The portal does not initiate a contractor payout.

## Connect the review environment

1. Start the isolated portal described in [setup](setup.md). Apply the numbered SQL, including `45-billing.sql`, to that development database.
2. In the matching Stripe sandbox, create a server-side test key. The integration reads the authenticated account, products, checkout sessions, subscriptions, invoices, invoice line items, invoice payments, payment intents, charges and billing portal configurations. It creates customers, checkout sessions and billing portal sessions. Checkout creates the signed service prices as part of the hosted session. Keep credentials in local server environment variables or encrypted settings belonging only to the dedicated preview.
3. Set `PORTAL_STRIPE_ENABLED=test`, `PORTAL_STRIPE_TEST_KEY`, and `PORTAL_BILLING_RETURN_ORIGIN` to the absolute trusted portal origin. Use HTTPS for a hosted preview. The local origin can be `http://localhost:3102`. Set `PORTAL_STRIPE_PORTAL_CONFIGURATION=bpc_1Un1CVGsFXwuMoLsykadJCBt`. This test configuration allows invoice history, payment-method updates and cancellation at the end of the current paid period. Plan changes are disabled because replacement terms require approval.
4. In the same sandbox, configure a signed webhook for the isolated HTTPS origin at `/api/portal/billing/webhook`. Set `PORTAL_STRIPE_WEBHOOK_SECRET` from that endpoint. Select the merchant’s own events for checkout session completion and asynchronous payment outcomes, invoice creation/finalization/payment/void/collection changes, subscription creation/updates/deletion, and refund changes (`charge.refunded`, `refund.created`, `refund.updated`, `refund.failed`). For local development use [Stripe CLI forwarding](https://docs.stripe.com/webhooks/test). Use the listener’s signing secret locally. Keep the HTTPS endpoint’s own secret in the preview.
5. Invite a synthetic client into a test household. From Billing, record a signed test engagement for that household. Open test checkout as the client or copy its link as the owner. Checkout collects the initial fee and first monthly amount when completed. Subsequent service fees recur monthly from activation. Standalone engagements produce a one-time invoice. Test checkout collects payment details on Stripe’s domain. No tax documents or financial reports are sent to Stripe.
6. Verify the full configured integration by completing checkout with [Stripe test payment methods](https://docs.stripe.com/testing), then check the signed webhook delivery, client invoice, recurring status, owner revenue allocation and billing portal. Exercise a failed renewal, a partial refund, a cancellation and a duplicate webhook delivery. The account’s actual sales-tax treatment and contractor scope must be confirmed before any live billing approval.

## Receipts and reconciliation

Stripe’s verified current invoice, subscription and charge records determine the portal’s payment history. The checkout return page does not mark an invoice paid. The billing handler serializes event processing for each household, re-reads the current provider objects and records each event ID once. Refunds are allocated proportionally to the original tax and accounting collections and kept in integer cents. Owner reporting reads those verified amounts.

Reopening an engagement replaces its expired checkout link. If no session ID was saved for an attempt older than 23 hours, reconcile the original attempt in the Stripe sandbox using its engagement metadata, then repair or release that attempt in the isolated database. Keep existing signed terms intact while investigating. The application rejects live keys, unrelated Stripe accounts and production Vercel deployments.

## Verification on this branch

The Mac review used the official Stripe CLI, authorized to the Unity sandbox, with local event forwarding. A client signed in with MFA and opened a hosted Essential Checkout showing $500 for setup and $199 for the first month. That session expired unpaid. Stripe’s Billing API then processed one test payment for the same customer and signed terms. The client saw invoice SHUVRQT4-0001 in the portal with $699 paid and $0 outstanding. The invoice link opened Stripe’s hosted invoice. Stripe confirmed the test subscription would cancel at period end.

The signed `invoice.finalized` notification returned HTTP 204. The handler read the invoice from Stripe and recorded the paid status. Four simultaneous notifications received HTTP 503 while the first event held the household lock. A release rehearsal still needs to verify provider redelivery, that the invoice appears only once after retries, and a payment submitted through the hosted card form.

The local PostgreSQL and Stripe fixture tests cover signed-term access, retry handling, signature verification, subscription states, refunds and cent allocation. Run `npm run test:portal` to repeat them.

See [Stripe Checkout subscriptions](https://docs.stripe.com/payments/checkout/build-subscriptions), [customer portal configuration](https://docs.stripe.com/customer-management/configure-portal), and [webhook signatures](https://docs.stripe.com/webhooks/signature).
