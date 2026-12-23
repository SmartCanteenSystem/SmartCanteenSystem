# Smart Canteen production deployment

Deploy the repository root as a single web service. The Docker image serves React and Spring Boot on the same HTTPS origin and uses an independent persistent PostgreSQL database. It starts the production profile and reads PORT. The UI opens at sign-in. Demo role switching and simulated payments are absent. Production migration V19 imports 100 vegetarian starter dishes with sample prices and availability off. Existing names are skipped across categories, ignoring case and surrounding spaces. Review each price, recipe, dietary label and description before enabling sales. Restarts preserve edits and deletions. Existing browser demo accounts, orders and payments are never imported.

## Railway service

1. Check the workspace plan and resource limits before provisioning. Use a dedicated PostgreSQL database with persistent storage, a backup plan and a verified server certificate. Keep database access private. Use an independent database for any prior Test Mode transactions.
2. Connect the approved GitHub revision at repository root. Use the included Dockerfile and railway.json. Generate an HTTPS domain for the service. Use that domain for FRONTEND_ORIGIN. Leave the platform port and container startup command intact.
3. Configure backend variables using private references. Never supply connection passwords in the JDBC URL or frontend bundle.

| Variable | Value |
| --- | --- |
| DB_URL | JDBC form jdbc:postgresql://HOST:PORT/DATABASE?sslmode=verify-full with a trusted CA for that hostname. Supply sslrootcert when required. |
| DB_USER, DB_PASSWORD | Dedicated PostgreSQL login with Flyway migration privileges. Reference the database service variables. |
| JWT_SECRET | Generate at least 32 random bytes once and retain across restarts. Never store it in source control. |
| FRONTEND_ORIGIN | Exact HTTPS origin with no trailing slash |
| ADMIN_EMAIL, ADMIN_PASSWORD | Private operator account for initial provisioning |
| STAFF_EMAIL, STAFF_PASSWORD | Separate counter and kitchen account for initial provisioning |
| RAZORPAY_MODE | off until separate provider acceptance and activation |

4. Use unique 12–72 character passwords for both operators. Confirm both logins, remove provisioning credentials from the environment and restart. Provisioning does not change existing passwords. Load only approved menu items, prices and availability via the admin account.
5. Confirm /actuator/health returns UP, the root displays sign-in and anonymous /api/items returns 401. Verify a customer cannot edit the catalog. Verify a restart preserves the catalog and accounts. Keep the static demo separate. Share the service URL only after checking the deployment and operator access.

## Rehearsal and recovery

The Application production job builds the actual image, runs it as a non-root user with a temporary PostgreSQL TLS certificate and verifies login, catalog writes, role denial, checkout and restart. Reproduce on Linux with Docker, Python 3, OpenSSL and curl from the repository root:

```bash
docker build -t canteen-production:ci .
PRODUCTION_IMAGE=canteen-production:ci bash scripts/tls-rehearsal.sh
```

This exercise creates and removes its own containers. It does not reuse the hosted database. Do not run evaluator reset scripts against production. If a deploy fails, keep traffic on the previous healthy release. Preserve the database and review [recovery](release.md) before reverting migrations. Follow [payment readiness](payment-readiness.md) separately. Never switch a real checkout to demo storage.

## UPI checkout

Set UPI_ID and UPI_PAYEE together on the application service to the approved public receiving address and name. Authenticated customers see them in checkout. With either absent, use the counter QR. When RAZORPAY_MODE is off, the Razorpay button is disabled. With live credentials configured as described in [payment readiness](payment-readiness.md), customers can choose Place & pay with Razorpay during review. The order is saved before the real payment prompt. Declining leaves it pending. After checkout the tracker reads the server status and attempts a single recovery lookup after about two minutes if still open and visible.

Check the name shown by the receiving bank before taking orders. A QR scan, app return or submitted 12-digit UTR does not settle an order. Staff must match successful credit, amount and reference against the canteen account. If a payment is disputed, check the credit before asking for another payment.

