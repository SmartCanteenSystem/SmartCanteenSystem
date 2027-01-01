# HTTP route inventory

[OpenAPI contract](openapi.yaml) · [Security rules](../backend/src/main/java/in/canteen/identity/Security.java)

Customer covers Student, Teacher and General Customer with ownership checks. Signed in includes staff and administrators. Public webhook access requires a valid provider signature. Use a bearer token from POST /api/login for protected requests. Financial reporting uses paise. Treat errors as potentially empty responses.

| Method | Path | Access | Operation |
| --- | --- | --- | --- |
| GET | [`/actuator/health`](openapi.yaml#L10) | Public | Check readiness without component details |
| GET | [`/api/admin/audit`](openapi.yaml#L52) | Admin | Search audit history by exact identifiers, newest first |
| POST | [`/api/admin/categories`](openapi.yaml#L659) | Admin | Create Category |
| PUT | [`/api/admin/categories/{id}`](openapi.yaml#L685) | Admin | Update Category |
| DELETE | [`/api/admin/categories/{id}`](openapi.yaml#L685) | Admin | Delete Category |
| POST | [`/api/admin/items`](openapi.yaml#L804) | Admin | Create Dish |
| PUT | [`/api/admin/items/{id}`](openapi.yaml#L830) | Admin | Update Dish |
| DELETE | [`/api/admin/items/{id}`](openapi.yaml#L830) | Admin | Delete Dish |
| PATCH | [`/api/admin/items/{id}/availability`](openapi.yaml#L939) | Admin | Change availability |
| POST | [`/api/admin/payments/{order}/reconcile`](openapi.yaml#L26) | Admin | Check a pending Razorpay payment at least two minutes old |
| GET | [`/api/admin/sales`](openapi.yaml#L81) | Admin | Admin sales in paise by IST day and method with current read-only queues |
| GET | [`/api/cart`](openapi.yaml#L985) | Customer | Read own cart |
| POST | [`/api/cart/items`](openapi.yaml#L1001) | Customer | Increment a dish |
| PUT | [`/api/cart/items/{id}`](openapi.yaml#L1029) | Customer | Set quantity or confirm displayed price |
| DELETE | [`/api/cart/items/{id}`](openapi.yaml#L1029) | Customer | Remove cart line |
| GET | [`/api/categories`](openapi.yaml#L643) | Signed in | List categories |
| GET | [`/api/counter`](openapi.yaml#L455) | Staff | Staff queue of pending counter payments |
| POST | [`/api/counter/{id}/issue`](openapi.yaml#L489) | Staff | Staff issue or replace a code after receiving cash |
| POST | [`/api/counter/{id}/review`](openapi.yaml#L467) | Staff | Staff review of UPI credit |
| GET | [`/api/gateway`](openapi.yaml#L1260) | Signed in | Read configured Razorpay mode without account credentials |
| GET | [`/api/items`](openapi.yaml#L770) | Signed in | Filter dishes by name or description, category and availability |
| GET | [`/api/items/{id}`](openapi.yaml#L913) | Signed in | Read a dish by ID |
| GET | [`/api/kitchen/board`](openapi.yaml) | Staff | Read live order tokens without customer information |
| GET | [`/api/kitchen`](openapi.yaml#L1204) | Staff | List verified active orders |
| POST | [`/api/kitchen/pickup/check`](openapi.yaml#L245) | Staff | Check a pass as staff without collecting |
| POST | [`/api/kitchen/pickup/collect`](openapi.yaml#L271) | Staff | Confirm collection once as staff |
| GET | [`/api/kitchen/refunds`](openapi.yaml#L354) | Staff | Staff queue of open refunds |
| POST | [`/api/kitchen/refunds/{id}/gateway`](openapi.yaml#L386) | Staff | Staff submit once or reconcile Razorpay refund |
| POST | [`/api/kitchen/refunds/{id}/record`](openapi.yaml#L366) | Staff | Staff record completed cash or UPI return |
| GET | [`/api/kitchen/service`](openapi.yaml#L185) | Staff | Read staff service settings |
| PUT | [`/api/kitchen/service`](openapi.yaml#L185) | Staff | Pause or resume new orders as staff |
| POST | [`/api/kitchen/{id}/advance`](openapi.yaml#L1231) | Staff | Advance from the expected stage |
| POST | [`/api/kitchen/{order}/cancel`](openapi.yaml#L345) | Staff | Staff cancel a verified order before preparation |
| POST | [`/api/login`](openapi.yaml#L605) | Public | Issue a 30-minute access token |
| POST | [`/api/logout`](openapi.yaml#L46) | Signed in | Revoke the current bearer session |
| GET | [`/api/me`](openapi.yaml#L629) | Signed in | Read your profile |
| POST | [`/api/orders`](openapi.yaml#L1130) | Customer | Place once or replay an identical request |
| GET | [`/api/orders`](openapi.yaml#L1130) | Customer | List ten owned orders per page |
| GET | [`/api/orders/campus`](openapi.yaml#L128) | Customer | Read personal reward balance, recent updates and preferred menu IDs |
| GET | [`/api/orders/review`](openapi.yaml#L1114) | Customer | Review current cart |
| GET | [`/api/orders/service`](openapi.yaml#L176) | Customer | Read kitchen availability at checkout |
| GET | [`/api/orders/{id}`](openapi.yaml#L1179) | Customer | Read one owned order |
| POST | [`/api/orders/{id}/pickup`](openapi.yaml#L213) | Customer | Replace the owner pickup pass for five minutes |
| PUT | [`/api/orders/{id}/ratings/{line}`](openapi.yaml#L157) | Customer | Set or replace the owner's private rating for one collected dish |
| GET | [`/api/orders/{id}/receipt`](openapi.yaml#L229) | Customer | Read a paid or refunded owner receipt |
| POST | [`/api/orders/{id}/reorder`](openapi.yaml#L326) | Customer | Add purchased quantities to the current cart atomically |
| POST | [`/api/orders/{order}/refund`](openapi.yaml) | Customer | Request attention for an existing cancelled-order refund |
| POST | [`/api/orders/{order}/cancel`](openapi.yaml#L317) | Customer | Owner cancels before initiating a payment |
| GET | [`/api/orders/{order}/care`](openapi.yaml#L297) | Customer | Owner cancellation eligibility and refund details |
| POST | [`/api/payments/webhook`](openapi.yaml#L562) | Signature | Authenticate exact webhook bytes and deduplicate events |
| POST | [`/api/payments/{id}/checkout`](openapi.yaml#L517) | Customer | Start or resume an owner-only INR payment |
| POST | [`/api/payments/{id}/confirm-cash`](openapi.yaml#L436) | Customer | Confirm the owner's cash attempt using the staff-issued code |
| POST | [`/api/payments/{id}/verify`](openapi.yaml#L539) | Customer | Verify signed callback and reconcile provider capture |
| POST | [`/api/payments/{order}/check`](openapi.yaml#L1274) | Customer | Check an owned Razorpay attempt after two minutes without creating a charge |
| GET | [`/api/payments/{order}/counter`](openapi.yaml#L405) | Customer | Read the owner's latest attempt, or an empty list |
| POST | [`/api/payments/{order}/counter`](openapi.yaml#L405) | Customer | Choose cash or submit a 12-digit UPI reference as the owner |
| POST | [`/api/register`](openapi.yaml#L581) | Public | Register a customer |
