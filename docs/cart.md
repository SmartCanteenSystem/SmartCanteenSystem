# Customer cart

A student, teacher or general customer has one cart. The bearer subject supplies ownership. Staff and administrators cannot use customer cart endpoints. The browser sends item IDs, quantities and optionally the price the customer confirmed. The server checks the current price independently. Monetary values use INR decimals from PostgreSQL.

| Request | Result |
| --- | --- |
| GET /api/cart | Return the caller's lines, total quantity, current subtotal and review flag. An empty cart has no lines and totals of zero. |
| POST /api/cart/items | Add `{"itemId": 3, "quantity": 1}`. Repeated additions increment a single line. |
| PUT /api/cart/items/{lineId} | To confirm a price change, also send the displayed numeric `acceptedPrice`. Replace quantity with `{"quantity": 2}`. Require the numeric X-Cart-Version header. |
| DELETE /api/cart/items/{lineId} | Remove one line with X-Cart-Version. Unknown or unowned line IDs return 404. |

All successful mutations return a fresh cart. A customer's writes serialize on their cart row. Two additions of one yield two. Absolute edits based on outdated data return 412. Missing revisions return 428. Bounds are 1 through 20 per dish. Invalid quantities return 400. An addition exceeding 20 or an unavailable selection returns 409 without changing the cart.

Two units priced at ₹12.50 total ₹25. If the price becomes ₹14, show ₹28 and flag the change until the customer confirms the current price. Unavailable or deleted items remain removable and are excluded from the subtotal. Block checkout while any line needs review or the cart is empty. No inventory or payment is reserved by a cart.
