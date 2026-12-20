# Razorpay Test Mode

See [mode isolation and activation rules](payment-readiness.md). The server disables checkout by default. Use a dedicated test account and configure only the backend environment. Keep credentials out of source control, screenshots and logs.

| Variable | Value |
| --- | --- |
| RAZORPAY_TEST_ENABLED | true to enable |
| RAZORPAY_KEY_ID | A Test Mode public key starting with rzp_test_ |
| RAZORPAY_KEY_SECRET | Corresponding secret |
| RAZORPAY_WEBHOOK_SECRET | Separate secret configured on the test webhook |

Use automatic capture for this test. Point the test webhook at the API host over HTTPS using POST /api/payments/webhook. Subscribe to payment.captured, payment.failed and order.paid. Preserve the raw JSON bytes and both Razorpay headers. The private static preview is a separate browser simulation and cannot receive webhooks.

## Behaviour

The order owner opens My orders and chooses a pending order. The API locks the order, calculates paise from the stored total and reuses its pending provider order. The browser forwards the signed result. The API validates the callback or signed webhook and fetches the payment before accepting a matching, captured, unrefunded INR payment. Only the first successful transition records PAID and opens the kitchen ticket.

A failed provider event is logged and leaves checkout retryable. After a timeout or dismissal, check order status before retrying. When capture is delayed, webhook delivery can complete the transition. Without either a successful callback or webhook, the order stays pending. A remote order created just before a network failure may need manual reconciliation by receipt. For pending Razorpay attempts, use Check payment status after two minutes. Follow the recovery guide for refunds.

## Release checks

Automated tests mock the provider. Before approving a real-money release, verify success, failure and retry with Test Mode credentials. Confirm that a declined attempt stays outside the kitchen, retry creates one paid ticket, and repeated delivery adds no duplicate history. Repeat with browser closure before the callback. Record redacted results on issue #27.
