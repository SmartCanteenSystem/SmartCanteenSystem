# Changelog

## Unreleased · v0.0.303 UPI checkout

Add order-specific UPI links and QR codes with staff verification. Show Razorpay as coming soon when disabled.

## Unreleased · v0.0.302 production service

Add a non-root Java 21 container, Railway health check and production-profile login, order and persistence tests.

## Unreleased · v0.0.301 payment readiness

Separate Razorpay test and live configurations with live activation disabled by default. Add checkout amount validation, payment recovery and refund confirmations. V18 isolates databases by mode.

## v0.0.300 · Academic release candidate

[Evaluator kit](docs/evaluator.md) with a disposable database, [architecture and sequence diagrams](docs/design.md), runtime OpenAPI coverage, credential checks and a [verification index](docs/evidence.md). No schema or customer workflow change.

## Unreleased · Phase 19 candidate

[Release rehearsal](docs/release.md) adds visible keyboard focus, kitchen order search, status announcements, checkout recovery and a same-origin Spring Boot package with browser and PostgreSQL checks.

## Unreleased · Phase 18 candidate

[PostgreSQL reliability](docs/reliability.md) adds stale payment lookup, bounded legacy order offsets, query indexes, concurrent checkout checks and a disposable restore and restart rehearsal.

## Unreleased · Phase 17 candidate

[Audit history](docs/audit.md) adds admin-only search, login limits, JWT sign-out, configuration checks and 30-day code retention. Existing sessions require a fresh sign-in.

## Unreleased · v0.0.240 candidate

[Administrator sales reporting](docs/sales.md) adds IST periods, daily and payment breakdowns, historical dish totals, current queues and safe CSV export.

## Unreleased · v0.0.225 candidate

[Campus rewards and updates](docs/campus.md) include student coupons, private dish ratings, personalised picks and the order inbox. See [issue #37](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/37).

## Unreleased · v0.0.210 candidate

[Break pickup and kitchen controls](docs/breaks.md) include pickup targets, pause and resume, portion totals and a refreshed custom cursor. See [issue #35](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/35).

## Unreleased · v0.0.195 candidate

[Issue #33](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/33) adds [QR pickup and receipts](docs/pickup.md), ready-first order updates, stable history pagination, quick search, a desktop cursor switch and grid or list layouts.

## Unreleased · v0.0.180 candidate

[Issue #31](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/31) adds campus discovery, mobile navigation, profile shortcuts, order history, reorder and [refund tracking](docs/order-care.md).

## Unreleased · v0.0.165 candidate

[Issue #29](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/29) expands the demo menu to 40 items, adds a masonry layout and a saved light or dark theme with a reduced-motion fallback. Counter payments add independent UPI review and customer-entered cash codes.

## Unreleased · v0.0.150 candidate

[Issue #27](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/27) adds a mobile menu with illustrated dishes, favourites, category filters and inline cart controls. Server-verified Razorpay Test Mode checkout awaits provider testing.

## v0.0.135 kitchen

[Issue #24](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/24) adds private staff access, verified kitchen stages and owner-only order timelines.

## v0.0.120 checkout

[Issue #22](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/22) adds reviewed checkout, deduplicated placement, historical line prices and customer order details.

## v0.0.105

[Issue #21](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/21) adds customer cart persistence, atomic additions, quantity controls, pricing review and unavailable-item recovery.

## v0.0.90

Added shareable dish links, removed-item recovery, API filters, browser origin rules, OpenAPI, five-role authorization tests and a reproducible Chromium walkthrough. [Submission evidence](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/15)

## Earlier catalog increments

[Issue #17](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/17) protects category and menu changes from stale writes. Editors can keep their draft or reload the latest saved entry.

[Issue #15](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/15) adds a runnable Spring Boot and React catalog demo, PostgreSQL migrations, JWT login, customer filters and administrator editing.

## v0.0.6

Added a GitHub issue form for a micro-version. It requires a version, goal, acceptance criteria, and test plan. [Issue #11](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/11)

## v0.0.5

Expanded the README with the current project status, the planned customer and administrator demo, and links to the development documents. [Issue #9](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/9)

## v0.0.4

Started this changelog with a release-by-release account of the repository's development. [Issue #7](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/7)

## v0.0.3

Added a progress record with verified release evidence, pending decisions, and instructions for resuming work in a new Codex session. [PR #6](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/6)

## v0.0.2

Published the 300-version development backlog with a goal and acceptance check for each version and a defined scope for the v0.0.90 submission. [PR #4](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/4)

## v0.0.1

Documented the project's scope, roles, payment rules, and release workflow in `AGENTS.md`. Added a GitHub Actions check for required documentation on pull requests. [PR #2](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/2)
