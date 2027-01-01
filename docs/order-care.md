# Orders, cancellations and refunds

The owner confirmed on 19 December 2026 that only staff can cancel paid orders. Staff record a cash receipt number or the outgoing UPI UTR after actually returning money. The initial implementation uses the start of preparation as the cutoff and supports full refunds only.

| Order | Who can cancel | Result |
| --- | --- | --- |
| Awaiting payment without an active method | Owner | Cancel without a refund |
| Checkout or counter verification in progress | Neither | Resolve the attempt first |
| Paid or accepted, with a verified payment | Staff | Remove ticket and create one full refund due |
| Preparing, ready or collected | Neither | Keep existing state |
| Cancelled | No further action | A repeat cancellation leaves the record unchanged |

Cancellation locks the order. Preparation rechecks the current state in its update. Only the winning transition creates history. Staff can see open obligations under Kitchen → Refunds. Check the amount and original method before returning money. A manual refund entry records evidence, staff identity and time. It does not transfer money. The original UPI payment UTR cannot be presented as the outgoing refund UTR.

A unique full-amount obligation references the original payment and order. There are no partial refunds. The remaining amount due is the settlement until processing completes, then zero. The paid amount and order lines remain visible in history.

## Razorpay Test Mode

Use [test settings](test-payments.md). Submit once from the staff queue. The application reserves the request before network access. A timeout can leave SUBMITTED without a provider ID. Reconcile by looking up the refund in the Test Mode dashboard and entering the refund ID. If no match exists, investigate before any further action. The UI never automatically submits a second refund.

Only a matching payment, local receipt UUID, provider refund ID, amount and currency can mark an obligation processed. Pending and failed records stay visible for lookup. Tests use fixtures. Independent provider verification remains open on [issue #27](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/27).

## Customer controls

Use Profile → Past orders or My refunds. Reorder adds the entire original basket at current prices to the current cart. Sold-out or deleted dishes, the quantity cap or a competing cart edit block the request. Review before placing a new order.

The display name, saved dishes and theme persist in this browser. Voice input appears on supported browsers and starts when the microphone button is pressed. Budget, availability, category, vegetarian and price filters combine. Staff should verify the vegetarian flag before publishing any menu. The 40-item catalog is sample data, not an allergen declaration.

## Private walkthrough

Use only demo details. Choose Customer, place an order and simulate Razorpay. Switch to Kitchen, match the order number, cancel before preparation and open Refunds. Simulate the refund. Switch back to Customer and check My refunds. For cash and UPI, rehearse the same steps with fictional receipt numbers. The hosted demo uses browser storage and cannot move money.

## Review candidate: urgent refund requests

A customer can request attention for an existing cancelled-order refund from My orders
or My refunds. This records a single request timestamp, gives staff a visible priority
indicator and retains the original amount and method. A retry is safe, including after
settlement. It cannot cancel a paid order, create a new refund, or mark an unpaid
order refunded. The staff cancellation flow offers immediate Razorpay submission
when the gateway is available; a separate explicit confirmation is required. Cash
and manually verified UPI still require actual return by staff before recording.
Do not promise instant bank settlement; a provider may return pending or fail.
Use Test Mode or simulated transactions only for the review.
