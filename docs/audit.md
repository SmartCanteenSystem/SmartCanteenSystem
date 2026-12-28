# Audit and security checks

Administrators can expand **Audit history** below Sales overview. Paste an order UUID in Target ID, or use a numeric item, category or user ID. Filter by actor ID or uppercase action. The viewer shows 25 events at a time with older and newer controls. Timestamps display in India time. The browser-only demo does not claim to log server events.

## Event catalog

Only the administrator API reads this ledger. The allowed fields are event ID, server time, numeric actor ID (null for system), action, target type, target ID and result. IDs may overlap across target types. Read the type before interpreting a numeric ID. Only committed changes appear. Validation errors and rolled-back operations do not create success events.

| Action | Actor | Target | Result |
| --- | --- | --- | --- |
| CREATE, RENAME, UPDATE, DELETE, AVAILABLE, UNAVAILABLE | Administrator | Category or item | SUCCESS |
| REGISTER, PROVISION_ADMIN, PROVISION_STAFF | New registrant or startup system | Account | SUCCESS |
| SESSION_REVOKED | Account owner | Account | SUCCESS |
| PASSWORD_CHANGED | Database system | Account | SUCCESS |
| ORDER_STATUS, PICKUP_COLLECTED | Order history actor | Order | New state |
| CASH_CODE_ISSUED | Issuing staff | Order | SUCCESS |
| PAYMENT_CASH, PAYMENT_UPI, PAYMENT_RAZORPAY | Cash payer, reviewer or system | Order | Payment decision |
| REFUND | Creator or handler | Order | Refund status |

The ledger has no request bodies, emails, passwords, OTPs, pickup codes, bearer tokens, payment references or free-form reasons. Database triggers reject normal updates, deletes and truncation. A database owner can still modify schema. Limit database privileges and keep backups separately. Existing history is not backfilled.

## Session and deployment behavior

- Send bearer tokens in the Authorization header. Only POST /api/session reads the HttpOnly, SameSite=Strict cookie scoped to that path and requires the matching device ID in a JSON body. HTTPS origins use Secure. This operation issues a fresh 30-minute access token and renews the device session for 365 days. The server stores a digest of the random cookie. Browser CORS permits the configured origin. Cookie-only requests cannot authorize writes.
- Sign in again after this upgrade. A successful POST /api/logout revokes the current JWT ID until expiry plus a five-minute margin. Local storage holds the device ID. Tab storage holds unfinished registration fields. Passwords, reset codes and bearer tokens stay out of web storage.
- Each application instance allows up to 90 authentication requests per source address per minute. Eight login attempts per address and normalized email are allowed per minute. Success clears that pair. At capacity, the bounded limiter rejects new buckets. A shared proxy can pool addresses. Plan shared throttling before adding replicas.
- Provide DB_PASSWORD and a JWT_SECRET of at least 32 bytes. Use HTTPS for remote frontend origins. Demo requires a loopback frontend and cannot be combined with production. Restrict demo network access separately.
- Customer recovery requires a single-use code. A successful reset rotates the code, invalidates all older sessions and records PASSWORD_RESET. Customers can replace a code after confirming their current password. Google sign-in is pending.

## Retention and verification

At 03:15 IST daily the service removes expired verification OTP and pickup code rows only when both expiry and matching cancellation or collection history are at least 720 hours old. Missing closure history or an unsettled refund preserves the rows. Existing immediate invalidation of unused passes on cancellation still applies. No financial, order or audit history is purged. The separate revocation list expires after the validator grace period.

Run the README PostgreSQL verification, frontend contract, tests, production and demo builds. The Chromium submission test searches by the refunded order ID as admin, verifies the settlement and refund, and checks that the receipt number is absent. The integration suite checks role isolation, exact filters, rollback protection, authentication cooldown, logout, CORS, output capture and retention.
