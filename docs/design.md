# Smart Canteen · Design walkthrough

## Where trust changes

```mermaid
flowchart TD
  subgraph Browser["Untrusted browser"]
    UI["React menu, cart, kitchen and reports"]
    Widget["Optional Razorpay test checkout"]
  end
  subgraph Server["Java 21 • Spring Boot"]
    Web["Static assets and Spring Security"]
    User["Identity and catalog"]
    Sales["Cart, checkout and order care"]
    Pay["Payment verification and refunds"]
    Staff["Kitchen, pickup, audit and reports"]
  end
  UI -->|same origin API| Web
  Web --> User
  Web --> Sales
  Web --> Pay
  Web --> Staff
  User --> DB[(PostgreSQL 16)]
  Sales --> DB
  Pay --> DB
  Staff --> DB
  UI -.-> Widget
  Widget --> Provider["External test provider"]
  Pay -->|server lookup| Provider
  Provider -->|signed webhook| Web
```

One JAR serves the client and API. The bearer token stays in memory. Spring verifies roles and ownership. A valid customer token does not authorize another customer's order. Staff and administrator accounts require private provisioning. The webhook has no user session and must authenticate the original bytes. The browser-only demo replaces the API and checkout modules and cannot demonstrate these controls.

## Data model

The following is a logical diagram. Labels identify the join or ownership rule. The authoritative constraints are in the [Flyway migrations](../backend/src/main/resources/db/migration). See the [migration guide](reliability.md) for version history.

```mermaid
erDiagram
  users ||--o| carts : owns
  carts ||--o{ cart_items : contains
  categories ||--o{ menu_items : groups
  menu_items ||--o{ cart_items : identifies
  users ||--o{ orders : user_id
  orders ||--|{ order_items : order_id
  orders ||--|{ order_status_history : order_id
  users ||--o{ order_status_history : actor_id
  orders ||--o{ payments : order_id
  payments ||--o{ payment_events : payment_id
  payments ||--o| verification_otps : payment_id
  orders ||--o| pickup_qr : order_id
  orders ||--o| refunds : order_id
  payments ||--o| refunds : payment_id
  users ||--o{ audit_logs : actor_id
  orders {
    uuid id PK
    bigint user_id FK
    uuid request_id
    string status
    string payment_status
    decimal total
  }
  order_items {
    bigint id PK
    uuid order_id FK
    bigint menu_item_id
    string name
    decimal unit_price
    int quantity
  }
  payments {
    uuid id PK
    uuid order_id FK
    string method
    bigint amount_paise
    string status
  }
  payment_events {
    string event_id PK
    uuid payment_id FK
  }
```

- A cart carries an edit version and saved prices. A customer must accept a changed price. Placement uses the customer and request ID for replay protection. The review ID binds the reviewed basket.
- A purchased line snapshots the name, quantity and unit price. A later menu edit cannot reprice a receipt. For one ₹55 item the order total is 55 and the payment is 5,500 paise. Compare payment with the discounted order total.
- Private ratings belong to purchased lines. The inbox derives updates from history and refunds. The kitchen_service row controls new orders. revoked_sessions stores revoked session identifiers until expiry. These cross-cutting tables do not identify a purchase.
- Expired cash and pickup records are eligible for cleanup only under the [closed-order retention policy](audit.md). Financial, audit and order history remain available.

## Order lifecycle

```mermaid
stateDiagram-v2
  [*] --> AWAITING_PAYMENT : Customer places reviewed cart
  AWAITING_PAYMENT --> CANCELLED : Owner cancels when eligible
  AWAITING_PAYMENT --> PAID : Server verifies full payment
  PAID --> ACCEPTED : Staff accepts
  ACCEPTED --> PREPARING : Staff starts
  PREPARING --> READY : Staff marks ready
  READY --> COLLECTED : Staff consumes valid pass
  PAID --> CANCELLED : Staff cancels and opens refund
  ACCEPTED --> CANCELLED : Staff cancels and opens refund
  COLLECTED --> [*]
  CANCELLED --> [*]
```

Kitchen admission also requires payment_status VERIFIED. An attempt, screenshot, client success message or pending transfer cannot satisfy that gate. Staff submit the expected stage. Concurrent cancellation and preparation cannot both win. A cancelled order can still have an outstanding refund.

## Gateway verification

```mermaid
sequenceDiagram
  participant C as Customer
  participant A as API
  participant R as Razorpay test
  participant D as PostgreSQL
  C->>A: Start or resume checkout
  A->>R: Create provider order if needed
  A->>D: Link pending attempt to order
  alt Checkout returns
    C->>A: Signed checkout response
    A->>A: Check owner, order and signature
  else Provider callback
    R->>A: Signed webhook and event ID
    A->>D: Authenticate and deduplicate event
  end
  opt Valid capture candidate
    A->>R: Fetch provider payment
    R-->>A: Order, capture, amount, currency and refunds
    A->>D: Commit verified payment, paid order and history once
  end
```

Duplicate events and failed attempts do not advance the order. Full capture in INR, matching IDs, exact amount and zero refunded amount are required. An admin can reconcile a stale attempt after two minutes. CI substitutes the provider.

## Counter verification

```mermaid
sequenceDiagram
  participant C as Customer
  participant A as API
  participant S as Staff
  C->>A: Select counter method
  alt Cash
    C->>S: Hand over full amount
    S->>A: Confirm receipt and issue code
    A-->>S: Temporary cash code
    S-->>C: Communicate privately
    C->>A: Confirm within five minutes
    A->>A: Check owner, expiry, attempts and one-time use
  else UPI
    C->>A: Submit 12-digit reference
    S->>S: Match UTR and exact successful credit
    S->>A: Approve or reject with reason
  end
  opt Verified
    A-->>S: Admit paid order to kitchen
  end
```

Pickup is separate. The customer generates a five-minute pass when ready. Staff check it before handover and confirm collection once. Replacing the pass invalidates the old one.

## Refund completion

```mermaid
sequenceDiagram
  participant S as Staff
  participant A as API
  participant R as Test provider
  participant C as Customer
  S->>A: Cancel eligible paid order
  A->>A: Record cancellation and refund due
  alt Cash or UPI
    S->>C: Return funds outside the app
    S->>A: Confirm return with receipt number or refund UTR
  else Test gateway
    S->>A: Submit once or reconcile existing refund
    A->>R: Request or look up refund
    R-->>A: Provider reference and current status
  end
  A-->>C: Show refund status in order history
```

Only confirmed completion counts as returned money. A timeout requires reconciliation before any further action. See [recovery](reliability.md).
