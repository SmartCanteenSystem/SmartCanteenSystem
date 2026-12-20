# Razorpay · Activation deferred

**Default state is off.** The private static preview always simulates checkout. The evaluator, smoke and TLS scripts explicitly disable Razorpay and remove inherited gateway secrets. A hosted API with PostgreSQL is required for provider transactions. No live account, credential or deployment is included.

## Three configurations

| Setting | Off | Test | Live readiness |
| --- | --- | --- | --- |
| RAZORPAY_MODE | off | test | live |
| RAZORPAY_TEST_ENABLED | false | false or legacy true | false |
| RAZORPAY_LIVE_ENABLED | false | false | true only on separately approved activation |
| RAZORPAY_KEY_ID | unset | test public key | live public key |
| RAZORPAY_KEY_SECRET | unset | matching test secret | matching live secret |
| RAZORPAY_WEBHOOK_SECRET | unset | separate test webhook secret | separate live webhook secret |

Keep the off column in effect until the operator is ready. Inject values through the backend host's secret manager. Do not put credentials in frontend variables, Git, screenshots, chat, receipts or issue comments. A signed-in GET /api/gateway returns the configured mode only. It does not validate merchant onboarding or connectivity. Checkout sends the public key and server-calculated paise only when needed.

V18 permanently marks an existing Razorpay payment database as test. Otherwise the first enabled startup binds it to one mode. Opposite-mode startup fails. Use independent databases and merchant settings for each environment. Never clear the marker to repurpose a database. Keep the merchant account consistent when rotating keys.

## Before any live activation

1. Run the [Test Mode journey](test-payments.md) on an isolated backend with test keys, automatic capture and a reachable HTTPS webhook. Record success, failure, retry, callback interruption, duplicate delivery and a refund against the provider in [#27](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/27). Use only redacted evidence.
2. Complete merchant onboarding and website approval in the Razorpay dashboard. Verify the owner, settlement destination and customer-facing cancellation and refund policy. Confirm the deployed origin and operator access.
3. Prepare a separate production deployment with SPRING_PROFILES_ACTIVE=production, FRONTEND_ORIGIN as an exact HTTPS hostname origin without a trailing slash and a PostgreSQL DB_URL containing sslmode=verify-full with the appropriate CA. Use a dedicated empty production database, strong JWT_SECRET and backed-up persistent storage. Do not seed demo accounts.
4. Configure the matching HTTPS POST /api/payments/webhook for payment.captured, payment.failed and order.paid. Preserve raw bytes and signature and event headers. Keep checkout and webhook secrets distinct. Do not use a static frontend as the webhook receiver.
5. Obtain explicit owner authorization before enabling the live column or performing a real transaction. Verify the mode, visible amount, receipt, provider dashboard, settlement and ledger. Automated tests cannot replace this step.

## Recovery and refunds

Only a matching server-verified capture admits a paid order. If checkout closes, check My orders. If debited, do not pay again. After two minutes the order owner can choose **Check payment status**. This queries the existing provider order and never creates or captures a payment. A pending lookup has a 30-second customer cooldown. Staff cannot use the customer endpoint. Admin reconciliation remains available. If the provider is unavailable or multiple captures appear, investigate the original order rather than initiating another transaction.

Staff cancellation before preparation opens a refund. A new live Razorpay refund requires an explicit amount confirmation. If a submission is uncertain, reconcile the existing refund ID. Never submit a second refund based on a timeout. Manual UPI and cash returns require evidence of the actual return.

For rollback pause new orders first. Reconcile in-flight attempts and refunds with the provider and preserve all identifiers. Turning the gateway off also stops callback verification and gateway refunds. Retain the matching environment for recovery and recheck outstanding records before reopening.

[Standard checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) · [Webhook verification](https://razorpay.com/docs/webhooks/validate-test/) · [API key setup](https://razorpay.com/docs/payments/dashboard/account-settings/api-keys/)
