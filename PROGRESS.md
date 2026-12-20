# Smart Canteen development progress

## Current checkpoint

The production deployment runs commit 82b3f255a5c24ed31be2c7a6c10ce8b0ac8945bf from PR #58. The API returned the configured UPI recipient with Razorpay disabled. No money moved during verification. External Razorpay Test Mode acceptance (#27) and physical camera testing (#33) remain open.

[UPI checkout](docs/production.md) · #57 adds UPI app and QR payments. Confirm the receiving account in the UPI app before a real payment.

[Production service](docs/production.md) · [#55](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/55) adds a production container and a PostgreSQL restart test. Railway health, sign-in, and both operator roles passed. The database starts with an empty catalog.

[Payment readiness](docs/payment-readiness.md) · [#53](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/53) adds explicit gateway modes, V18 database isolation and customer status checks. Provider acceptance remains open in #27. No live activation.

[Phase 20](docs/evidence.md) · [#51](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/51) · [PR #52](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/52) covers the academic release. The v0.0.300 tag resolves to a73de52c13f7d82ce77dca9bdead47facafe22e9. The official rubric and live provider checks remain open.

[Phase 19](docs/release.md) · [#49](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/49) covers keyboard checkout, interrupted sessions, phone layouts and a single-JAR rehearsal. Check the latest Application run before tagging. External deployment and provider verification remain pending.

[Phase 18](docs/reliability.md) · [#47](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/47) covers database upgrades, checkout races, reconciliation, restore and restart. Initial CI passed 33 backend tests and a 60-request burst. Check the latest PR run for the revised catalog probe. Razorpay evidence uses test doubles.

[Phase 17](docs/audit.md) · [#45](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/45) covers audit and security for implemented flows. The approved retention window is 30 days. Recovery and Google identity flows remain pending. Check CI before tagging.

[Phase 16 sales reports](docs/sales.md) · [#43](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/43) is a v0.0.240 candidate. Frontend tests, both builds and OpenAPI validation passed locally. Confirm reporting rules and check PostgreSQL integration and browser CI before release.

[Campus rewards and updates](docs/campus.md) include student coupons, private dish ratings, personalised picks and the order inbox. See [issue #37](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/37).

[Break pickup and kitchen controls](docs/breaks.md) include pickup targets, pause and resume, portion totals and a refreshed custom cursor. See [issue #35](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/35).

[Issue #33](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/33) adds [QR pickup and receipts](docs/pickup.md), ready-first order updates, stable history pagination, quick search, a desktop cursor switch and grid or list layouts.

[Issue #31](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/31) implements staff-only paid cancellation, refund evidence and mobile discovery. See the [walkthrough](docs/order-care.md) for the policy and provider limitations.

[Counter verification and menu board](docs/counter.md) are tracked in [issue #29](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/29). The owner confirmed staff issue the cash code in person after collecting cash. The customer enters it within five minutes. Razorpay provider verification remains separate.

[v0.0.135](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.135) was verified at bf2d012620815f181dbb07464f884fd4896066b7 after [PR #26](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/26). The responsive menu and [test checkout](docs/test-payments.md) are under [issue #27](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/27). Keep the issue open pending provider evidence.

## Historical release checkpoint

| Checkpoint | Version and tag | Commit | Evidence |
| --- | --- | --- | --- |
| Last release verified before this update | [v0.0.5](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.5) | [`2069889b5bcd365f77a7ab19fadb002a05489c62`](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/2069889b5bcd365f77a7ab19fadb002a05489c62) | [Release evidence for #9](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/9#issuecomment-7387661706) |
| Release introducing the micro-version issue form | [v0.0.6](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.6) | [Resolve the tagged merge SHA on GitHub](https://api.github.com/repos/SmartCanteenSystem/SmartCanteenSystem/commits/v0.0.6) | [Issue #11 and final verification](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/11) |

The remote v0.0.6 tag resolved to 2da9ceca52ec4289b7f6b4015bbca42dafa72a8b. The previous ordering work was reverted on main in PR #14.

## Completed versions and evidence

| Tag | Delivered | Merge commit | Verification |
| --- | --- | --- | --- |
| [v0.0.1](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.1) | Contributor instructions and the pull request docs check. | [a607a79](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/a607a793644add3d46236b1d46c4ea40d26d477a) | [Issue #1](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/1#issuecomment-7386744464) · [PR #2](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/2) · [CI](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/47163801728/job/144458222001) |
| [v0.0.2](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.2) | Backlog of 300 micro-versions, each with a goal and acceptance check. | [0d7700d](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/0d7700d449b2d28a978b6bfecd81c194b6d0407b) | [Issue #3](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/3#issuecomment-7387014914) · [PR #4](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/4) · [CI](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/47165809815/job/144465459413) |
| [v0.0.3](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.3) | Resumable progress record and release verification instructions. | [e90a67c](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/e90a67c9c2a336348c7a878144a171fe8f8310fe) | [Issue #5](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/5#issuecomment-7387374610) · [PR #6](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/6) · [CI](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/47166984286/job/144469658201) |
| [v0.0.4](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.4) | Release-by-release changelog. | [0546199](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/0546199ccb0fe3777254514a3887a8b814c7fb82) | [Issue #7](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/7#issuecomment-7387525162) · [PR #8](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/8) · [CI](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/47169158620/job/144477428834) |
| [v0.0.5](https://github.com/SmartCanteenSystem/SmartCanteenSystem/tree/v0.0.5) | Project README with scope, current capabilities, and planning links. | [2069889](https://github.com/SmartCanteenSystem/SmartCanteenSystem/commit/2069889b5bcd365f77a7ab19fadb002a05489c62) | [Issue #9](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/9#issuecomment-7387661706) · [PR #10](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/10) · [CI](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/47170119527/job/144480835663) |

See [CHANGELOG.md](CHANGELOG.md) for what each version delivered.

## Verified submission

[PR #18](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/18) and v0.0.75 resolve to `b70eb08c3310e16cf20af62c7e906f7af9993ca1`. [PR #20](https://github.com/SmartCanteenSystem/SmartCanteenSystem/pull/20) and v0.0.90 resolve to `50f35b5c1a9df0920e177371db1e4f1e35fc5bd2`. [CI and remote tag checks](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50362690596) passed. See the [demo walkthrough](docs/demo.md).

## Customer cart

[Issue #21](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/21) tracks the v0.0.91–105 increment. Local checks passed on Java 21, PostgreSQL 16.4, Node 24 and Chromium, including parallel additions, owner isolation and reauthentication. [Release checks](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50363854323) verified tag v0.0.105 on `0f84b99df3d72b9f8b9e0918cf4fc895b583992a`.

## Checkout

[Issue #22](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/22) covers checkout through v0.0.120. Ten backend tests and Chromium passed locally. The v0.0.120 tag resolved to `003e73e0b93949850172126180c07b778b6b6434` from PR #25. [Checkout checks](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/50364856563).

## Kitchen and tracking

[Issue #24](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/24) covers the v0.0.121–135 kitchen increment. Thirteen backend tests include method-specific fixtures, staff restrictions, transition races and owner tracking. The Chromium smoke test confirms the unpaid order stays outside the staff queue. No provider verification is simulated in the application API.

| Pending decision | When to resolve it |
| --- | --- |
| Obtain the college rubric, submission format, deadline, and evaluator environment. | Before claiming rubric coverage or finalizing the demo setup. |
| Select a deployment target and authorize any external accounts. | When deployment or integrations enter scope. Cloudflare Pages, Render, and Supabase are candidates. |

Verified payment is required before an order may enter the kitchen. Preserve the approved cash OTP procedure, including its recipient and delivery channel. If those details are unavailable when delivery work begins, retrieve the owner's decision before implementing it. [Payment and kitchen rules](AGENTS.md#payment-and-kitchen-rules)
