# Deployment workflow — VIP Transfer Dalaman

## MVP launch priorities — updated 2026-11-17

**Goal:** publish a usable booking website quickly, then ship improvements in versions. **CI and SEO are launch priorities**, not optional post-launch extras.

**P0 — before launch (minimal gates):**
1. **CI:** existing frontend lint/unit/build, backend PostgreSQL tests and basic booking-browser smoke must pass on the release commit. Fix failing checks; do not add unrelated test suites or polish.
2. **Booking:** customer can select transfer, enter required details, submit one booking and see confirmation; admin can sign in and view/manage it. Test with synthetic data on staging only.
3. **SEO:** production domain/HTTPS; crawlable public pages; correct title and meta description, canonical URLs, sitemap.xml, robots.txt, mobile usability and Search Console verification/submission. Verify generated HTML and deployed domain; avoid claiming rankings.
4. **Operations:** persistent production PostgreSQL separate from staging, private credentials, basic backup/restore path, working frontend-to-API URL/CORS, real contact details and clear cash-payment/cancellation wording.
5. **Trust and content:** publish a short FAQ, clear company/contact details and authorized vehicle photos. Add a customer photo gallery only with permission; use placeholders or omit unavailable photos. Show only genuine, permissioned customer reviews; never fabricate customer identities, ratings or testimonials.
6. **Release:** deploy verified commit, perform short production smoke without altering real bookings, keep rollback/redeploy path.

**Review status (2026-11-17):** The earlier mailto-only description below was superseded by review API, admin moderation, archive/restore and dated public-review changes on `feature/booking-integration`. The latest verified frontend/backend Render deployments both run commit `8fbbd3d6986a79c555f2fa7d00fcef5e03f9a29c`; GitHub CI passed. **Do not interpret this as completed live staging browser E2E**: real booking and review journeys still require synthetic-data verification, including persistence and admin authorization. Never publish fabricated reviews.

**Do not mistake a committed change for a passed CI run or a live deployment.** No production deploy or database mutation is authorized by this document.

---

## Environments

Verified on 22 December 2026 against GitHub and the active Render and Railway deployments.

