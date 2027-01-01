# Queue estimate, token display and refund request (review candidate)

Base: verified main snapshot 8b1f0f7 (PR #71 merge). The patch applies cleanly. No production deployment or real payment/refund tests.

Verification on 2027-01-01 (IST): frontend tests 53/53 passed, OpenAPI contract validated, and Vite production bundle built successfully. Backend Maven verification could not start: Maven Central DNS resolution failed while obtaining Spring Boot 3.5.7. Run CI and the PostgreSQL integration suite before approval or deployment.

- Owned active order detail includes an advisory queue forecast based on the existing
  verified queue ordering, maximum dish preparation time, elapsed preparation time
  and scheduled pickup target. Waiting tickets are forecast serially; order slot
  capacity is not a measured number of cooks. Actual readiness always requires a
  verified kitchen transition, never the estimated time.
- Kitchen staff can open the live token display on a dedicated browser screen. It
  refreshes every five seconds while visible, displays only the existing eight-
  character order token and stage, and identifies stale data on a refresh failure.
  It is staff-authenticated, not an unauthenticated public endpoint. Board is
  bounded to 30 tokens per stage.
- Refund request timestamps prioritize existing staff-authorized full refund
  obligations. Staff remain responsible for manual cash/UPI returns. When
  Razorpay is enabled the staff cancellation flow offers immediate submission
  with confirmation, using the existing single-submission reservation mechanism.
  An uncertain result is reconciled, not blindly retried.

Acceptance checklist:
1. Two customer orders are verified in a test database; the second estimated
   pickup moves later when another ticket is ahead. Scheduled pickup is respected.
2. Staff open display; paid, preparing and ready states move on actual transitions.
   Collected and cancelled tokens disappear; unauthenticated/customer access fails.
3. Staff cancel a verified pre-preparation ticket; one refund obligation exists.
   Customer requests refund twice, timestamp stays fixed, other owner receives 404,
   and unpaid orders cannot initiate refunds.
4. Staff record verified cash/UPI return once. Gateway fixtures cover single
   submission, pending, provider mismatch and reconciliation after timeout. No
   real funds moved during the review.
5. Run backend `sh mvnw -B verify` with the dedicated PostgreSQL database and
   frontend `npm ci && npm run contract && npm test && npm run build`.
