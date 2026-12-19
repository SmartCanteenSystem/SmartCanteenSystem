# Pickup and receipts

## Customer

Open quick search with Ctrl/⌘ + K or the command icon, then use the arrows and Enter. Search covers dishes, orders, favourites and account. The menu remembers grid or list on this device. Profile → Custom cursor switches the mouse pointer. Touch works normally and reduced motion disables the trailing ring.

The menu shows a verified order and prioritises food ready for collection. Tap the status or open My orders. At the counter choose **Show pickup QR**. Keep it private. It authorises collection and expires after five minutes. Replacing it invalidates the previous pass. The earlier cash payment code is a separate step.

## Staff

Open **Scan pickup pass** in Kitchen. Allow the camera on HTTPS or localhost, or enter all 16 characters below the customer's QR. Check the order number and portions against the food. Press **Confirm collection** at handoff. A check alone leaves the order ready. After a lost response, check the order status before trying again.

Only the owner of a verified READY order can issue a pass. The QR holds a random value. The server stores a digest and uses database time. Collection locks and rechecks the order and pass before recording the staff handoff, status and history in one transaction. A replaced or unknown code returns 404, a consumed code 409 and an expired code 410. Never record raw codes in logs or screenshots.

## Receipts

Open **View receipt** for verified or refunded orders. Print or download a PDF from the order snapshot. Net paid changes only when the refund has been recorded. Pending returns are tracked separately in My refunds. Historical prices remain unchanged after menu edits. This is an order receipt, not a GST invoice.

## Demo

In the private preview, switch to Kitchen once to seed sample orders, mark the preparing order ready, switch to Customer and open the status. Return to Kitchen in the same browser to check and collect the code. Demo roles and data are local simulations. Use separate authenticated sessions against PostgreSQL to evaluate access control.
