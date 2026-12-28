# Smart Canteen v1.00 · C-DAC demonstration

The browser demo uses sample data in one browser profile. Use the same browser when changing roles. No money moves. Keep personal details, real payment references and passwords out of the preview.

## Five-minute walkthrough

1. Choose **Admin**. Edit a dish, set preparation time and show its availability. Save it.
2. Choose **Customer**. Search for that dish, add it and open the cart. Check the estimated preparation time. Choose a pickup slot or order as soon as possible.
3. Place the order. Click **Simulate Razorpay** and note the first eight characters of the order number. Close the dialog.
4. Choose **Kitchen**. Search for the order, accept it and start cooking. Show the target time and the due filter. Return to Customer to view the moving estimate. A timer alone cannot confirm readiness.
5. In **Kitchen**, mark the order ready. In **Customer**, open the pickup pass and copy its code. Close the dialog. In Kitchen, open **Scan pickup pass**, enter the code, check the items and confirm collection.
6. Open **My orders** to review the receipt. Send feedback and open **Admin → Customer feedback**. Review sales. Only use **Guide → Reset demo** if you intend to remove the local sample accounts and orders.

## How the real system works

- Spring Boot authorizes each request by role. PostgreSQL stores the cart, menu and orders. The browser demo simulates these boundaries. For server-side demonstration, follow [the evaluator setup](evaluator.md).
- Checkout locks cart items and checks the review before saving prices and prep times. Dishes are assumed to cook together, so the longest dish sets the initial estimate. Queue delays and large quantities can affect actual times.
- Staff can start a scheduled order as early as its longest prep time or 15 minutes before pickup, whichever allows more time. A scheduled order can be marked ready only in the final 15 minutes or later.
- Open order details and kitchen queues refresh every eight seconds while visible. The customer progress bar is a time estimate. It reaches 100% when the kitchen confirms readiness.
- A disconnected page pauses background refreshes. Reconnecting refreshes status without resubmitting an order or payment. Check My orders after any uncertain response.

## Before a real campus pilot

Test against the actual campus network and expected peak traffic. Have staff confirm the menu, pricing, collection rules, refund process and enabled payment methods. Verify the approved merchant account separately before accepting live gateway payments. Confirm database backups, restore procedure and staff access. Sign out on shared devices.

## Repeat the preview test

Run these commands in the frontend directory with Node.js 24 and Chromium installed for Playwright.

```sh
npm ci
npm test
npm run contract
npm run build:demo
node e2e/demo.mjs
```
