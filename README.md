# Smart Canteen Management System

## Android app (beta)

[![Download Android APK](https://img.shields.io/badge/Download-Android%20APK-2ea44f?style=for-the-badge&logo=android&logoColor=white)](https://github.com/SmartCanteenSystem/SmartCanteenSystem/releases/download/android-v1.0.0-beta/SmartCanteen.apk)

[Direct APK download](https://github.com/SmartCanteenSystem/SmartCanteenSystem/releases/download/android-v1.0.0-beta/SmartCanteen.apk) · [All releases and checksums](https://github.com/SmartCanteenSystem/SmartCanteenSystem/releases)

1. Open the APK link on your Android phone; no ZIP extraction is needed.
2. Open the downloaded file and follow Android's installation prompts. Allow installation from the trusted source only if required; turn that permission off afterward.
3. Launch Smart Canteen and sign in.

This is a debug beta for testing, not an approved production release. Future Android version tags (`android-v*`) on reviewed main history prepare draft APK releases for the maintainer to approve. The signing key must be managed consistently before distributing stable updates.

[Production service and database setup](docs/production.md) · The root Docker build uses the authenticated Spring Boot API. The static preview remains a separate simulation.

[Payment setup and recovery](docs/payment-readiness.md) · Razorpay defaults to off. The preview uses simulated transactions.

[v1.00 classroom walkthrough and pilot checklist](docs/v1-demo.md)

[Start the academic demo](docs/evaluator.md) · [Design diagrams](docs/design.md) · [API inventory](docs/routes.md) · [Verification and limits](docs/evidence.md)

[Build and rehearse the single-JAR release](docs/release.md)

[Vercel demo setup](docs/vercel.md)
A solo, Codex-assisted academic project for C-DAC PGCP-AC at MET Nashik. The goal is a responsive canteen application where students, teachers, and general customers can find available food and staff can manage orders through pickup.

[Campus rewards and updates](docs/campus.md) include student coupons, private dish ratings, personalised picks and the order inbox. See [issue #37](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/37).

[Break pickup and kitchen controls](docs/breaks.md) include pickup targets, pause and resume, portion totals and a refreshed custom cursor. See [issue #35](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/35).

[Order history and refund guide](docs/order-care.md) · [Five-minute evaluator walkthrough](docs/demo.md) · [OpenAPI contract](docs/openapi.yaml)

## Run the catalog demo

Customers can browse dishes, add to a [persistent cart](docs/cart.md) and confirm updated prices. Operators manage the catalog. Customers can [review and place unpaid orders](docs/orders.md). [Kitchen staff](docs/kitchen.md) can process verified orders. The responsive menu includes campus picks, browser-local favourites and quick quantity changes. [Razorpay Test Mode](docs/test-payments.md) is disabled by default. [Cash codes and staff-reviewed UPI](docs/counter.md) are available. Customers can show a [pickup pass and download receipts](docs/pickup.md). Track [issue #15](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/15) for acceptance evidence.

Use JDK 21, Node 24, PostgreSQL 16 and a Bash shell. Create empty databases named `canteen` and `canteen_test` owned by a local login named `canteen`. Use a separate database for tests because they insert accounts. The Maven wrapper downloads Maven on first use. Windows users can use Git Bash or set the same variables in PowerShell and run `mvnw.cmd`.

### Terminal 1 · API

From the repository root, supply the local database password and a new private demo administrator password of 12–72 ASCII characters. Never commit the values.

```bash
cd backend
read -rsp 'PostgreSQL password ' DB_PASSWORD && export DB_PASSWORD
DB_URL=jdbc:postgresql://localhost:5432/canteen_test sh mvnw verify
export JWT_SECRET="$(openssl rand -hex 32)"
export ADMIN_EMAIL=operator@example.test
read -rsp 'New administrator password ' ADMIN_PASSWORD && export ADMIN_PASSWORD
SPRING_PROFILES_ACTIVE=demo sh mvnw spring-boot:run
```

The API defaults to `jdbc:postgresql://localhost:5432/canteen`. Override with `DB_URL` and `DB_USER`. Check `http://localhost:8080/actuator/health` for UP. Flyway installs the schema and, with the demo profile, 40 dishes once. Keep using the same profile on that database. Omit both admin variables after provisioning. Setup never resets an existing password or promotes an existing customer.

### Terminal 2 · Web

```bash
cd frontend
npm ci
npm test
npm run contract
npm run build
npm run dev
```

Open http://localhost:5173 with both ports 5173 and 8080 free. For a different browser origin set `FRONTEND_ORIGIN` to its exact scheme, hostname and port before starting Spring Boot. Create a student account with a 10+ character password, search for Misal, then choose Snacks and Available. In a second window sign in as the operator and mark Nashik Misal Pav sold out. Refresh the first menu or wait 15 seconds. Clear the availability filter to see the sold-out dish. Restart the API and sign in again to verify persistence.

Use **Add category** and **Add item** to test creation. Edit a dish to change its price or category. Delete test items before removing their category. Duplicate names within a category and removal of referenced categories return HTTP 409.

### Implementation

The React client keeps the 30-minute JWT in memory. The browser restores sign-in using an HttpOnly device cookie and a matching ID in local storage. Requests renew access before expiry. Device access expires after 365 days without renewal, on logout or on password reset. Sign-out clears local access. New customer registrations with name, mobile and avatar show a private recovery code. Save it before returning to sign-in. Resetting a password invalidates existing sessions and replaces the code. Existing customers can sign in and choose Profile → Password recovery to generate a code with their current password. Successful sign-out also revokes the session on the server. See [audit and security checks](docs/audit.md). Customer roles are self-declared and have equal permissions. Only administrators can write to the catalog. The demo loads the catalog into memory for filtering and nine-item pages.

Spring modules share PostgreSQL. Identity owns `POST /api/register`, `POST /api/login` and `GET /api/me`. Catalog exposes authenticated reads under `/api/categories` and `/api/items`, including `GET /api/items/{id}`. Admins use POST on the corresponding `/api/admin` collections, PUT or DELETE on individual IDs and PATCH on `/api/admin/items/{id}/availability`.

## Project documents

| To find | Open |
| --- | --- |
| Approved scope, roles, business rules, and development workflow | [Contributor guide](AGENTS.md) |
| The goal and acceptance check for each micro-version | [Development backlog](TODO.md) |
| Verified release evidence, pending decisions, and the next action | [Progress record](PROGRESS.md) |
| What changed in each release | [Changelog](CHANGELOG.md) |

Dishes have links such as `/#/items/1`. Sign in when opening a link in another tab. Missing entries offer a way back to the filtered menu. GET `/api/items` also supports optional `q`, `categoryId` and `available` query parameters.

### Concurrent admin edits

Read the numeric `version` from the category or dish you opened. Send that value, including zero, as `X-Catalog-Version` on PUT, PATCH and DELETE. POST creates a new record without a version. A missing version returns 428, a stale one returns 412 and a deleted entry returns 404. Duplicate names and referenced categories still return 409.

To check this, open the same dish in two admin sessions. Change availability in one session, then save a price change from the other. The second editor keeps the draft and shows a warning. Copy any edits you want to reuse before selecting **Discard draft and load latest**. Reapply them to the refreshed record and save.
