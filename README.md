![DalamanWay booking platform — portfolio illustration](docs/portfolio-banner.svg)

# DalamanWay — airport transfer booking platform

**Live product:** [dalamanway.com](https://dalamanway.com/) · **Engineering case study:** [architecture and quality decisions](https://github.com/Alisnmez/Alisnmez/blob/main/case-studies/dalamanway.md)

A full-stack travel reservation platform built to make route-based transfer pricing, customer bookings and booking administration consistent across the web interface, API and database.

| Backend | Frontend | Data | Quality and delivery |
| --- | --- | --- | --- |
| Java 21, Spring Boot 3.5, Spring Security, JPA | React, TypeScript, Vite | PostgreSQL, Flyway | Maven, JUnit, Playwright, GitHub Actions, Railway |

## Architecture

```mermaid
flowchart LR
    A[Customer or admin] --> B[React and TypeScript]
    B --> C[Spring Boot REST API]
    C --> D[Booking and pricing logic]
    D --> E[(PostgreSQL)]
    F[Automated checks] --> G[Staging and release review]
```

## Product and engineering highlights

- Multilingual booking journeys, route and vehicle pricing, and administration.
- Server-side request validation and authorization.
- Consistent business rules across the API and user interface.
- Retry and duplicate booking scenarios treated as reliability requirements.
- Database migrations managed through Flyway. Review SQL access patterns and ORM queries, including potential N+1 queries, before claiming performance improvement.
- Environment separation, automated tests and review-based release decisions.

## Code tour

| Item | Where to start |
| --- | --- |
| Backend application | [src/main](src/main) |
| Frontend | [frontend](frontend) |
| Booking integration tests | [BookingIntegrationTests.java](src/test/java/com/viptransfer/booking/BookingIntegrationTests.java) |
| Pricing tests | [TransferPricingServiceTests.java](src/test/java/com/viptransfer/booking/TransferPricingServiceTests.java) |
| Browser booking checks | [booking-smoke.spec.mjs](frontend/e2e/booking-smoke.spec.mjs) |
| CI | [Build checks](.github/workflows/ci.yml) |

## Working locally

Use Java 21, a supported Node.js version (CI uses Node 22), and a disposable PostgreSQL instance. Configure a separate local database and application credentials using the project's environment configuration. Never reuse live customer data or production credentials.

```bash
./mvnw test
cd frontend
npm ci
npm run lint
npm test
npm run build
```

The backend tests require an isolated database configuration; the CI workflow documents the disposable PostgreSQL setup. Browser checks should use a staging or local test environment and synthetic data only.

## Development approach

I set requirements, scope and acceptance criteria; review AI-assisted implementation and tests; investigate failures before choosing a fix; and make release decisions. Project evidence is linked above instead of relying on invented performance or usage statistics.

This README describes the project at a high level. Customer data, credentials and production operations are not part of this portfolio explanation.
