# Liquid API Test Framework — Plan

**Goal:** API test suite against Blockstream Liquid mainnet. GET-only, no API key needed.

**Stack:** TypeScript · Playwright (technical tests) · Cucumber/Gherkin (BDD tests) · Node.js 20+

---

## Test coverage

| # | Scenario |
|---|---|
| 1 | Block hash lookup by height |
| 2 | Block metadata (id, height, tx_count, timestamp, size, weight) |
| 3 | Block txids list — count, format, uniqueness |
| 4 | Transaction structure — txid, vin/vout arrays, size |
| 5 | Confidential outputs — visible vs commitment-based, never treat hidden as zero |
| 6 | Transaction confirmation status |
| 7 | Malformed inputs return 400 (3 cases) |
| 8 | Valid-format but nonexistent txid returns 404 |
| 9 | Live tip height is a positive integer (not hardcoded) |

---

## Project structure

```
src/api/          — one module per resource (blocks, transactions, tip)
src/fixtures/     — all fixed constants (block hash, txids, regex)
src/types/        — TypeScript interfaces
src/support/      — logger
tests/            — Playwright spec files (11 tests)
features/         — Gherkin feature files + Cucumber step definitions (11 scenarios)
INVESTIGATION.md  — manual curl probes recorded before negative tests were written
```

---

## Fixture data

| Item | Value |
|---|---|
| Block height | `3000009` |
| Block hash | `641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78` |
| Confidential txid | `5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7` |

Verified live on 2026-12-08.

---

## Run

```bash
npm install
npx playwright install chromium

npm test            # Playwright
npm run test:bdd    # Cucumber
npm run test:all    # both
```
