# NutriScan AI - Deployment Upgrade Guide

## 1. Upgrade scope

Modern Health & Nutrition UI, responsive layouts, light/dark/system themes, nutrition assistant, barcode scanner, favorite foods, meal planner, body progress, health calculator, habit tracking, reports, reminder settings, privacy center, administrator monitoring, AI quotas and signed image URLs.

Existing Vue, Vite, Pinia, Supabase and Vercel architecture is retained.

## 2. Database preparation

Do not execute migrations directly against production before testing them in a staging project. Create a verified database and storage backup. Review existing policies, functions, triggers and constraints for compatibility. Do not expose service-role credentials to the browser.

For an existing installation, apply the following migrations in order through the Supabase SQL Editor after reviewing each file:

1. supabase/upgrade_v2.sql - wellness preferences, body measurements, favorite foods, meal plans, habits, achievements and AI conversation history.
2. supabase/upgrade_v3_ai_quota.sql - atomic per-user AI quotas and usage functions.
3. supabase/upgrade_v4_admin_security.sql - role protection, scan ownership, administrator usage reporting and theme constraints.
4. supabase/upgrade_v5_private_storage.sql - private image bucket and owner-based storage policies. Apply only after the updated signed-URL frontend has been deployed and verified, within a coordinated maintenance window.

For a fresh installation, initialize supabase/schema.sql before applying the upgrades. Do not reinitialize an existing production database.

The upgraded AI endpoints require migration v3. Coordinate the database and application release to avoid service interruption. Check for any unexpected permissive storage policies before enabling private storage.

## 3. Application preparation

Use the existing environment configuration and .env.example as a reference. Keep all provider API keys and Supabase service-role keys server-side. Verify that the configured AI provider supports the selected text and image models. Do not treat mock responses as real nutrition analysis.

Run:

    npm ci
    npm run build

Use npm run dev for local frontend development. Vercel serverless API routes require a compatible local serverless runtime or a preview deployment; a standalone Vite server does not automatically execute those endpoints.

## 4. Release sequence

- Back up data and review all SQL migrations.
- Test migrations v2 through v4 in staging.
- Deploy the updated application to a staging or preview environment.
- Confirm authenticated signed image URLs work.
- Apply migration v5 to staging and confirm public image URLs no longer grant access.
- Complete the acceptance checks below.
- Schedule a coordinated production release with a rollback plan.
- Apply production migrations v2 through v4, deploy the application, verify signed URLs, then apply v5.
- Verify the production release without exposing or modifying unrelated user data.

## 5. Acceptance checks

### Authentication and access control

- Register, confirm email, log in, log out and reset a password.
- Test protected routes while signed out.
- Confirm a regular user cannot open administrator pages or invoke administrator APIs.
- Confirm administrator accounts can access the intended administration functions.
- Verify that changing accounts clears private image cache entries.
- Verify role escalation attempts are rejected.

### Nutrition and wellness

- Analyze food using a photo and text with a real configured provider.
- Review nutrition estimates and save food diary records.
- Verify portion scaling, editing, duplication and deletion.
- Look up a packaged product by manual barcode and a supported camera browser.
- Confirm missing label nutrients are not silently converted to zero.
- Create favorite foods, meal plans and body measurements.
- Test the adult health calculator and explicit goal application.
- Complete habits and verify achievement persistence.
- Test water logging, nutrition summaries, report date ranges, CSV exports and browser print-to-PDF.

### AI assistant and privacy

- Start, continue and delete a nutrition conversation.
- Verify that personalization is disabled by default and requires consent.
- Confirm that revoked consent prevents preference sharing on subsequent requests.
- Test AI rate limiting, daily quota enforcement and provider failure handling.
- Export personal account records and inspect completeness indicators.
- Confirm that signed image URLs work for their owner.
- Confirm that another ordinary account cannot generate a signed URL for the owner's images.
- Confirm that the private bucket no longer serves unauthenticated public URLs.

### UI and device behavior

- Test desktop, tablet and mobile layouts.
- Test Indonesian and English, light/dark/system mode, and saved theme preferences.
- Test keyboard navigation, visible focus, loading, empty and error states.
- Test camera permission denial, unsupported barcode detection and manual entry.
- Confirm camera tracks stop when closing a scanner or leaving its page.
- Test reminder settings and notification permission handling.
- Verify the service worker does not cache API responses or cross-origin private images.

## 6. Known limitations

- Native BarcodeDetector support varies by browser. Manual barcode lookup remains available.
- Dedicated nutrition-label OCR is not implemented.
- Product catalog information may be incomplete or inaccurate. Verify against the original label.
- AI-generated nutrient values are estimates, not clinical measurements.
- Notifications are not guaranteed when the application is closed. Background web push is not implemented.
- PDF export uses browser printing rather than a dedicated server-side PDF generator.
- Issued signed image URLs may remain usable until expiry; clearing local cache does not revoke them.
- Nutrition aggregation uses device-local calendar dates and client-side pagination, not a transactional database snapshot.
- Multi-item food scan saves are not yet atomic or protected by a database idempotency key.
- Client-generated activity logs are not an immutable security audit trail.
- Existing avatar files are not automatically deleted when replaced.
- Data exports exclude original image binaries, authentication secrets and certain provider/system records.
- Historical provider success rates, token consumption and latency are not collected by the quota reporting feature.

## 7. Validation status

The production frontend build passed with 156 transformed modules before the final integration patches. All 9 JavaScript API files passed Node.js syntax checks. A fresh frontend build is required after the final changes.

Database migrations, live API requests, cross-account storage tests, visual checks and end-to-end browser acceptance tests remain outstanding. No production migration or deployment has been performed as part of the source-code upgrade.
