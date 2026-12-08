# Trovio Senior QA Take-Home — Delivery Plan

**Target:** Blockstream Liquid mainnet Esplora API (`https://blockstream.info/liquid/api`)
**Stack:** TypeScript + Playwright Test (`@playwright/test`, using its built-in `request` context — no browser/UI involved)
**Time box:** 3 working days
**Plan author's note:** This document is the plan only. No code has been written yet. It is meant to be reviewed before implementation starts.

---

## 1. Goal and interpretation of the brief

Build a small, maintainable, read-only API test suite (~8–10 tests) against fixed Liquid mainnet fixtures, plus a short written record of manual investigation into edge-case behaviour (malformed inputs, a well-formed-but-missing transaction ID, and the "changing data" tip-height check). The deliverable needs to be easy for another engineer to clone and run with zero wallet/API-key setup, since everything is GET-only against public data.

AI assistance disclosure (per the assessment's rules — to be repeated in the final README): Claude (Anthropic) is used as a pair-programming/planning aid for scaffolding, boilerplate, and documentation drafting. All test logic, assertions, and investigation conclusions are reviewed and owned by me before submission.

---

## 2. Open items / assumptions to resolve on Day 1

- **Live network check pending.** My current planning sandbox has outbound access to `blockstream.info` blocked by its egress allowlist, so the exact status codes/response bodies for the malformed-input and missing-resource scenarios below are *not yet confirmed live* — they're my best expectation based on the Esplora `API.md` conventions (Blockchair/Esplora backends typically return `400 Bad Request` with a short plain-text error for malformed hex/height params, and `404 Not Found` — often with body `"Transaction not found"` — for well-formed-but-absent resources). **Day 1, step 1 is to run the actual probes from an environment with real network access and record the real codes/bodies before writing any assertion**, exactly as the brief asks ("Record the status codes and error responses and explain the expected behaviour used in your assertions"). The plan below is structured so this is a quick, isolated task (a `curl`/Postman pass, written into `INVESTIGATION.md`) that happens before the negative tests are coded.
- **Fixture freshness.** The brief states the fixture was verified 2026-12-04. I'll re-confirm the block hash and `tx_count = 3` on Day 1 as part of the same investigation pass, since mainnet data is immutable once confirmed but I want to verify my own copy of the fixture constants is byte-exact before hardcoding it.
- **Missing-resource txid selection.** I'll construct a syntactically valid 64-char hex string that is vanishingly unlikely to exist (e.g. a hash of a known string, or a well-known "burn-style" all-but-one-bit pattern) rather than guessing — and document the reasoning, as the brief explicitly asks me to explain how I selected it and how it differs from a malformed ID.

---

## 3. Tech stack and rationale

| Choice | Reasoning |
|---|---|
| **TypeScript** | Preferred by the brief; strong typing helps model Esplare's mixed plain-text/JSON responses and the confidential-vs-visible output shapes without runtime surprises. |
| **Playwright Test** (`@playwright/test`) | Chosen over Jest/Vitest/Mocha per your direction. Its built-in `request` fixture gives a first-class HTTP client (no separate axios/supertest dependency needed), native parallel test isolation, built-in retries at the test level, an HTML report out of the box, and trace/log capture on failure — all useful for an API-only suite even though no browser is used. `playwright.config.ts` centralizes base URL, timeout, and retry policy, which maps directly to the brief's "explain timeouts and retries" requirement. |
| **No schema library dependency (or a minimal one, e.g. `zod`, still deciding)** | Esplora responses are small and stable; lightweight hand-written type guards may be enough and keep the dependency footprint small. Will revisit on Day 1 once the real response shapes are confirmed. |
| **dotenv-style config, no secrets** | Only a base URL and tunable timeout/retry values are configurable — no API keys exist for this API. |

---

## 4. Architecture / design pattern

**Pattern: a thin "API Client" (Gateway) layer per resource, consumed by tests — similar in spirit to the Page Object Model but for HTTP resources instead of UI pages.**

```
src/
  api/
    liquidClient.ts        # thin wrapper around Playwright's APIRequestContext
                            # (base URL, default headers, timeout, retry-on-5xx policy, logging hook)
    blocks.ts               # BlockApi: getBlockHeight(height), getBlock(hash), getBlockTxids(hash)
    transactions.ts         # TxApi: getTx(txid), getTxStatus(txid)
    tip.ts                  # TipApi: getTipHeight()
  fixtures/
    liquidFixtures.ts       # fixed constants: FIXTURE_BLOCK_HEIGHT, FIXTURE_BLOCK_HASH,
                            # FIXTURE_CONFIDENTIAL_TXID, HEX64_REGEX, well-known malformed inputs,
                            # the constructed "valid-format but non-existent" txid + rationale comment
  types/
    liquid.ts                # TS interfaces: BlockSummary, Transaction, Vin, Vout
                            # (Vout modeled as a union: VisibleVout | ConfidentialVout)
  support/
    logger.ts               # structured request/response logger (method, url, status, duration, truncated body)
    assertions.ts           # small custom matchers, e.g. expectHex64(), expectConfirmed()
tests/
  block-lookup.spec.ts
  block-details.spec.ts
  block-transactions.spec.ts
  tx-lookup.spec.ts
  liquid-outputs.spec.ts
  tx-confirmation-status.spec.ts
  negative-malformed-inputs.spec.ts
  negative-missing-resource.spec.ts
  changing-tip-height.spec.ts
INVESTIGATION.md            # manual investigation notes (malformed inputs, missing resource,
                            # fixture verification) — written before the negative tests, cited from them
playwright.config.ts
README.md
package.json / tsconfig.json
```

Design choices this supports:

- **No test depends on another test's side effects.** Each spec re-derives what it needs from `liquidFixtures.ts` constants or makes its own independent call; nothing is created, so there's no teardown to manage.
- **Reuse without repeated polling.** Fixture-based specs (block/tx/status/outputs) all key off the *same* fixed height/hash/txid, so Playwright's parallel workers will hit the API a bounded, small number of times rather than polling in a loop. Where the same response is needed by multiple assertions *within one test*, it's fetched once and reused across multiple `expect()` calls rather than re-fetched.
- **Service layer isolates HTTP concerns from assertions**, so if Esplora changes a path or Playwright's API changes, only `api/*.ts` needs edits.
- **Logging is centralized** in `liquidClient.ts` so every request/response (method, URL, status, latency, truncated body) is captured once, consistently, and attached to the Playwright report — not scattered `console.log`s per test.

---

## 5. Fixed fixture data

| Constant | Value |
|---|---|
| Historical block height | `3000009` |
| Expected block hash | `641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78` |
| Block tx count | `3` |
| Confidential transaction ID | `5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7` (64 hex chars) — will still be re-copied directly from a verified `GET /block/{hash}/txids` response on Day 1 rather than retyped, as a sanity check |

All constants live in one file (`liquidFixtures.ts`) so a reviewer can see, at a glance, every external data point the suite depends on, and so a future fixture change (e.g. if Blockstream ever reorganizes test data) only requires editing one file.

---

## 6. Test matrix (target: 9 tests)

| # | File | Scenario | Key assertions |
|---|---|---|---|
| 1 | `block-lookup.spec.ts` | `GET /block-height/3000009` | Plain-text body; exactly 64 hex chars; equals fixture hash |
| 2 | `block-details.spec.ts` | `GET /block/{hash}` | `id === hash`; `height === 3000009`; `tx_count === 3`; `timestamp` is a positive integer; `size`/`weight` are positive numbers; no assertion on Bitcoin-only mining fields |
| 3 | `block-transactions.spec.ts` | `GET /block/{hash}/txids` | Array of 3 unique strings, each 64 hex chars; length equals block's `tx_count` (cross-checked against test 2's fixture, not re-fetched) |
| 4 | `tx-lookup.spec.ts` | `GET /tx/{confidential_txid}` | `txid` matches request; txid is present in the txids list from test 3's fixture list; `vin`/`vout` are arrays; spot-check field types (`version`, `locktime`, `size`) |
| 5 | `liquid-outputs.spec.ts` | Same tx, output shapes | At least one vout has `value`(number) + `asset`(64-hex string); at least one vout has `valuecommitment` + `assetcommitment` (hex strings) instead; explicitly assert hidden-amount outputs are *never* treated as/defaulted to `0` — i.e. the test fails loudly if a commitment field is missing rather than silently assuming zero |
| 6 | `tx-confirmation-status.spec.ts` | `GET /tx/{confidential_txid}/status` | `confirmed === true`; `block_height === 3000009`; `block_hash === fixture hash` |
| 7 | `negative-malformed-inputs.spec.ts` | `GET /block/not-a-valid-hash`, `GET /tx/not-a-valid-txid`, `GET /block-height/abc` | Asserts the *actual observed* status/body recorded in `INVESTIGATION.md` (e.g. `400` with a specific error string) — not a guessed code. One `test.describe` with 3 cases, or 3 `test()`s in the same file, counted as one scenario per the brief's "a few negative tests" guidance |
| 8 | `negative-missing-resource.spec.ts` | `GET /tx/{well-formed, nonexistent txid}` | Status/body matches what's recorded in `INVESTIGATION.md` for "not found" (expected `404`); explicit comment distinguishing this from test 7 (malformed = client sent garbage; this = client sent a valid-shaped ID the chain has simply never seen) |
| 9 | `changing-tip-height.spec.ts` | `GET /blocks/tip/height` | Plain-text body; parses to an integer; integer `> 0`; **no** equality check against any hardcoded height |

