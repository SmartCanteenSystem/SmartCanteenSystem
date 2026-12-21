# Sales overview · Phase 16

Sign in as an administrator and open the menu. Sales overview starts with seven IST dates including today. Choose From and To and apply the dates. Refresh fetches a new snapshot. Export CSV uses the visible snapshot and the dates in the filename. In demo mode the report reads only this browser. Open Kitchen first to populate sample orders, then switch to Admin.

## Accounting rules

The owner approved the IST verification and refund dates and the treatment of discounts in [#43](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/43).

- Both dates are inclusive in Asia/Kolkata. Query from local midnight to the next midnight exclusive, up to 31 calendar days in 2000–2100. Shorten the period if more than 1,000 distinct dish names match.
- Orders placed counts creation events, including unpaid and cancelled orders. Payments count verified collections by verification timestamp. Pending, failed or rejected attempts add nothing. A later cancellation leaves the original collection visible.
- Gross is verified INR collected after discounts, before refunds. Deduct only processed refunds on their completion date, against the original method. Net can be negative. A refund due is still outstanding.
- Dishes group by purchased name and use historical unit prices times quantity, before coupons or refunds. Renames do not rewrite sales. Dish values do not represent net revenue.
- Example: a ₹55 item with a ₹10 coupon paid at 23:59 IST on 1 December adds ₹45 gross and ₹45 net. A completed refund at midnight on 2 December adds ₹45 returned and −₹45 net on 2 December. Both days together have one payment, one refund and zero net.
- Current queues are independent of the period. The production API returns the first 25 per queue, oldest first, and total counts. Only kitchen staff perform settlement or order actions.
- CSV has one period total, daily rows, method rows and historical dish rows. Reconcile each group separately. Amounts use INR in CSV and integer paise in the API. Text is quoted with embedded quotes doubled and formula prefixes neutralized.

## Verification

Run npm test, npm run contract, npm run build and npm run build:demo in frontend. Run sh mvnw verify in backend with the PostgreSQL test configuration from the README. The cash refund integration fixture checks administrator access, 31-day validation, IST boundaries, item amounts and completed refunds. Verify CSV against the daily and method tabs before release.
