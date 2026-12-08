# Liquid Mainnet API Test Framework

API test suite for the [Blockstream Liquid](https://blockstream.info/liquid/) mainnet.
GET-only. No wallet, API key, or local node required.

Two test layers:
- **Playwright** — 11 technical tests (HTTP client, typed assertions, HTML report)
- **Cucumber/Gherkin** — 11 BDD scenarios (human-readable specifications)

---

## Prerequisites

- Node.js 20+
- Internet access to `blockstream.info`

---

## Setup

```bash
npm install
npx playwright install chromium
```

---

## Run all tests (Playwright + Cucumber)

```bash
npm run test:all
```

---

## Run Playwright tests only

```bash
npm test
```

---

## Run one Playwright test file

```bash
npx playwright test tests/block-lookup.spec.ts
```

---

## Run one Playwright test by name

```bash
npx playwright test --grep "returns the fixture hash"
```

---

## Run Cucumber (BDD) tests only

```bash
npm run test:bdd
```

---

## Run one Cucumber feature file

```bash
npx cucumber-js features/block_lookup.feature
```

---

## Run one Cucumber scenario by name

```bash
npx cucumber-js --name "Retrieve block hash for the fixture height"
```

---

## View Playwright HTML report

```bash
npm run test:report
```

Opens `playwright-report/index.html`. Shows pass/fail per test plus the full request/response log on failure.

---

## View Cucumber HTML report

```bash
open cucumber-report.html
```

Generated after every `npm run test:bdd` run.

---

## Run TypeScript type check (no tests)

```bash
npx tsc --noEmit
```

---

## What is tested

| # | File | Scenario |
|---|---|---|
| 1 | `block-lookup.spec.ts` | `GET /block-height/3000009` returns the correct hash |
| 2 | `block-details.spec.ts` | Block metadata: id, height, tx_count, timestamp, size, weight |
| 3 | `block-transactions.spec.ts` | txids list: 3 unique 64-hex strings matching tx_count |
| 4 | `tx-lookup.spec.ts` | Transaction structure: txid, vin/vout arrays, size |
| 5 | `liquid-outputs.spec.ts` | Confidential outputs: visible vs commitment-based, never treat hidden as zero |
| 6 | `tx-confirmation-status.spec.ts` | Status: confirmed, block_height, block_hash |
| 7 | `negative-malformed-inputs.spec.ts` | 400 for `/block/bad`, `/tx/bad`, `/block-height/abc` |
| 8 | `negative-missing-resource.spec.ts` | 404 for valid-format txid absent from mainnet |
| 9 | `changing-tip-height.spec.ts` | Tip height is a positive integer (never hardcoded) |

The BDD feature files in `features/` cover the same 9 scenarios in Gherkin.

---

## Project structure

```
src/
  api/           # One module per resource (blocks, transactions, tip)
  fixtures/      # All fixed constants (block hash, txids, regex)
  types/         # TypeScript interfaces for API responses
  support/       # Logger
tests/           # Playwright spec files
features/        # Gherkin feature files + Cucumber step definitions
INVESTIGATION.md # Manual curl probes — recorded before negative tests were written
```

---

## AI assistance disclosure

Claude (Anthropic) was used for planning, scaffolding, and documentation drafting.
All test logic, assertions, and investigation conclusions were reviewed and are owned by the author.

---

## Fixture note

Historical block `3000009` and its transactions are fixed on-chain and do not change.
Verified live on 2026-12-08. The tip-height test (`changing-tip-height.spec.ts`) intentionally does not assert an exact value because the chain tip grows continuously.
