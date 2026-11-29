# Security release checklist

Status: not approved for production. Preview shares production Auth and database.

## Before activation
- Verify independent Supabase administrator login with MFA (owner confirmed).
- Verify Vercel account MFA, restricted project access, signup disabled and password policy.
- Review all API routes, including webhooks and scheduled jobs, and verify dependency advisories.
- Password management UI remains outstanding; use documented Supabase password recovery only after redirect and MFA tests.
- Test with an isolated environment before enrolling the production administrator. Do not create paid resources without approval.
- Confirm rate limiter proxy header is trusted; configure a random server-only HMAC secret and scheduled expiry cleanup. Apply reviewed SQL only with explicit approval.
- Test valid requests, limit exhaustion, concurrent requests, database errors and expiry without sending real prospect emails.
- Test MFA enrollment, invalid code, sign-out, expired sessions, AAL1 denial, AAL2 success and recovery.
- Confirm database policies prevent AAL1 reads/writes, including inactive landing page reads. Replace email-based lead authorization with immutable admin ID.
- Obtain explicit approval before production deployment or SQL execution.

## Release order
Deploy tested MFA-compatible production login and server-side assessment endpoint, verify normal operation, enroll administrator, verify fresh login, then apply reviewed restrictive RLS and revoke direct public lead insertion. Activate rate limiting only after its SQL and configuration are verified. Test each stage. Keep independently secured administrator dashboard open.

## Recovery
Use independently secured Supabase organization administrator access. Verify identity and ownership before any recovery action. Use supported Auth recovery and factor administration procedures; never disable project-wide MFA as a convenience. Revoke affected sessions, enroll a replacement factor, verify access, review audit logs and document the incident. Do not delete the last working factor until replacement or recovery is verified.

## Rollback
Do not roll back to a login that cannot handle enrolled MFA users. Disable only the new rate-limit feature if necessary with explicit approval, document the exposure, and restore service promptly. Review database policies separately before rollback.
