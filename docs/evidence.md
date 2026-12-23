# v0.0.300 · Academic evidence

[Evaluator runbook](evaluator.md) · [Issue #51](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/51) · [PR #52 checks](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/52/checks) · [Application workflow](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/workflows/application.yml)

The official college rubric is unconfirmed. This map follows the repository scope. It does not claim a grade or production certification.

| Requirement | Inspect | Observable evidence |
| --- | --- | --- |
| Problem, architecture and schema | [Design](design.md), [migration history](reliability.md) | Server trust boundary, order snapshots, payment and pickup relationships |
| Authentication and roles | [Server tests](../backend/src/test/java/in/canteen/CanteenTest.java), [audit](audit.md) | Registration rejects privileged roles, ownership enforced, revoked sessions rejected |
| Responsive catalog and administration | [Submission scenario](../frontend/e2e/submission.mjs) | Filter, availability, concurrent edits, removed dishes and cart changes |
| API and persistence | [Route list](routes.md), [contract](openapi.yaml) | 52 API operations checked against runtime mappings plus health. Swagger parser validates the specification. |
| Payments and cancellations | [Flows](design.md), [recovery](reliability.md) | Counter verification, duplicate events, payment reconciliation, cancellation race and refund evidence |
| Kitchen and receipts | [Packaged scenario](../frontend/e2e/release.mjs) | Keyboard checkout, staff transitions, replacement pass, single collection and receipt |
| Reports and exports | [Sales guide](sales.md) | Compare methods, net receipts and CSV with the demo ledger |
| Deployment and operations | [Release setup](release.md) | Java 21 package, PostgreSQL TLS, restart and isolated restore |
| Placement presentation | [Timed demonstration](evaluator.md) | Explain the queue problem, show three roles and reconcile one purchase |

## Reproduce the checks

Use a clean checkout and the toolchain in [release setup](release.md). Use distinct empty test databases for backend tests and smoke. Never run migration, payment or recovery fixtures against real records.

1. In frontend run `npm ci && npm run contract && npm test && npm run build && npm run build:demo`. Scan the demo from the root with `python3 scripts/check-release.py frontend/dist`. Packaging rebuilds the API client.
2. In backend set DB_URL, DB_USER and DB_PASSWORD for the disposable test instance. Run `sh mvnw -B verify`. The route test compares method and path pairs, including parameter names. It does not prove every response schema.
3. Follow the [full smoke command](release.md). It builds the JAR, scans materials, exercises Chromium and Firefox, compares persisted values after restart and restore, and checks a fresh evaluator database with both operator roles.
4. In the Application logs check the exact commit, frontend and server totals, browser pass lines, 60/60 reads, restore, TLS, evaluator and zero release scan findings. A failed job blocks tagging. [PR #52](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/52) records the exact candidate result. [Issue #51](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/51) tracks the merge, main checks and remote tag.
5. To verify source identity after release, fetch the tag and compare `git rev-parse 'v0.0.300^{commit}'` with the merge SHA on the issue. Rebuild from that checkout. The checksum generated locally covers that build.

**Credential review.** The [scanner](../scripts/check-release.py) checks release guides, example files, demo and browser fixtures, scripts, resources and packaged application entries. It reports only file and finding type. Disposable credentials are generated or entered off screen. No payment or pickup code belongs in evidence. The check is pattern-based and excludes dependencies and previous revisions. Rotate any exposed credential before distributing a build.

## Traceability

Verified historical tags include [v0.0.90](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.90) at 50f35b5 and [v0.0.135](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.135) at bf2d012. Earlier checkpoints are in [progress](../PROGRESS.md). These later PR heads passed Application and merged. Their individual milestone tags were absent at review and their issues remained open. The academic release does not backfill them.

| Phase | Issue | Merged PR | Passing PR head | Individual tag absent |
| --- | --- | --- | --- | --- |
| 16 | [#43](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/43) | [#44](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/44) | [4ac488d](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50614854304) | v0.0.240 |
| 17 | [#45](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/45) | [#46](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/46) | [305e79e](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50621078824) | v0.0.255 |
| 18 | [#47](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/47) | [#48](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/48) | [56deee4](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50622749717) | v0.0.270 |
| 19 | [#49](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/49) | [#50](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/50) | [07defbd](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50624282349) | v0.0.285 |

## Operating limits

| Affected workflow | Impact | How to proceed |
| --- | --- | --- |
| Online payment | Razorpay tests use doubles. External delivery and live settlement are unverified. | Keep live payments disabled. Use simulated cash for evaluation. Verify provider Test Mode separately. |
| UPI and cash | A reference alone proves no credit. The application cannot observe physical cash. | Staff verify actual credit or receipt before confirmation. Record returned funds once. |
| Login | Recovery uses a one-time code. Google sign-in and email verification are pending. | Use temporary email and password accounts. Never promise a recovery email. |
| Browser preview | Local role switching and demo-only trend settings cannot demonstrate server permissions. | Use the packaged demo for grading. Use disposable profiles for privacy. |
| Availability | Current menu availability does not guarantee ingredient stock or chef attendance. | Staff update availability and pause new orders when needed. |
| Accessibility | Narrow Chromium and Firefox checks do not establish Safari or screen reader conformance. | Test on target devices before campus rollout. Manual pickup entry is available. |
| Hosting and capacity | A CI read burst does not predict sustained order throughput. No production endpoint is provisioned here. | Use the isolated demo. Obtain hosting approval and test the intended workload before rollout. |