That's 9, within the 8–10 target, with tests 7 and 8 together covering "a view negative tests" plus the malformed/missing-resource requirements as distinct scenarios.

---

## 7. Manual investigation workflow (the other half of the deliverable)

Before `negative-malformed-inputs.spec.ts` and `negative-missing-resource.spec.ts` are coded:

1. Run the three malformed-input calls and the missing-resource call manually (`curl -i` or Postman) against the live API.
2. Record, in `INVESTIGATION.md`: exact request, exact status code, exact response body (or first ~200 chars if long), and a short note on *why* that's the expected behaviour (e.g. "Esplora validates hex length before touching the chain, so this fails fast with 400 rather than querying storage" vs. "a well-formed 64-hex ID reaches the lookup layer and returns 404 because no such txid is indexed").
3. Only then write the assertions, each with a comment citing the relevant `INVESTIGATION.md` line — so a reviewer can see the assertion isn't guessed, it's evidence-based.
4. Also use this pass to re-verify the confidential txid constant byte-for-byte (see §5) and confirm `tx_count = 3` for the fixture block.

This directly answers the brief's "demonstrate manual investigation" requirement and gives the negative tests a documented rationale instead of assumed status codes.

---

## 8. Error handling, timeouts, retries, logging

- **Timeouts:** a conservative per-request timeout (e.g. 10s) set once in `playwright.config.ts` / `liquidClient.ts`, long enough for a public API with normal latency but short enough that a hung request fails the test run quickly rather than stalling CI.
- **Retries:** distinguish *test-level* flake retries (Playwright's `retries` config, used sparingly — e.g. 1 retry only in CI, 0 locally) from *transport-level* retries inside `liquidClient.ts` for idempotent GETs on transient 5xx/network errors (small fixed number, e.g. 2, with short backoff) — never retrying on 4xx, since a 4xx is a deterministic client-side result, not a transient failure.
- **Distinguishing service failures from invalid data:** the client layer throws a typed `ApiTransportError` for network/5xx/timeout issues, separate from a normal typed response object returned for any 2xx/4xx — so a test asserting "this malformed input returns 400" is asserting on *data*, while an actual network outage surfaces as a distinct transport error rather than a confusing assertion failure. This keeps failure output readable: "the API returned something unexpected" vs. "the API was unreachable" are visibly different.
- **Logging:** every call logs method, path, status, latency, and a truncated body through one logger, attached to the Playwright HTML report/trace, so a failure is debuggable from the report alone without re-running.
- **Preserving assertion failures:** avoid `try/catch` swallowing inside tests; let Playwright's own soft/hard assertion failures surface normally, and only catch at the transport layer to re-throw as the typed error above.

---

## 9. Reporting and "easy for another engineer to run"

- `npm install && npm test` as the only two commands needed (no env vars, no keys).
- Playwright's built-in HTML report (`npx playwright show-report`) for a visual pass/fail + request log view.
- README covers: prerequisites (Node version), install/run commands, how to read the report, the AI-assistance disclosure, a short "design decisions" section pointing at this plan/`INVESTIGATION.md`, and known limitations (e.g. "fixture hash verified as of 2026-12-04 per the brief; mainnet data is immutable once confirmed so this should remain stable").
- Optional stretch (time-permitting, Day 3): a minimal GitHub Actions workflow running the suite on push, since the brief rewards making the work easy to run/verify for a reviewer.

---

## 10. Three-day timeline

| Day | Focus |
|---|---|
| **Day 1** | Manual investigation pass (§7) and `INVESTIGATION.md`; scaffold repo (`package.json`, `tsconfig.json`, `playwright.config.ts`, folder structure); build `liquidClient.ts`, fixtures, and types; implement tests 1–3 (block lookup, block details, block txids). |
| **Day 2** | Implement tests 4–6 (tx lookup, outputs incl. confidential/commitment handling, confirmation status); implement tests 7–9 (negative + changing-tip-height) using the investigation findings; add logging/retry/timeout plumbing if not already done. |
| **Day 3** | Full suite run and review; write README and finalize `INVESTIGATION.md`; polish error-handling/typed-error layer; optional CI workflow; final repo cleanup, commit, tag the submission SHA, and a last manual sanity run against live mainnet to catch any fixture drift since Day 1. |

Each day ends with a commit, so if time runs out, the most recent commit represents a coherent, explainable checkpoint — in line with the brief's "submit partial work and explain priorities" instruction.

---

## 11. Risks / things to watch

- **Fixture string transcription** — hex strings are easy to mistype; the txid/hash constants will be re-copied from a live API response, not retyped from the brief, before being hardcoded.
- **Esplora error-response conventions can vary by endpoint** (e.g. the malformed-height case might behave differently from the malformed-hash case) — the investigation pass treats each of the three malformed inputs as independently verified, not assumed to share one status code.
- **Network reachability during development** — confirm `blockstream.info` is reachable from wherever the suite actually runs (local machine/CI) before relying on it; my current planning environment has it blocked, which is why §2 flags this as the first real task rather than something already confirmed.

---

## 12. Submission checklist (for Day 3)

- [ ] Public (or reviewer-accessible) GitHub repo URL
- [ ] Final commit SHA communicated
- [ ] README with run instructions, AI-assistance disclosure, and design-decision summary
- [ ] `INVESTIGATION.md` with recorded status codes/bodies for malformed + missing-resource cases, and fixture re-verification notes
- [ ] 8–10 passing tests, independent of run order
- [ ] No wallet/API key/broadcast/load-test code present
