# Counter payments

The owner confirmed the following cash and UPI procedure on 19 December 2026 for [issue #29](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/29). This replaces the earlier assumption that staff enter the code.

Open a pending order in My orders. Choose a single method. Switching while an attempt is open is blocked to avoid duplicate collection. [Razorpay Test Mode](test-payments.md) is separate and disabled by default.

## Cash

1. Choose Pay at counter. Show staff the order number and pay the exact total.
2. Staff open Counter payments in Kitchen, match the ticket and amount, confirm receipt and select Issue cash code. Tell only that customer the six digits in person.
3. The signed-in order owner enters the code within five minutes. The server checks ownership, purpose, expiry and the stored BCrypt hash. Successful verification consumes the code and opens one kitchen ticket in the same transaction.
4. After five incorrect entries or expiry, staff may replace the code. Wait at least 60 seconds between issues. Check the recorded receipt first and never collect twice. Do not log or photograph codes.

## UPI

Pay at the canteen and submit the 12-digit UTR. Staff independently check the receiving account for a successful credit with the exact UTR and full order total. A screenshot or customer reference alone is insufficient. Confirm all three checks before approving. Reject unmatched submissions with a short customer-visible reason, without account details. The order stays unpaid. Reconcile any disputed credit with staff before retrying. A submitted reference remains reserved even after rejection.

## Review copy

The private preview uses browser-local demo data. Use invented references only. Switch between Customer and Kitchen with the demo menu, then reopen the same ticket in My orders. Use separate accounts against the Spring API for authorization tests. Never take money using the preview.
