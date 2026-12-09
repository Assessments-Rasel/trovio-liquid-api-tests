# Liquid Mainnet API Test Framework

Automated API test suite for the [Blockstream Liquid](https://blockstream.info/liquid/) mainnet,
built as a Sr QA Engineer take-home assessment.

---

## Purpose

Verify correctness, consistency, and boundary behaviour of the Blockstream Liquid REST API
using a purely read-only approach (GET requests only, no wallet, no API key, no local node).

---

## Language and Tool Choices

| Tool | Version | Why |
| --- | --- | --- |
| TypeScript | 5.9.3 | Static types catch contract mismatches at compile time |
| Node.js | 25.2.1 | LTS-class runtime; native `assert/strict` available |
| Playwright Test | ^1.49.0 | Built-in HTTP client, parallel execution, HTML report |
| Cucumber / Gherkin | ^11.0.0 | BDD layer — scenarios readable without code context |
| Axios | ^1.7.0 | Cucumber step HTTP client; typed responses |
| ts-node | ^10.9.0 | Zero-build TypeScript execution for Cucumber steps |

---

## Prerequisites

- **Node.js** 20 or later (tested on 25.2.1)
- **npm** 9 or later (bundled with Node.js)
- Internet access to `blockstream.info`
- **Supported OS:** macOS, Linux, Windows (WSL2 recommended)

---

## Clone and Setup

```bash
git clone https://github.com/Assessments-Rasel/trovio-liquid-api-tests.git
cd trovio-liquid-api-tests

npm ci                        # install exact locked versions
npx playwright install chromium  # install Playwright browser (needed for HTML report only)
```

### Configuration defaults

The base URL is set in `playwright.config.ts`:

```ts
baseURL: 'https://blockstream.info/liquid/api/'
```

No environment variables are required. To override the base URL for Playwright tests:

```bash
BASE_URL=https://your-proxy.example.com/liquid/api/ npm test
```

---

## Running Tests

### Reviewer quick-start (required steps)

```bash
npm ci
npm run typecheck
npm test
npm run test:report
```

### All tests (Playwright + Cucumber)

```bash
npm run test:all
```

### Playwright tests only

```bash
npm test
```

### One Playwright test file

```bash
npx playwright test tests/block-lookup.spec.ts
```

### One Playwright test by name

```bash
npx playwright test --grep "returns the fixture hash"
```

### Cucumber (BDD) tests only

```bash
npm run test:bdd
```

### One Cucumber feature file

```bash
npx cucumber-js features/block_lookup.feature
```

### One Cucumber scenario by name

```bash
npx cucumber-js --name "Retrieve block hash for the fixture height"
```

### TypeScript type check only (no tests)

```bash
npm run typecheck
```

### Open Playwright HTML report

```bash
npm run test:report
```

### Open Cucumber HTML report

```bash
open cucumber-report.html   # macOS
xdg-open cucumber-report.html  # Linux
```

---

## Project Structure

```text
src/
  api/            One module per resource (blocks, transactions, tip)
  fixtures/       Fixed constants: block hash, txids, regex patterns
  types/          TypeScript interfaces for API response shapes
  support/        Request logger
tests/            Playwright spec files (9 files, 11 tests)
features/
  *.feature       Gherkin feature files (9 files, 11 scenarios)
  step_definitions/   Cucumber step implementations
  support/        World class (shared state per scenario)
docs/
  manual-testing.md   Manual investigation evidence and defect reports
  manual-testing.docx Rendered Word version of the above
playwright.config.ts
cucumber.cjs
tsconfig.json
```

---

## Coverage Summary

| # | Playwright spec | Cucumber feature | Scenario |
| --- | --- | --- | --- |
| 1 | `block-lookup.spec.ts` | `block_lookup.feature` | `GET /block-height/3000009` returns the correct hash |
| 2 | `block-details.spec.ts` | `block_details.feature` | Block metadata: id, height, tx_count, timestamp, size, weight |
| 3 | `block-transactions.spec.ts` | `block_transactions.feature` | txids list: count, format, uniqueness |
| 4 | `tx-lookup.spec.ts` | `tx_lookup.feature` | Transaction structure: txid, vin/vout arrays, size |
| 5 | `liquid-outputs.spec.ts` | `liquid_outputs.feature` | Confidential outputs: visible vs commitment-based, never treat hidden as zero |
| 6 | `tx-confirmation-status.spec.ts` | `tx_confirmation.feature` | Status: confirmed, block_height, block_hash |
| 7 | `negative-malformed-inputs.spec.ts` | `negative_malformed.feature` | 400 for `/block/bad`, `/tx/bad`, `/block-height/abc` |
| 8 | `negative-missing-resource.spec.ts` | `negative_missing.feature` | 404 for valid-format txid absent from mainnet |
| 9 | `changing-tip-height.spec.ts` | `tip_height.feature` | Tip height is a live positive integer (never hardcoded) |

**11 Playwright tests · 11 Cucumber scenarios · 51 BDD steps**

---

## Test-Data Strategy

All fixed test data lives in `src/fixtures/liquidFixtures.ts`:

| Constant | Value | Source |
| --- | --- | --- |
| `FIXTURE_BLOCK_HEIGHT` | `3000009` | Historical finalized block; on-chain since 2024 |
| `FIXTURE_BLOCK_HASH` | `641d48c6…e78` | Returned by `GET /block-height/3000009` |
| `FIXTURE_CONFIDENTIAL_TXID` | `5ce71ca4…b7` | A transaction in the fixture block with a mix of confidential and visible outputs |
| `NONEXISTENT_TXID` | `b41c92b0…2a` | SHA-256 of `"trovio-assessment-nonexistent-txid"` — valid hex format, guaranteed absent from mainnet |
| `HEX64_REGEX` | `/^[0-9a-f]{64}$/` | Used to assert all returned hashes are 64-char lowercase hex |

The historical block is immutable — it will never change — so fixture values remain stable across runs.
The tip-height test (`changing-tip-height.spec.ts`) intentionally does **not** assert an exact value because the chain tip advances continuously.

---

## Negative-Case Assumptions

- **`400 Bad Request`** is expected for inputs that fail format validation (non-hex strings, non-numeric heights).
- **`404 Not Found`** is expected for inputs that pass format validation but reference a resource that does not exist.
- The `NONEXISTENT_TXID` is derived from a SHA-256 hash of a known test string; the probability of a collision with an on-chain transaction is negligible.
- Error response bodies are plain text (`"Invalid hex string"`, `"Invalid number"`, `"Transaction not found"`), not JSON — the tests assert on status code only, not body content, to avoid brittleness.

---

## Handling of Public-Service Failures

All tests target `blockstream.info`, a live public API with no SLA guarantee.

- **Network errors / 5xx responses:** The Playwright HTTP client (`liquidClient.ts`) retries once on 5xx before failing. A transport error throws a typed `ApiTransportError` with the original message.
- **Flaky upstream:** If the service is temporarily unavailable, all tests will fail together. This is expected behaviour; no mocking is applied.
- **Rate limiting:** No rate-limit headers were observed during development, and test runs (11 requests in ~4 s) are well within reasonable bounds. If rate limiting is encountered, `playwright.config.ts` can be updated to reduce `workers` to `1`.

---

## Latest Execution Summary

Run date: 2026-12-09 · Time: ~10:06 +06 (UTC+6) · Environment: macOS 25.6.0 · Node.js 25.2.1

### Playwright

```text
11 passed   0 failed   0 skipped   (3.8 s)
```

### Cucumber

```text
11 scenarios (11 passed)
51 steps    (51 passed)
0m03.749s
```

**Manual evidence:** [`docs/manual-testing.md`](docs/manual-testing.md)  
**Defect reports:** 3 observations documented in that file (Section: *Defect Reports and Observations*)

---

## Report Summary

A small HTML report is generated after every Playwright run at `playwright-report/index.html`.
The `playwright-report/` directory is **not committed** (listed in `.gitignore`); open it locally with:

```bash
npm run test:report
```

The Cucumber HTML report (`cucumber-report.html`) is generated at the project root after every
`npm run test:bdd` run and is likewise not committed.

---

## Time Spent

| Activity | Approx. time |
| --- | --- |
| Manual exploration and curl investigation | 2 h |
| Framework scaffolding and configuration | 1.5 h |
| Playwright test implementation | 2 h |
| Cucumber BDD layer implementation | 1.5 h |
| Manual testing documentation | 1.5 h |
| README and plan documentation | 1 h |
| **Total** | **~9.5 h** |

---

## Known Limitations

- Only GET endpoints are tested; write operations do not exist on this API, but Liquid-specific endpoints (asset registry, peg-in/peg-out) were not investigated.
- Pagination on `/block/{hash}/txids` for high-tx-count blocks is untested.
- No concurrency or rate-limit threshold testing.
- Very large or future block heights (overflow edge cases) are untested.
- The `/tx/{id}/status` inconsistency (returns `200 {"confirmed":false}` for nonexistent IDs rather than 404) is documented but not asserted against — it is a defect in the API, not a test gap.

---

## Next Steps

If this were a production test suite:

1. Add a contract test that validates the full response schema (e.g., with Zod or Ajv) rather than asserting individual fields.
2. Extend coverage to Liquid-specific asset endpoints (`/asset/{assetId}`, `/asset/{assetId}/txs`).
3. Add a CI workflow (GitHub Actions) to run on push and schedule a nightly run against the live API.
4. Surface the `/tx/{id}/status` inconsistency to the API maintainers as a formal bug report.

---

## Reused Code

No third-party test helpers or boilerplate were copied. All test logic was written from scratch.
Standard library modules used: `node:assert/strict` (Node.js built-in).

---

## AI Assistance

[Claude](https://claude.ai) (Anthropic) was used for:

- Generating initial project scaffolding and file structure
- Drafting step definitions and spec file skeletons
- Writing and formatting documentation (this README, `docs/manual-testing.md`)

**How generated output was checked:**

- Every test file was read and understood before being accepted; logic was not taken on trust.
- All curl commands in `docs/manual-testing.md` were run live and their outputs compared against what was written — no fabricated responses.
- The typecheck (`npm run typecheck`) and full test runs were executed and confirmed passing before committing.
- The confidential-output assertions, 400/404 boundary logic, and fixture constants were verified against live API responses, not inferred from AI output alone.

Paid AI tools are not required to review this repository. The test logic, assertions, and investigation conclusions are owned by the author.
