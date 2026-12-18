# Smart Canteen development progress

## Release checkpoint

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

## Active increment

[Issue #17](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/17) covers the v0.0.75 acceptance check within the submission work. The V4 migration adds revision counters to both catalog tables. V3 remains reserved for the demo seed.

[Issue #15](https://github.com/SmartCanteenSystem/SmartCanteenSystem/issues/15) on `feat/v0.0.90-catalog-demo` groups related backlog tasks into a runnable submission demo. Intermediate versions remain untagged. The last release remains v0.0.6.

Local checks passed with JDK 21, Maven 3.9.9, PostgreSQL 16.4 and Node 24. Two Spring integration tests cover the role boundaries and catalog lifecycle. Two Node tests exercise search and combined filters. A Chromium smoke test at 375px registered a customer and verified availability changes and restoration from a second administrator window.

## Next action

Check the PR and CI linked to #15. Before tagging the submission, verify a fresh checkout, review remaining [backlog](TODO.md) acceptance checks including OpenAPI, accessibility and failure cases, and confirm the college rubric. See [setup and demo](README.md) for current technical choices.

| Pending decision | When to resolve it |
| --- | --- |
| Obtain the college rubric, submission format, deadline, and evaluator environment. | Before claiming rubric coverage or finalizing the demo setup. |
| Select a deployment target and authorize any external accounts. | When deployment or integrations enter scope. Cloudflare Pages, Render, and Supabase are candidates. |

Verified payment is required before an order may enter the kitchen. Preserve the approved cash OTP procedure, including its recipient and delivery channel. If those details are unavailable when delivery work begins, retrieve the owner's decision before implementing it. [Payment and kitchen rules](AGENTS.md#payment-and-kitchen-rules)


