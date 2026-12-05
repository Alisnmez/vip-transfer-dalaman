# Partner programme checkpoint — 5 December 2026

## Scope and permissions

Only `feature/seo-phase2-20261202` is authorized for partner deployment. Production uses `feature/booking-integration`; do not update it with these changes. No branches or servers were created or deleted; no force push or broad merge.

Favicon-only work already released: TEST `b4b3f3678cc8af681d04ab30185f19835acada59`, production `434b29b96e2c7b578461223f589448f35598f064`. Production parent `459d76915fdcd81f4e225e63cd88f505ec368957`. Four favicon files only. Google Search Console homepage inspection showed indexed and confirmed indexing requested.

## Confirmed policy

- One commission per reservation (including a round trip): final discounted total <= GBP70 earns GBP1.50; above GBP70 earns GBP2.
- Requires reservation COMPLETED and full recorded customer receipt. A past pickup date alone never establishes completion or payment.
- Fare, discount, campaign, commission and policy version are immutable snapshots. Historical leg-based snapshots are retained, never silently repriced.
- Full refund/cancellation reverses entitlement. Partial refunds first enter manual review; a changed refund requires fresh review. Payments remain immutable, so later reversals create credit/recovery balances.
- Cumulative campaign milestones: 25:+5, 50:+15, 100:+40, 250:+125, 500:+300, 1000:+750 GBP. Unique partner/campaign/milestone keys prevent duplicates.
- Booking creation date selects the campaign. First campaign: 1–31 December 2026 (exclusive end 1 January 2027, UK time). It describes existing discounted tariffs and applies no additional discount. Dates editable in admin.
- Weekly reports replace per-booking partner emails. TEST generates reports but cannot transmit them. Monthly payment recording does not transfer money.
- Contribution includes recorded supplier costs and partner rewards; missing costs show incomplete. It is not net profit after tax/overhead.

## Implementation

Controller → Service → Repository. PostgreSQL money uses NUMERIC / Java BigDecimal. Booking→partner locks serialize evidence/status; partner locks serialize payments and bonuses; global request-key advisory locks prevent cross-partner replay races. Version checks reject stale evidence and campaign edits. Append-only payments/events and immutable account snapshot database triggers.

Public `/partners` application page with desktop/mobile layout, anti-bot honeypot, rate limiting, idempotency, privacy contact and admin application status. Admin partner dashboard includes earned/pending, cumulative bonuses, monthly payments, refunds/review, receipt/cost evidence, weekly reports and historical snapshots. Existing coupon manager retains fixed/percentage discounts.

## Database identity and migration

Observed TEST DB: `vip_transfer_dalaman_test_db` (`dpg-dbt0p3l6e07s73b40okg-a`); production DB: `dalamanway_prod_db` (`dpg-dbuea68ae00c73e9g1mg-a`). No env variables changed.

TEST was created with Hibernate and has no Flyway history or legacy commission ledger. Do not baseline blindly. V17 is additive; existing migrations remain byte-for-byte unchanged. `PartnerProgramSchema` only adopts this exact TEST service/database, using a transaction, advisory lock and SHA256 journal. Fresh databases use normal Flyway. Repeated adoption verifies checksum; mismatched database/checksum fails closed. PostgreSQL integration test verifies retained legacy price/commission and no fabricated baseline.

Legacy mutations now return an explicit conflict directing users to reservation accounting; existing historical read APIs remain available, or empty when legacy tables never existed. Historical reservations are displayed separately and are not automatically enrolled under new terms.

## Branch evidence

`PARTNER_BRANCH_INVENTORY_20261205.json` records all 34 current remote branches, pre-change SHAs/dates/merge-base/ahead-behind and patch-equivalent counts. This is a complete history inventory, not a claim that every unrelated historical feature was approved for merging.

Relevant source comparisons:
- `feature/partner-campaign-pricing` at `8da370e1f1b386accd0cecbb9d8c0c65aa37809a`: configuration and coupon implementation already present in active TEST. Its old V5 is byte-identical to current V13 but collides with existing booking-management V5. Do not cherry-pick wholesale. Current TEST also has newer offer row locking and quote/reserve validation.
- `integration/seo-partner-staging` at `4521c1bf45389aeb2bbd3a30145d64b61dac2139` is an ancestor, no missing commits.
- `fix/seo-asset-integrity`: selectively recovered `frontend/scripts/verify-build-assets.mjs`; appended verification to existing build without dropping tests or SEO generation.
- Production `feature/booking-integration` has isolated favicon commit. No partner changes transferred to it.
- Older detached per-leg work `4eb0c9838adfbe85713de66037aa6497ec015ea8` remains preserved locally; superseded by explicit reservation policy, not pushed/merged.

## Verification before TEST push

- Backend: 197 tests passed, zero failures/errors/skips; Maven package successful. Includes 23 new partner/migration tests.
- Frontend: 173 tests passed, zero failures/skips; TypeScript, ESLint, production build successful.
- Playwright: 44 passed, zero failures/skips after adding normal cookie-consent interaction to the new mobile test. Existing 42 preserved; 2 new partner application/retry layouts.
- Test e-mail addresses use `.invalid`; no real partner/customer email sent by new tests.
- Render and GitHub final deployment/CI results must be appended after observation, not inferred from local results.

## Rollout cautions

TEST service IDs: frontend `srv-dbt0pg5g1s2s738efhd0`, backend `srv-dbt0pe7f3r2c73bjqfo0`; both auto-deploy this TEST branch. Production service IDs `srv-dbuegc7f3r2c73ar68kg` and `srv-dbueg6mc6qcc73dh282g` must remain untouched. Existing free TEST backend took about 119 seconds to initialize after inactivity; this is not an authentication failure.

Production partner rollout still requires user approval plus a separately inspected production migration plan. Do not enable external weekly email delivery during TEST.
