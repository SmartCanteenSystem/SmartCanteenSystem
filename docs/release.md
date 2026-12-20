# Phase 19 · Release rehearsal

## Selected setup

Use one Java 21 process serving the React build and /api, plus persistent PostgreSQL 16. Prathu delegated the choice for the college rehearsal. The evaluator starts one application, and the browser needs no separate API origin. A split static host would still need a JVM, database, CORS configuration and two releases. The existing Vercel demo stores sample data in the browser and cannot verify server transactions. Local rehearsal requires no hosting purchase. A public JVM, database, backups and domain may cost money and require a separate decision.

## Configuration owners

| Environment | Owner | Settings |
| --- | --- | --- |
| Local | Developer | JDK 21, Node 24, DB_URL, DB_USER, DB_PASSWORD, JWT_SECRET (at least 32 random bytes), FRONTEND_ORIGIN matching Vite or the bundled site |
| CI | Repository maintainer | Disposable canteen_test on localhost, SMOKE_TEST_DB=yes, generated identities and secrets. Never use an existing campus database. |
| Evaluator demo | Presenter | SPRING_PROFILES_ACTIVE=demo on loopback only, separate empty database, FRONTEND_ORIGIN=http://127.0.0.1:8080, SERVER_ADDRESS=127.0.0.1. Set STAFF_EMAIL, STAFF_PASSWORD, ADMIN_EMAIL and ADMIN_PASSWORD for initial provisioning. |
| Deployment rehearsal | Operator | SPRING_PROFILES_ACTIVE=production, exact HTTPS FRONTEND_ORIGIN, SERVER_PORT, DB_USER, DB_PASSWORD, JWT_SECRET and DB_URL with sslmode=verify-full and sslrootcert pointing to the trusted CA file. Use a dedicated database account with migration permissions. |

Inject secrets at runtime. Keep them out of Git, static assets and logs. Remove provisioning credentials after first boot. Use a separate database for demo migrations. Keep JWT_SECRET stable across planned restarts.

## Build and verify

From a clean checkout record the commit with `git rev-parse HEAD`. With the test database variables set as in the README, run:

```bash
bash scripts/package.sh
cd backend/target/release
sha256sum -c SHA256SUMS
```

The script runs npm ci and npm run build, then sh mvnw -B clean package -Pbundle inside backend. CI runs Maven verify separately and passes -DskipTests for packaging. Archive canteen.jar and SHA256SUMS together under the recorded commit. Switch to the intended runtime settings before running `java -jar canteen.jar`. Confirm /actuator/health, /, /canteen.svg and a real /#/items/{id} after login and refresh. Preserve the hash route and forward /api intact through the same HTTPS origin. Do not substitute index.html for API errors.

## Evidence and limits

Use the Application run on the exact PR head. On Linux with Docker, OpenSSL, PostgreSQL client tools, Java 21, Node 24 and Python 3, install Playwright Chromium and Firefox with dependencies in frontend. Use a fresh local database owned by canteen with permission to create temporary databases. Run from the root with DB_PASSWORD set:

```bash
DB_URL=jdbc:postgresql://localhost:5432/canteen_test SMOKE_TEST_DB=yes REHEARSE_DB=yes bash scripts/smoke.sh
```

- The original Chromium flow covers cart conflicts, refunds and sales reconciliation. The bundled Chromium and Firefox runs at 360 × 740 print engine versions and individual pass lines. They exercise Tab focus, Enter, invalid cash code correction, interrupted checkout, staff transitions, replacement pickup pass, receipt and CSV. These are automated browser checks. Real-device Safari and manual screen reader checks remain open.
- The TLS exercise starts a fresh loopback PostgreSQL container with a temporary certificate. It checks production-profile health, encrypted JDBC sessions and unique successful migrations. The separate demo restart checks that Flyway has nothing left to apply.
- POST /api/payments/webhook must return 503 with test payments disabled. Backend tests use payment doubles. Before provider testing, configure the exact external HTTPS webhook path in Razorpay Test Mode, set RAZORPAY_TEST_ENABLED, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a distinct RAZORPAY_WEBHOOK_SECRET on the backend only. Verify a signed delivery and duplicate handling with the provider before claiming integration. External callbacks, Google sign-in and account recovery remain pending.

## Recovery

Before an upgrade pause new orders, drain writes, retain the known working artifact and settings, and take a protected PostgreSQL backup. Restore into a separate database and verify it before cutover. See [recovery checks](reliability.md) for the restart and isolated restore drill. It compares Flyway history, counts, order lines, payments and refunds and runs the load fixture on the copy. Never run rehearsal scripts against live data.

Phase 19 introduces no migration. For a packaging regression revert to the previous reviewed client and API together (Phase 18 commit aa622e1, separate frontend). For an incompatible future migration keep traffic paused, restore the matching snapshot into a new database, reconcile any post-snapshot orders and provider events, then switch the previous application to that database. Verify health, totals and pickup state before reopening. Never edit applied migrations or repeat charges during recovery.
