# Smart Canteen · Evaluator runbook

**Prathamesh Jadhav · PGCP-AC · MET Nashik · August 2026**

Students have a short break. They need to know what is available, how much they owe and when they can collect. The counter needs proof of payment and a way to prevent a second handover.

## Start a clean session

Use Bash on Linux with Java 21, Node 24, Python 3, Docker, OpenSSL and sha256sum. Allow downloads for Maven, npm and postgres:16. Free port 8080. Use a fresh checkout of the verified tag, or the PR head for pre-release assessment. Run in a clean terminal without external Spring configuration.

```bash
git rev-parse HEAD
bash scripts/package.sh -DskipTests
bash scripts/evaluator.sh
```

Packaging here assumes the separate [CI test run](evidence.md) for that revision. The script checks the JAR checksum and starts a new loopback-only PostgreSQL container on an assigned port. Enter two different disposable passwords when prompted, admin first and staff second. Use 12–72 visible ASCII characters without spaces. No real accounts, banking details or payments.

After startup check [health](http://127.0.0.1:8080/actuator/health) for UP. Open [Smart Canteen](http://127.0.0.1:8080/) in three separate browser profiles. Use the accounts below only on the local demo.

| Window | Identity | Starting check |
| --- | --- | --- |
| Customer | Register student@example.test as Student with a temporary password | 40 dishes, no privileged actions |
| Staff | Sign in as staff@example.test | Counter payments and kitchen queue |
| Admin | Sign in as admin@example.test | Catalog, audit and sales |

## Five-minute placement demonstration

| Time | Action | What to explain or show |
| --- | --- | --- |
| 0:00–0:35 | Show Vada Pav sold out and find Nashik Misal Pav. | Students see availability before joining the queue. React calls the same origin as the API. |
| 0:35–1:10 | Add one Misal. Review ₹55 with earliest pickup and no coupon. Place once. | The server validates prices and snapshots the purchased line. Note the order prefix. |
| 1:10–1:55 | Choose Pay at counter. Refresh the kitchen before confirmation. Simulate receipt of ₹55, issue the code privately, then enter it as customer. | The unpaid order is absent from the kitchen. A verified transaction admits it. Keep codes off recordings. |
| 1:55–2:45 | Staff search by order prefix, accept, start preparing and mark ready. | Expected-state checks reject stale transitions. A paid cancellation is staff-only before preparation. |
| 2:45–3:40 | Customer opens the pickup pass. Staff check the code manually and confirm collection. Open the receipt. | Pickup is distinct from cash verification. A used pass cannot be collected twice. |
| 3:40–4:20 | Admin refreshes sales, selects Methods, exports CSV and checks audit. | For this single completed order expect one cash payment, ₹55 gross and net, zero returned. The reporting day follows India time. |
| 4:20–5:00 | Show the [design](design.md), [API](routes.md) and [test results](evidence.md). | Explain why the server owns verification, how retries work and what still requires real provider testing. |

### Additional checks

- Reload during checkout and use Resume checkout. Sign in again only after expiry. After placing an order, resume it without creating another. Reload during pickup and request a replacement pass.
- For a refund, place a second identical order and verify simulated cash. Staff cancel before preparation. Simulate returning the money, enter a unique fictional receipt number, and confirm the full return. Check My refunds and refresh sales. Gross ₹110 less ₹55 returned leaves ₹55 net.
- Register Teacher and General Customer accounts separately. Neither should see the student's orders. For catalog editing use the [original walkthrough](demo.md) after the financial demo so the test price stays fixed.

## Reset and troubleshoot

Stop the launcher with Ctrl+C. It removes only the container it created. Close the disposable browser profiles to clear saved preferences. Rerun the launcher for an empty order history and original menu. The generated database is temporary, so use a separate persistent environment for real data. If startup fails, check Docker availability, port 8080, JDK 21 and the package checksum. Rebuild from the same revision if the checksum fails.

The browser preview has Customer, Kitchen and Admin buttons. Choose **Guide → Reset demo** to clear the sample data. Its local fixtures simulate payment and access. Only the Java and PostgreSQL setup above demonstrates actual role enforcement, persistence across requests and server verification.
