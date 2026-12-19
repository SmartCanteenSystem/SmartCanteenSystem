# Evaluator walkthrough

Allow five minutes after [setup](../README.md). Use an empty demo database, two independent browser windows and a new student address. Keep the operator password off screen.

| Elapsed | Action | Expected result |
| --- | --- | --- |
| 0–1 min | In the phone window create a Student account. Sign out and sign in again. | Forty demo dishes appear. Vada Pav is sold out. The customer has no editing controls. |
| 1–2 min | Search for Misal, select Snacks and Available. Open the dish link and use browser Back. | Only Nashik Misal Pav at ₹55 matches. Back keeps the search and filters. |
| 2–3 min | Sign in as the operator in the other window. Mark Misal sold out. Refresh the first window and then clear its availability filter. | The filtered result disappears and then returns with a Sold out label. Restore availability. |
| 3–4 min | Create the Specials category and add Lime Soda at ₹23.50. Edit its price to ₹24.50. Refresh and search from the customer window after clearing filters. | The customer sees the new price. Copy the dish link. |
| 4–5 min | Delete Lime Soda and then Specials. Open the copied link while signed in and select Back to menu. | The removed dish has a recovery screen. The original catalog remains available. |

For the persistence check, restart the API before deleting Lime Soda. Use the same database and demo profile, then sign in again. Verify the edited price survives. Do not switch an existing non-demo database to the demo profile.

## Repeatable verification

Use Node 24, JDK 21, Bash, OpenSSL, curl and a disposable PostgreSQL 16 database owned by the configured database user. Build the application first. Keep this smoke database separate from the integration test database. The smoke script changes demo records and creates throwaway accounts.

```bash
(cd frontend && npm ci && npm test && npm run contract && npm run build && npx playwright install chromium)
(cd backend && sh mvnw -B -DskipTests package)
export DB_URL=jdbc:postgresql://localhost:5432/canteen_smoke
export DB_USER=canteen
read -rsp 'Disposable database password ' DB_PASSWORD && export DB_PASSWORD
SMOKE_TEST_DB=yes bash scripts/smoke.sh
```

The script checks startup twice, then drives a 375px customer window and a desktop administrator window. It exercises registration, search, display, navigation, duplicate category feedback, creation, editing, availability, deletion, stale links and session recovery. The expiry check intercepts one request with HTTP 401. It does not wait 30 minutes. The server tests independently reject malformed tokens and check permissions for all five roles.

## Evidence and limits

Use the [application workflow](../.github/workflows/application.yml) and [submission issue](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/15) for exact revisions and run links. The college grading rubric and evaluator environment have not been supplied. No payment provider or real order is needed for this demonstration. The hosted review copy uses browser-local sample data. Run the two services for the actual JWT and PostgreSQL flow.
