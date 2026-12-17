# Phase 2 review checklist

**December 16, 2026 — Shared professional demo available.** The hosted accountant demo uses its own database and a portal-only web deployment. An assigned professional can work with five fictional clients. A separate client login supports two-sided message testing. The Mac billing review also verified a paid $699 sandbox invoice. Hosted card entry, notification redelivery and production readiness remain open.

## Completed

- [x] Inspected the existing website, signed-engagement ledger, Mission Control access checks, database table and policy configuration, Vercel environment scopes and Stripe account. The development branch starts at the sharing-image release.
- [x] Added Accounting & Bookkeeping, two service-specific search pages, the Services menu, Client Login, FAQ and assessment updates. Kept the homepage design, tagline and tax memberships. The three proposed business memberships are presented separately and require final scope.
- [x] Built an invitation-only multi-entity portal for clients, assigned professionals and the owner. Supabase Auth and TOTP protect access. Each data operation checks the active session, role and entity assignment. Private pages omit marketing trackers.
- [x] Built accounting questions, follow-ups, receipt requests, transaction CSV validation and duplicate detection, bulk replies, secure threads, unread notifications, bookkeeping progress, appointments, deadlines and the tax roadmap.
- [x] Built a private document vault, scan quarantine, explicit publication of staff reports, year and category filters, short-lived, single-use downloads, audit history, legal holds and retention controls. The development gate accepts only an approved synthetic file.
- [x] Built approved financial reporting and tax savings with a published source report and coverage date for each tax year. Added an assigned-professional workload and compensation view, and owner operations for onboarding, attribution, delivery, signed-engagement references, per-client rates, contractor review, division revenue and contribution margins.
- [x] Added Stripe test Checkout, the hosted customer billing portal, invoice and subscription reconciliation, refunds and duplicate-event handling. Unity's separate sandbox returned an Essential checkout for $699 and a hosted billing portal session for a synthetic customer. [Billing verification](billing.md)

## Verification evidence

| Check | Outcome |
| --- | --- |
| Next.js production build and TypeScript | Passed with synthetic configuration. No production credentials were used. |
| Automated checks | All 17 portal tests passed, including the real scanner test. Repository-wide ESLint reports 33 pre-existing errors and 40 warnings. The base revision had 34 errors and 41 warnings. No new findings were introduced. |
| Dependency review | Updated the locked development dependencies cross-spawn and minimatch within their existing ranges. After a clean install, both the full npm audit and the production-only audit reported zero known advisories. |
| Public pages and assessment | Verified existing tax prices, proposed business prices, homepage design continuity, canonical routes, compatibility with older assessment submissions and notification privacy. Tested desktop and 390-pixel mobile layouts. Browser history and private navigation were checked with a local analytics stand-in. |
| Portal interface | Exercised the real local sign-in and recovery forms. Exercised signed-in client, professional, owner and unassigned screens with synthetic browser fixtures. |
| Shared accountant demo | Verified five assigned client workspaces, separate professional and client MFA logins, two-way messages, approved financial statements and authenticated document download. The professional can see service delivery for assigned clients. Firm billing, access administration and unrelated entities are restricted. |
| Local identity, database and storage | Verified an actual invite delivered to a local mail sink, password setup and recovery with an enrolled authenticator, MFA enforcement, a private file upload/scan/download and denial after access revocation. Verified expired and single-use links and denial of direct or cross-entity file access. |
| Scanner and recovery | Tested clean and detected outcomes with ClamAV and a harmless signature. Restored a synthetic database record and the matching object bytes into independent local destinations. [Vault checks](vault-operations.md) |
| Billing and financial operations | Exercised contract-based amounts, division allocations, partial refunds, duplicate events and role restrictions with fixtures and SQL. In the local review, Stripe’s Billing API collected a $699 sandbox payment against the test terms. A signed event populated the invoice. Client Billing displayed $699 paid and $0 outstanding. The invoice link opened in Stripe. The original Checkout session expired unpaid. See [billing verification](billing.md). |

## Remaining decisions and release gates

- [ ] **Owner walkthrough on the Mac** — sign in as the client, find the next action in the sample household, reply to an accounting question, and open the paid invoice from Billing. Record anything a client would need help finding.
- [ ] **Unity and Amanda** — confirm service scope and capacity, annual tax preparation charges, compensation per engagement, contractor terms, and the approved business membership prices.
- [x] **Shared accountant walkthrough environment** — created an independent web project, invite-only Auth, private Storage and a dedicated $10/month test database. Its records and login cards are synthetic. The original website’s shared preview remains disabled for this branch.
- [ ] **Hosted staging for the release** — configure a test email sink, continuously operated scanner and dedicated Stripe sandbox integration for a full release rehearsal. The accountant demo serves pre-scanned sample documents. [Environment setup](setup.md)
- [ ] **Hosted Stripe rehearsal** — complete a fresh payment through the customer-facing Checkout card form. Verify redelivery after a temporary webhook failure, a single invoice after retries, a failed renewal, refunds and cancellation. Confirm the Unity merchant details, bank account and applicable billing configuration in Stripe before authorizing live charges.
- [ ] **Operational and privacy review** — verify encryption and TLS across the deployed environment, retention/holds, session limits, scanner signature updates, monitoring and a full restore of both the hosted database and object bytes. Confirm privacy, consent, staff access and incident response procedures.
- [ ] **Owner approval** — review the PR, SQL installation, restoration and rollback plan and authorize the scope of the production release. Live billing, real invitations, actual document uploads and production deployment each remain gated.

## Design decisions

The accountant portal screenshots were unavailable in the Phase 2 attachment. The interface follows the written workflows and the existing Unity visual identity. Workflows use manual entry or validated CSV where an external accounting integration has not been verified. Financial information comes from approved sources. Contractor rates belong to individual assignments. Hazel access, QuickBooks access, cross-company data sharing and automated referrals are not prerequisites for using this portal.
