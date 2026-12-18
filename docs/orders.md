# Checkout and order lifecycle

A customer opens the cart, accepts any price changes, selects **Review order** and checks the quantities and amount. **Place order** creates a pending order. No funds are taken. **My orders** lists the ten most recent orders for that account. After a page reload sign in again to see the same records.

| From | To | Actor and condition |
| --- | --- | --- |
| Reviewed cart | AWAITING_PAYMENT | Customer confirms an unchanged, available cart. |
| AWAITING_PAYMENT | PAID | Future payment service verifies payment against the exact order and amount. |
| PAID | ACCEPTED | Authorized kitchen staff accept a verified order. |
| ACCEPTED | PREPARING | Authorized staff start work after rechecking payment. |
| PREPARING | READY | Kitchen staff finish preparation. |
| READY | COLLECTED | Future pickup service verifies the single-use pickup credential. |

Staff can process verified orders through READY. See the [kitchen handoff](kitchen.md). The separate payment state starts at PENDING. Payment verification and pickup are separate milestones.

## Request semantics

GET `/api/orders/review` returns the current cart and a review identifier computed from the database snapshot. The identifier detects changes and does not grant access. POST `/api/orders` takes this identifier and a client-generated UUID named `requestId`. The server locks the customer cart and referenced dishes, checks the review again, and saves the order, its line snapshots and its first history event in the same transaction that clears the cart.

Retry an uncertain result with the original pair of identifiers. Reusing the same request ID for different content returns 409. A changed review returns 412. A blocked or empty cart returns 409. The customer must review the new values before resubmitting. A failed placement leaves cart contents intact.

GET `/api/orders` and GET `/api/orders/{id}` use the authenticated account. A foreign order ID returns 404. A menu edit or deletion never rewrites the name, quantity or unit price saved on the order.