| Environment | Current branch | Frontend | API |
| --- | --- | --- | --- |
| TEST | `feature/seo-phase2-20261202` | [Railway TEST site](https://dw-test-web-test.up.railway.app/) | [Railway TEST catalogue](https://dw-test-web-test.up.railway.app/api/route-prices?origin=DLM) through the frontend |
| Production | `feature/booking-integration` | [DalamanWay](https://dalamanway.com) | [Production API](https://dalamanway-api-prod.onrender.com) |

Check the latest deployed SHA for each service before comparing environments. Railway TEST uses an isolated PostgreSQL database on the private network and exposes only approved read routes through the frontend. The [staging reachability workflow](../.github/workflows/staging-http-reachability.yml) checks the Railway routes page and the 531-row Dalaman fare catalogue. Run booking writes against disposable PostgreSQL with synthetic data. Use only read-only production checks.

The [older Render TEST frontend](https://vip-transfer-dalaman-test.onrender.com) still deploys from the TEST branch. Its [API](https://vip-transfer-dalaman-api-test.onrender.com) cannot use the [former Render TEST database](https://dashboard.render.com/d/dpg-dbt0p3l6e07s73b40okg-a). The 13 December record identified that database's planned expiry as 15 December 2026 at 19:48 UTC. Keep those links for historical deployment evidence. Use Railway for current deployed API acceptance.

The [original launch plan](https://github.com/Alisnmez/vip-transfer-dalaman/blob/627d59983f26bbd299edcc25f456e0f6d807c6f2/docs/DEPLOYMENT_WORKFLOW.md#environments) proposed a `staging` branch and release from `main`. Those names do not describe the current Render targets. The current DW-02 authorization covers the existing TEST branch and requires separate owner approval for new branches, production releases, infrastructure changes and spending.

## Change → release workflow

1. Reproduce the issue against the current TEST head. Keep the change scoped and run targeted regression, lint, build and the relevant isolated CI jobs.
2. Check the TEST deployment SHA before real-browser acceptance. Record which tests used local fixtures and which ran against the deployed TEST site.
3. For production, obtain explicit owner approval for the specific change. Compare the candidate with the production base and publish only the approved scope.
4. Verify the deployed service and public behaviour without writing live bookings. Record release SHA, checks, deploy ID and rollback point.

## Database rules

- Use separate TEST and production databases, credentials and API URLs. Keep secrets, customer data and database dumps out of Git.
- The repo includes [versioned Flyway migrations](../src/main/resources/db/migration). CI tests migrations and Hibernate schema validation against disposable PostgreSQL. Repository configuration defaults Flyway to disabled, so verify the target configuration separately.
- Before a schema change or cutover, inventory the target schema, take an authorized backup, prove its restore on an isolated database, and check app/schema compatibility. An application rollback does not reverse database changes.
- Follow the [Flyway rollout](FLYWAY_ROLLOUT.md) for baseline procedure, the [read-only schema audit](sql/postgres_booking_readonly_audit.sql) for inventory and the [migration plan](POSTGRES_MIGRATION_PLAN.md) for historical rationale. The [release gate](DATABASE_MIGRATION_RELEASE_GATE.md) preserves the booking and backup acceptance criteria.

## Emergency hotfix

Follow the approval and branch rules above before using the historical hotfix steps below.

1. Reproduce and classify severity; if customer data or payment/security is affected, contain the issue first.
2. Branch from current production release, make the smallest safe fix, add regression test.
3. Run CI and staging smoke/E2E as far as incident urgency allows; obtain release approval.
4. Deploy to production and verify; merge the fix back into staging/development branches to avoid regression.
5. Document incident and root cause. For DB incidents use the approved backup/restore procedure; never restore over production casually.

## Release checklist

- [ ] Production and staging frontend/backend/DB resources are separate.
- [ ] Verify review, CI gates and applicable branch protections on the actual TEST and production refs.
- [ ] Production secrets, CORS origins, HTTPS, admin access and monitoring are checked.
- [ ] Real business prices, vehicle capacities, cash payment and cancellation terms approved.
- [ ] Database schema inventory, backup, isolated restore and migration tests passed.
- [ ] Automated CI and real-browser E2E passed on the **deployed staging SHA**.
- [ ] Mobile, network interruption, idempotency and admin permissions tested.
- [ ] Legal/contact content, production domain, robots/sitemap/canonical and consent tested.
- [ ] Release owner approves deployment; post-deploy checks and rollback instructions ready.

## Known limitations

Record deployed browser checks separately from fixture CI. Confirm managed backup retention and instance limits from the selected plan before any purchase.


## Production budget and access decision — 2026-11-17

- Owner's working target: **approximately USD 31/month for backend + database**; total spending target approximately EUR 25–30/month. **Not a purchase authorization.** Confirm official prices, currency conversion, taxes, domain, email mailbox and backup costs before ordering.
- Candidate split to evaluate: Render paid Spring Boot backend with more RAM (indicative USD 25/month) + entry-level managed Render PostgreSQL (indicative USD 6/month). The small DB tier is **not approved for production** until storage, backup/restore, retention, connection and performance limits are checked. React static hosting and free-tier transactional email are separate assumptions, not guaranteed unlimited free services.
- Alternative split: smaller backend + larger managed PostgreSQL; choose only after measuring Java memory/CPU and DB needs under realistic traffic. Avoid treating a 512 MB JVM as production-ready without tests.
- Current confirmed access: GitHub repository and Render workspace `Ali's workspace` (workspace ID `tea-dbt0muvf3r2c73bjjde0`); existing staging frontend, API and test DB visible. Direct read-only SQL query from hosted Render connector **failed** because of database network allowlist/SSL restrictions. Do not weaken DB network rules or expose credentials to solve this.
- Desired phone-driven workflow: requested change → GitHub commit/PR → CI → staging deploy → synthetic E2E → explicit owner production release approval → production deploy and health check. Tool availability and permissions must be verified each session; do not promise unconditional access.
- Production release prerequisites: distinct staging/production secrets and DB, verified backup **and restore**, monitored email provider and reply-to, branch protection, least-privilege credentials, deployment/rollback checklist, and approved customer-facing content.
- **No paid resource, production deployment or database mutation has been performed under this plan.**
