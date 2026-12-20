# Phase 18 · PostgreSQL and recovery

## Schema at a glance

The submission tag v0.0.90 contains the same V1, V2 and V4 migrations as this branch. V3 is optional demo data. The upgrade test migrates an isolated schema through V4, inserts a user, category and priced item, applies subsequent migrations, validates and repeats migration with zero pending changes.

| Proposed table | Migration and owner | Purpose or implementation status |
| --- | --- | --- |
| users | V1 identity | Unique normalized sign-in and role |
| categories | V2, V4 catalog | Versioned groups |
| menu_items | V2, V4, V11 catalog | Price, availability, diet and edit version |
| carts | V5 cart | One concurrency version per customer |
| cart_items | V5 cart | Saved price and quantity |
| orders | V6, V7, V14, V15 checkout | Unique request per owner, total, payment state, pickup slot and coupon |
| order_items | V6 orders | Purchased name, price and quantity independent of future menu edits |
| payments | V8, V10 payments | Pending attempt and verified amount in paise |
| refunds | V11 order care | One reversal per order and payment |
| verification_otps | V10 counter | Time-limited cash confirmation |
| refresh_tokens | Deferred, identity | No refresh flow. V16 revoked_sessions denies signed-out bearer IDs |
| pickup_qr | V13 pickup | Single-use pass and collection evidence |
| notifications | Derived, campus | Inbox reads order history and refunds. No separate delivery queue |
| feedback | V15 campus | Private stars stored on the purchased line |
| audit_logs | V16 audit | Committed events without request payloads |
| order_status_history | V6 kitchen | Transition, actor and time |

V8 payment_events deduplicates provider deliveries. V14 kitchen_service tracks pause state. V17 adds indexes for unavailable dishes by category, active stage, chronological customer history and reporting windows. The web client reads ten orders per page using before. Legacy offsets above 1,000 return 400. Use the last visible order ID as the cursor.

## Recovery procedure

- A customer retries placement with the same request ID and review. An injected cart clear failure tests rollback across the whole transaction. Two simultaneous submissions race a separate availability update. Either one order survives or the cart stays intact.
- For a missing callback or verification timeout, an authenticated administrator can POST /api/admin/payments/{order}/reconcile with the internal order UUID. Only pending Razorpay Test Mode orders at least two minutes old qualify. It reads [provider order payments](https://razorpay.com/docs/api/orders/fetch-payments/) and independently verifies a single captured payment. It never initiates a charge. PENDING means retry later. VERIFIED means check the order history. NOT_ELIGIBLE includes already settled and too recent attempts. Investigate a 409 or any ambiguous provider result. A 502 can be retried. Provider order creation without a stored provider ID needs manual investigation.
- If the first refund request times out, staff must look up the original refund ID in the test provider dashboard and reconcile that reference in the existing refund queue. A missing reference cannot resubmit a SUBMITTED refund. Provider tests use mocks and do not establish live settlement.
- Cash and pickup codes keep the 30-day closure and expiry rule. The retention tests cover active orders, recent closures and old closures. Payments and audit events remain.

## Reproduce

Use a fresh disposable PostgreSQL 16 service on localhost port 5432. The database must be canteen_test. Set DB_URL to jdbc:postgresql://localhost:5432/canteen_test and supply DB_PASSWORD privately. Use a disposable database owner with CREATEDB for the restore rehearsal. Install matching or newer PostgreSQL client tools, Python 3, Java 21, Node 24 and Chromium for Playwright.

1. In backend, run sh mvnw -B verify with a separate fresh test database for integration tests. In frontend run npm ci, npm test, npm run contract, npm run build and npx playwright install chromium.
2. From the root with the fresh smoke database run SMOKE_TEST_DB=yes REHEARSE_DB=yes bash scripts/smoke.sh. CI runs the extra steps automatically. Do not use a production database.
3. The script restarts the API after creating a synthetic pending cash order. It checks the same order and attempt after a fresh login. A barrier starts 60 concurrent authenticated reads split equally across menu, categories and history for one test account. It measures a short loopback burst, not sustained capacity or 60 different sessions.
4. A streamed pg_dump reloads into an empty random database. Flyway checksums, counts, order amounts, line quantities, payments and refunds must match. Only the restored copy receives the synthetic 500-user, 10,000-item, 30,000-order and 30,000-payment fixture. Queries run with and without V17 indexes, compare ordered results and emit EXPLAIN ANALYZE BUFFERS output. Fixture writes roll back and the scratch database is dropped on exit. The separate load and SQL exercises measure different workloads.

## Measurement record

[Initial paired run](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50622319216) on PostgreSQL 16, using one warm execution per plan. These samples are diagnostic, not production guarantees. The sales probe measures the verified collections leg of daily reporting, not the entire dashboard request.

| Probe | Before | After | Observed plan |
| --- | ---: | ---: | --- |
| Category and literal search, all items available | 0.342 ms | 0.480 ms | Both used unique_dish and 102 shared buffer hits. Removed the unused broad index. The revised fixture tests a 10% unavailable subset. |
| Paid kitchen queue, 20 rows | 0.085 ms | 0.067 ms | kitchen_stage reduced shared hits from 66 to 63. |
| Customer cursor, 10 rows | 0.070 ms | 0.086 ms | customer_history removed the extra sort. This sample did not show a latency reduction. |
| Daily collections, 288 payments | 6.418 ms | 0.319 ms | sales_verified replaced a sequential scan. Shared hits fell from 429 to 9. |

The first burst completed 60 of 60 requests with median 252.9 ms and p95 325.6 ms. Check the latest PR run for the revised stock filter and current timings. The tests require identical results, not a machine-specific speed threshold.
