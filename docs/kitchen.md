# Kitchen handoff

Set STAFF_EMAIL and STAFF_PASSWORD before starting the backend to provision one private staff account. Choose a unique address and a password of at least 12 characters and at most 72 UTF-8 bytes. Remove both variables after provisioning. Repeated setup does not change passwords or elevate existing accounts. Use a separate account from the administrator.

Only staff can open the queue. Customers can open **My orders** and select an order to see its own chronological history. Both active screens refresh every eight seconds. A collected or cancelled order stops polling.

| Payment | Current stage | Staff action | Result |
| --- | --- | --- | --- |
| Pending or failed | Awaiting payment | None | Excluded from the queue |
| Verified | Paid | Accept order | Accepted |
| Verified | Accepted | Start preparing | Preparing |
| Verified | Preparing | Mark ready | Ready and removed from active work |

Every update checks payment and stage in one conditional SQL statement. Competing actions return HTTP 409 to the stale editor. History and stage changes commit together. Staff see dish names, quantities, reference and age. Customer identities and prices are omitted.

In the private preview open **Kitchen**, advance one of the synthetic tickets, then switch to **Customer → My orders** to inspect its timeline. Reset demo restores the samples. The API has no manual route to mark an unpaid order as verified. Tests supply isolated payment fixtures for Razorpay, UPI and cash. Production payment verification requires a separate integration.
