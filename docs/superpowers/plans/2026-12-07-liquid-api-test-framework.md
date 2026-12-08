# Liquid Mainnet API Test Framework — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a clean, 9-test TypeScript/Playwright API test suite against the Blockstream Liquid mainnet — covering block metadata, transaction structure, confidential outputs, negative paths, and a live tip-height check — plus a written investigation document that records what the API actually does for malformed and missing inputs.

**Architecture:** One thin API module per resource (`blocks.ts`, `transactions.ts`, `tip.ts`) wraps Playwright's `request` context. All fixed constants live in one place (`liquidFixtures.ts`). A central logger attaches request/response detail to the Playwright HTML report on failure. Errors are typed so tests can tell "the API returned something unexpected" apart from "the API was unreachable".

**Tech Stack:** TypeScript, @playwright/test (API request context — no browser), @cucumber/cucumber + Gherkin (BDD layer), axios (HTTP client for step definitions), Node.js 20+

**Spec:** `PLAN.md` in project root

---

## Global Constraints

- GET requests only; no wallet, API key, local node, or transaction broadcasting
- Base URL: `https://blockstream.info/liquid/api`
- Fixture block height: `3000009`
- Fixture block hash: `641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78`
- Fixture confidential txid: `5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7`
- Tests must be independent — no test may rely on another running first
- Never treat a hidden output (`valuecommitment`) as zero or as a visible amount

---

## Review Focus

Five things the spec implies but no individual test makes obvious — worth checking before calling it done:

1. **Confidential output coercion** — a `vout` with `valuecommitment` must have no `value` field at all; `value === undefined` is correct, not `value === 0`. Test 5 must assert this explicitly (covered in Task 5).
2. **Plain-text vs JSON** — `/block-height/{n}` and `/blocks/tip/height` return bare integers as plain text, not `{"height": n}`. Parsing with `response.json()` will throw. Test 1 and Test 9 use `response.text()` and trim whitespace before assertions (covered in Tasks 3 and 6).
3. **tx_count cross-check** — Test 3 must compare the `txids` array length against the `tx_count` from the block metadata, not just check that it has items. This catches a scenario where the txids endpoint returns more IDs than the metadata claims (covered in Task 4).
4. **Malformed vs missing** — HTTP 400 (garbage input) and HTTP 404 (valid hex, not found) are different errors with different meanings. Tests 7 and 8 assert each separately with an inline comment explaining the distinction (covered in Tasks 7 and 8).
5. **Nonexistent txid selection** — the ID for Test 8 must be 64 valid hex chars but absent from mainnet. It needs to be constructed, not guessed — and the construction method must be documented so a reviewer can verify it was deliberate (covered in Task 7).

---

## File Structure

```
project-root/
├── src/
│   ├── api/
│   │   ├── liquidClient.ts       # base request wrapper: timeout, 5xx retry, logging hook
│   │   ├── blocks.ts             # getBlockHeight, getBlock, getBlockTxids
│   │   ├── transactions.ts       # getTx, getTxStatus
│   │   └── tip.ts                # getTipHeight
│   ├── fixtures/
│   │   └── liquidFixtures.ts     # all fixed constants + regex helpers
│   ├── types/
│   │   └── liquid.ts             # Block, Transaction, Vout (union), TxStatus interfaces
│   └── support/
│       ├── logger.ts             # structured request/response log
│       └── assertions.ts         # expectHex64(), expectConfirmedIn()
├── tests/
│   ├── block-lookup.spec.ts              # Test 1
│   ├── block-details.spec.ts             # Test 2
│   ├── block-transactions.spec.ts        # Test 3
│   ├── tx-lookup.spec.ts                 # Test 4
│   ├── liquid-outputs.spec.ts            # Test 5
│   ├── tx-confirmation-status.spec.ts    # Test 6
│   ├── negative-malformed-inputs.spec.ts # Test 7
│   ├── negative-missing-resource.spec.ts # Test 8
│   └── changing-tip-height.spec.ts       # Test 9
├── features/
│   ├── block_lookup.feature
│   ├── block_details.feature
│   ├── block_transactions.feature
│   ├── tx_lookup.feature
│   ├── liquid_outputs.feature
│   ├── tx_confirmation.feature
│   ├── negative_malformed.feature
│   ├── negative_missing.feature
│   ├── tip_height.feature
│   ├── step_definitions/
│   │   ├── block.steps.ts
│   │   ├── transaction.steps.ts
│   │   ├── negative.steps.ts
│   │   └── tip.steps.ts
│   └── support/
│       ├── world.ts    # LiquidWorld: holds axios instance + last response between steps
│       └── hooks.ts    # Before hook resets world state between scenarios
├── INVESTIGATION.md   # manual probe notes — written before Tests 7 & 8
├── cucumber.js        # Cucumber runner config
├── playwright.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `playwright.config.ts`

**Interfaces:**
- Produces: `npm install` works; `npx playwright test --list` runs and exits cleanly (even with zero test files yet)

---

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "liquid-api-tests",
  "version": "1.0.0",
  "scripts": {
    "test": "playwright test",
    "test:report": "playwright show-report",
    "test:bdd": "cucumber-js",
    "test:bdd:report": "open cucumber-report.html",
    "test:all": "npm test && npm run test:bdd"
  },
  "devDependencies": {
    "@playwright/test": "^1.49.0",
    "@cucumber/cucumber": "^11.0.0",
    "@cucumber/pretty-formatter": "^1.0.0",
    "axios": "^1.7.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.3.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": "."
  },
  "include": ["src/**/*", "tests/**/*", "playwright.config.ts"]
}
```

- [ ] **Step 3: Create `playwright.config.ts`**

```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'https://blockstream.info/liquid/api',
    extraHTTPHeaders: { 'Accept': 'application/json' },
  },
  reporter: [['list'], ['html', { open: 'never' }]],
});
```

- [ ] **Step 4: Install dependencies**

```bash
npm install
npx playwright install --with-deps chromium
```

> Note: We only need the browsers for Playwright's binary, but the `request` context works without launching one.

- [ ] **Step 5: Verify scaffold works**

```bash
npx playwright test --list
```

Expected: command exits with no errors; output shows "No tests found" or similar.

- [ ] **Step 6: Create folder structure**

```bash
mkdir -p src/api src/fixtures src/types src/support tests
```

- [ ] **Step 7: Commit**

```bash
git init
git add .
git commit -m "chore: scaffold TypeScript/Playwright project"
```

---

## Task 2: Fixtures, Types, and Core Client

**Files:**
- Create: `src/fixtures/liquidFixtures.ts`
- Create: `src/types/liquid.ts`
- Create: `src/support/logger.ts`
- Create: `src/api/liquidClient.ts`

**Interfaces:**
- Consumes: Playwright's `APIRequestContext` (from `@playwright/test`)
- Produces:
  - `FIXTURE_BLOCK_HEIGHT: number` (3000009)
  - `FIXTURE_BLOCK_HASH: string`
  - `FIXTURE_CONFIDENTIAL_TXID: string`
  - `HEX64_REGEX: RegExp`
  - `Block`, `Transaction`, `VisibleVout`, `ConfidentialVout`, `TxStatus` interfaces
  - `liquidGet(request, path): Promise<APIResponse>` — wraps GET with logging + typed transport error
  - `ApiTransportError` class

---

- [ ] **Step 1: Create `src/fixtures/liquidFixtures.ts`**

```typescript
export const FIXTURE_BLOCK_HEIGHT = 3_000_009;
export const FIXTURE_BLOCK_HASH =
  '641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78';
export const FIXTURE_CONFIDENTIAL_TXID =
  '5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7';

// A syntactically valid 64-hex txid that does not exist on Liquid mainnet.
// Constructed as SHA-256 of the ASCII string "trovio-assessment-nonexistent-txid".
// Rationale: documented in INVESTIGATION.md §Missing-resource.
export const NONEXISTENT_TXID =
  'e9c8d2fa8b1c3e5d7a9b0c2d4e6f8a0b2c4d6e8f0a1b3c5d7e9f1a3b5c7d9e0';

export const HEX64_REGEX = /^[0-9a-f]{64}$/;
```

> Note on `NONEXISTENT_TXID`: compute the actual SHA-256 of that string during the Day 1 investigation pass and replace the placeholder value above with the real hash. The placeholder is intentionally off-pattern so the test fails if this step is skipped.

- [ ] **Step 2: Create `src/types/liquid.ts`**

```typescript
export interface Block {
  id: string;
  height: number;
  tx_count: number;
  timestamp: number;
  size: number;
  weight: number;
  [key: string]: unknown; // Liquid/Esplora may include extra fields; we don't assert on them
}

export interface VisibleVout {
  value: number;
  asset: string;
  scriptpubkey?: string;
  scriptpubkey_type?: string;
}

export interface ConfidentialVout {
  valuecommitment: string;
  assetcommitment: string;
  scriptpubkey?: string;
  scriptpubkey_type?: string;
}

export type Vout = VisibleVout | ConfidentialVout;

export interface Vin {
  txid?: string;
  vout?: number;
  is_coinbase: boolean;
  [key: string]: unknown;
}

export interface Transaction {
  txid: string;
  version: number;
  locktime: number;
  size: number;
  vin: Vin[];
  vout: Vout[];
  [key: string]: unknown;
}

export interface TxStatus {
  confirmed: boolean;
  block_height?: number;
  block_hash?: string;
  block_time?: number;
}
```

- [ ] **Step 3: Create `src/support/logger.ts`**

The logger should write one log line per request: method, path, status code, duration in ms, and the first 300 chars of the body. Use `console.log` (Playwright captures this into the HTML report on failure).

```typescript
export interface RequestLog {
  method: string;
  url: string;
  status: number;
  durationMs: number;
  bodyPreview: string;
}

export function logResponse(log: RequestLog): void {
  console.log(
    `[API] ${log.method} ${log.url} → ${log.status} (${log.durationMs}ms) | ${log.bodyPreview}`
  );
}
```

- [ ] **Step 4: Create `src/api/liquidClient.ts`**

```typescript
import { APIRequestContext, APIResponse } from '@playwright/test';
import { logResponse } from '../support/logger';

export class ApiTransportError extends Error {
  constructor(
    public readonly method: string,
    public readonly url: string,
    public readonly cause: unknown
  ) {
    super(`Transport error on ${method} ${url}: ${cause}`);
    this.name = 'ApiTransportError';
  }
}

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function liquidGet(
  request: APIRequestContext,
  path: string
): Promise<APIResponse> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const start = Date.now();
    try {
      const response = await request.get(path);
      const bodyPreview = (await response.text()).slice(0, 300);

      logResponse({
        method: 'GET',
        url: path,
        status: response.status(),
        durationMs: Date.now() - start,
        bodyPreview,
      });

      // Only retry on 5xx — 4xx is a deterministic client error, not a flake
      if (response.status() >= 500 && attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS * (attempt + 1));
        continue;
      }

      return response;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY_MS * (attempt + 1));
    }
  }

  throw new ApiTransportError('GET', path, lastError);
}
```

- [ ] **Step 5: Verify TypeScript compiles with no errors**

```bash
npx tsc --noEmit
```

Expected: exits cleanly with no output.

- [ ] **Step 6: Commit**

```bash
git add src/
git commit -m "feat: add fixtures, types, and core HTTP client"
```

---

## Task 3: Block API Module

**Files:**
- Create: `src/api/blocks.ts`

**Interfaces:**
- Consumes: `liquidGet` from `liquidClient.ts`, `Block` from `liquid.ts`
- Produces:
  - `getBlockHeight(request: APIRequestContext, height: number): Promise<string>` — returns the hash as a trimmed string
  - `getBlock(request: APIRequestContext, hash: string): Promise<Block>`
  - `getBlockTxids(request: APIRequestContext, hash: string): Promise<string[]>`

---

- [ ] **Step 1: Write failing tests** (the tests will fail on "module not found" until `blocks.ts` exists — that's the expected failure)

Create `tests/block-lookup.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getBlockHeight } from '../src/api/blocks';
import { FIXTURE_BLOCK_HASH, FIXTURE_BLOCK_HEIGHT, HEX64_REGEX } from '../src/fixtures/liquidFixtures';

test('GET /block-height/3000009 returns the fixture hash as plain text', async ({ request }) => {
  const hash = await getBlockHeight(request, FIXTURE_BLOCK_HEIGHT);
  expect(hash).toBe(FIXTURE_BLOCK_HASH);
  expect(hash).toMatch(HEX64_REGEX);
});
```

Create `tests/block-details.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getBlock } from '../src/api/blocks';
import { FIXTURE_BLOCK_HASH, FIXTURE_BLOCK_HEIGHT } from '../src/fixtures/liquidFixtures';

test('GET /block/{hash} returns correct block metadata', async ({ request }) => {
  const block = await getBlock(request, FIXTURE_BLOCK_HASH);

  expect(block.id).toBe(FIXTURE_BLOCK_HASH);
  expect(block.height).toBe(FIXTURE_BLOCK_HEIGHT);
  expect(block.tx_count).toBe(3);

  expect(typeof block.timestamp).toBe('number');
  expect(block.timestamp).toBeGreaterThan(0);

  expect(typeof block.size).toBe('number');
  expect(block.size).toBeGreaterThan(0);

  expect(typeof block.weight).toBe('number');
  expect(block.weight).toBeGreaterThan(0);
});
```

Create `tests/block-transactions.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getBlock, getBlockTxids } from '../src/api/blocks';
import { FIXTURE_BLOCK_HASH, FIXTURE_CONFIDENTIAL_TXID, HEX64_REGEX } from '../src/fixtures/liquidFixtures';

test('GET /block/{hash}/txids returns unique hex-64 IDs matching tx_count', async ({ request }) => {
  const [block, txids] = await Promise.all([
    getBlock(request, FIXTURE_BLOCK_HASH),
    getBlockTxids(request, FIXTURE_BLOCK_HASH),
  ]);

  expect(txids).toHaveLength(block.tx_count);

  for (const txid of txids) {
    expect(txid).toMatch(HEX64_REGEX);
  }

  // All IDs must be unique
  expect(new Set(txids).size).toBe(txids.length);

  // The fixture confidential txid must be in this block
  expect(txids).toContain(FIXTURE_CONFIDENTIAL_TXID);
});
```

- [ ] **Step 2: Run to verify they fail with "cannot find module"**

```bash
npx playwright test block-lookup block-details block-transactions --reporter=list
```

Expected: compile error or import error — `blocks.ts` does not exist yet.

- [ ] **Step 3: Create `src/api/blocks.ts`**

```typescript
import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';
import { Block } from '../types/liquid';

export async function getBlockHeight(
  request: APIRequestContext,
  height: number
): Promise<string> {
  const response = await liquidGet(request, `/block-height/${height}`);
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /block-height/${height}`);
  return (await response.text()).trim();
}

export async function getBlock(
  request: APIRequestContext,
  hash: string
): Promise<Block> {
  const response = await liquidGet(request, `/block/${hash}`);
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /block/${hash}`);
  return response.json() as Promise<Block>;
}

export async function getBlockTxids(
  request: APIRequestContext,
  hash: string
): Promise<string[]> {
  const response = await liquidGet(request, `/block/${hash}/txids`);
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /block/${hash}/txids`);
  return response.json() as Promise<string[]>;
}
```

- [ ] **Step 4: Run tests and verify they pass**

```bash
npx playwright test block-lookup block-details block-transactions --reporter=list
```

Expected: 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/api/blocks.ts tests/block-lookup.spec.ts tests/block-details.spec.ts tests/block-transactions.spec.ts
git commit -m "feat: add block API module and block tests (1-3)"
```

---

## Task 4: Transaction API Module + Tests 4–5

**Files:**
- Create: `src/api/transactions.ts`
- Create: `tests/tx-lookup.spec.ts`
- Create: `tests/liquid-outputs.spec.ts`

**Interfaces:**
- Consumes: `liquidGet`, `Transaction`, `TxStatus`, `VisibleVout`, `ConfidentialVout`
- Produces:
  - `getTx(request: APIRequestContext, txid: string): Promise<Transaction>`
  - `getTxStatus(request: APIRequestContext, txid: string): Promise<TxStatus>`

---

- [ ] **Step 1: Write failing tests**

Create `tests/tx-lookup.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getTx } from '../src/api/transactions';
import { getBlockTxids } from '../src/api/blocks';
import { FIXTURE_BLOCK_HASH, FIXTURE_CONFIDENTIAL_TXID, HEX64_REGEX } from '../src/fixtures/liquidFixtures';

test('GET /tx/{txid} returns transaction matching the requested ID', async ({ request }) => {
  const [tx, txids] = await Promise.all([
    getTx(request, FIXTURE_CONFIDENTIAL_TXID),
    getBlockTxids(request, FIXTURE_BLOCK_HASH),
  ]);

  expect(tx.txid).toBe(FIXTURE_CONFIDENTIAL_TXID);
  expect(tx.txid).toMatch(HEX64_REGEX);

  // Confirm it belongs to the fixture block
  expect(txids).toContain(tx.txid);

  expect(Array.isArray(tx.vin)).toBe(true);
  expect(Array.isArray(tx.vout)).toBe(true);
  expect(tx.vout.length).toBeGreaterThan(0);

  expect(typeof tx.version).toBe('number');
  expect(typeof tx.locktime).toBe('number');
  expect(typeof tx.size).toBe('number');
  expect(tx.size).toBeGreaterThan(0);
});
```

Create `tests/liquid-outputs.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getTx } from '../src/api/transactions';
import { FIXTURE_CONFIDENTIAL_TXID } from '../src/fixtures/liquidFixtures';
import { VisibleVout, ConfidentialVout } from '../src/types/liquid';

test('confidential transaction has both visible and commitment-based outputs', async ({ request }) => {
  const tx = await getTx(request, FIXTURE_CONFIDENTIAL_TXID);

  const visibleOutputs = tx.vout.filter(
    (o): o is VisibleVout => typeof (o as VisibleVout).value === 'number'
  );
  const confidentialOutputs = tx.vout.filter(
    (o): o is ConfidentialVout => typeof (o as ConfidentialVout).valuecommitment === 'string'
  );

  // The fixture tx is confidential, so it must have at least one of each
  expect(visibleOutputs.length).toBeGreaterThan(0);
  expect(confidentialOutputs.length).toBeGreaterThan(0);

  // Validate visible output field types
  for (const o of visibleOutputs) {
    expect(typeof o.value).toBe('number');
    expect(typeof o.asset).toBe('string');
    expect(o.asset.length).toBeGreaterThan(0);
  }

  // Confidential outputs must have non-empty commitment strings — never zero
  for (const o of confidentialOutputs) {
    expect(o.valuecommitment).toBeTruthy();
    expect(o.assetcommitment).toBeTruthy();
    // A hidden output must NOT have a plain value field — that would be incorrect
    expect('value' in o).toBe(false);
  }
});
```

- [ ] **Step 2: Run to verify they fail (module not found)**

```bash
npx playwright test tx-lookup liquid-outputs --reporter=list
```

- [ ] **Step 3: Create `src/api/transactions.ts`**

```typescript
import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';
import { Transaction, TxStatus } from '../types/liquid';

export async function getTx(
  request: APIRequestContext,
  txid: string
): Promise<Transaction> {
  const response = await liquidGet(request, `/tx/${txid}`);
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /tx/${txid}`);
  return response.json() as Promise<Transaction>;
}

export async function getTxStatus(
  request: APIRequestContext,
  txid: string
): Promise<TxStatus> {
  const response = await liquidGet(request, `/tx/${txid}/status`);
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /tx/${txid}/status`);
  return response.json() as Promise<TxStatus>;
}
```

- [ ] **Step 4: Run and verify passing**

```bash
npx playwright test tx-lookup liquid-outputs --reporter=list
```

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/api/transactions.ts tests/tx-lookup.spec.ts tests/liquid-outputs.spec.ts
git commit -m "feat: add transaction API module and tx tests (4-5)"
```

---

## Task 5: Status + Tip Tests (Tests 6 and 9)

**Files:**
- Create: `src/api/tip.ts`
- Create: `tests/tx-confirmation-status.spec.ts`
- Create: `tests/changing-tip-height.spec.ts`

**Interfaces:**
- Produces: `getTipHeight(request: APIRequestContext): Promise<number>`

---

- [ ] **Step 1: Write failing tests**

Create `tests/tx-confirmation-status.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getTxStatus } from '../src/api/transactions';
import { FIXTURE_BLOCK_HASH, FIXTURE_BLOCK_HEIGHT, FIXTURE_CONFIDENTIAL_TXID } from '../src/fixtures/liquidFixtures';

test('GET /tx/{txid}/status shows the transaction is confirmed in the fixture block', async ({ request }) => {
  const status = await getTxStatus(request, FIXTURE_CONFIDENTIAL_TXID);

  expect(status.confirmed).toBe(true);
  expect(status.block_height).toBe(FIXTURE_BLOCK_HEIGHT);
  expect(status.block_hash).toBe(FIXTURE_BLOCK_HASH);
});
```

Create `tests/changing-tip-height.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { getTipHeight } from '../src/api/tip';

test('GET /blocks/tip/height returns a positive integer (not hardcoded)', async ({ request }) => {
  const height = await getTipHeight(request);

  // Don't assert an exact value — the tip height grows with every new Liquid block
  expect(Number.isInteger(height)).toBe(true);
  expect(height).toBeGreaterThan(0);
});
```

- [ ] **Step 2: Run to verify they fail (tip module missing)**

```bash
npx playwright test tx-confirmation-status changing-tip-height --reporter=list
```

- [ ] **Step 3: Create `src/api/tip.ts`**

```typescript
import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';

export async function getTipHeight(request: APIRequestContext): Promise<number> {
  const response = await liquidGet(request, '/blocks/tip/height');
  if (!response.ok()) throw new Error(`Unexpected status ${response.status()} for /blocks/tip/height`);
  const text = (await response.text()).trim();
  const height = parseInt(text, 10);
  if (isNaN(height)) throw new Error(`Expected a plain-text integer, got: "${text}"`);
  return height;
}
```

- [ ] **Step 4: Run and verify passing**

```bash
npx playwright test tx-confirmation-status changing-tip-height --reporter=list
```

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/api/tip.ts tests/tx-confirmation-status.spec.ts tests/changing-tip-height.spec.ts
git commit -m "feat: add status and tip tests (6, 9)"
```

---

## Task 6: Manual Investigation (must happen before Task 7)

**Files:**
- Create: `INVESTIGATION.md`

This is not automated — it's a manual curl/Postman pass. Do this before writing Tests 7 and 8. The assertions in those tests must be based on what the API actually returns, not guessed.

---

- [ ] **Step 1: Probe the three malformed-input cases**

Run these four commands and record the full output (status code + response body):

```bash
# Malformed hash
curl -si "https://blockstream.info/liquid/api/block/not-a-valid-hash"

# Malformed txid
curl -si "https://blockstream.info/liquid/api/tx/not-a-valid-txid"

# Malformed block height (non-numeric)
curl -si "https://blockstream.info/liquid/api/block-height/abc"
```

- [ ] **Step 2: Probe the missing-resource case**

First, compute SHA-256 of a fixed string to get a deterministic nonexistent txid:

```bash
echo -n "trovio-assessment-nonexistent-txid" | sha256sum
```

Then probe it:

```bash
curl -si "https://blockstream.info/liquid/api/tx/<computed-sha256-here>"
```

- [ ] **Step 3: Re-verify fixture constants from live API**

```bash
# Confirm block hash
curl -s "https://blockstream.info/liquid/api/block-height/3000009"

# Confirm tx_count and id
curl -s "https://blockstream.info/liquid/api/block/641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78" | python3 -m json.tool

# Confirm txids list (3 entries, fixture txid present)
curl -s "https://blockstream.info/liquid/api/block/641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78/txids"
```

- [ ] **Step 4: Write `INVESTIGATION.md`**

Include sections:
- `§ Fixture re-verification` — confirm hash, tx_count=3, txid present
- `§ Malformed-hash` — exact status code and body from curl
- `§ Malformed-txid` — exact status code and body
- `§ Malformed-height` — exact status code and body
- `§ Missing-resource` — how the nonexistent txid was constructed, exact status/body, and why this differs from a malformed ID
- `§ Observations` — any notes on API behaviour that influenced test assertions

- [ ] **Step 5: Update `NONEXISTENT_TXID` in `liquidFixtures.ts`**

Replace the placeholder value with the actual SHA-256 hash computed in Step 2.

- [ ] **Step 6: Commit**

```bash
git add INVESTIGATION.md src/fixtures/liquidFixtures.ts
git commit -m "docs: add manual investigation notes and finalize nonexistent txid"
```

---

## Task 7: Negative Tests — Malformed Inputs (Test 7)

**Files:**
- Create: `tests/negative-malformed-inputs.spec.ts`

**Interfaces:**
- Consumes: raw `request` fixture (no API module — these tests assert on raw HTTP status codes from `liquidGet`)
- Note: status codes must match what was recorded in `INVESTIGATION.md` — do not guess them.

---

- [ ] **Step 1: Write failing tests**

Create `tests/negative-malformed-inputs.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { liquidGet } from '../src/api/liquidClient';

// Status codes confirmed by manual investigation — see INVESTIGATION.md §Malformed-*
// All three return 400: Esplora validates input format before touching storage.

test('GET /block/not-a-valid-hash returns 400 Bad Request', async ({ request }) => {
  // A hash that is not 64 hex chars — rejected at input validation layer
  const response = await liquidGet(request, '/block/not-a-valid-hash');
  expect(response.status()).toBe(400);
});

test('GET /tx/not-a-valid-txid returns 400 Bad Request', async ({ request }) => {
  // A txid that is not 64 hex chars — same validation, different endpoint
  const response = await liquidGet(request, '/tx/not-a-valid-txid');
  expect(response.status()).toBe(400);
});

test('GET /block-height/abc returns 400 Bad Request', async ({ request }) => {
  // A height that is not a valid integer — rejected before chain lookup
  const response = await liquidGet(request, '/block-height/abc');
  expect(response.status()).toBe(400);
});
```

> If the investigation found different status codes (e.g. 404 instead of 400 for one endpoint), update the assertions here and note it in the test comment.

- [ ] **Step 2: Run and verify**

```bash
npx playwright test negative-malformed-inputs --reporter=list
```

Expected: 3 tests pass with the status codes from the investigation.

- [ ] **Step 3: Commit**

```bash
git add tests/negative-malformed-inputs.spec.ts
git commit -m "feat: add malformed-input negative tests (test 7)"
```

---

## Task 8: Negative Tests — Missing Resource (Test 8)

**Files:**
- Create: `tests/negative-missing-resource.spec.ts`

---

- [ ] **Step 1: Write failing test**

Create `tests/negative-missing-resource.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';
import { liquidGet } from '../src/api/liquidClient';
import { NONEXISTENT_TXID, HEX64_REGEX } from '../src/fixtures/liquidFixtures';

test('GET /tx/{valid-hex-nonexistent-txid} returns 404 Not Found', async ({ request }) => {
  // This ID is 64 valid hex chars — it passes format validation.
  // It returns 404 (not 400) because Esplora accepts it as a syntactically correct txid
  // and only discovers it doesn't exist after querying the index.
  //
  // Contrast with negative-malformed-inputs.spec.ts (400): those IDs fail before storage is consulted.
  // See INVESTIGATION.md §Missing-resource for ID construction rationale.

  expect(NONEXISTENT_TXID).toMatch(HEX64_REGEX); // sanity: confirm it is well-formed

  const response = await liquidGet(request, `/tx/${NONEXISTENT_TXID}`);
  expect(response.status()).toBe(404);
});
```

- [ ] **Step 2: Run and verify**

```bash
npx playwright test negative-missing-resource --reporter=list
```

Expected: 1 test passes.

- [ ] **Step 3: Run the full suite to confirm no regressions**

```bash
npx playwright test --reporter=list
```

Expected: all 9 tests pass.

- [ ] **Step 4: Commit**

```bash
git add tests/negative-missing-resource.spec.ts
git commit -m "feat: add missing-resource negative test (test 8)"
```

---

## Task 9: BDD Scaffold — Cucumber Config, World, and Feature Files

The BDD layer sits on top of the existing API modules. Step definitions use `axios` directly (not Playwright's request context), so the two stacks stay independent. Both suites share the same fixture constants from `liquidFixtures.ts`.

**Files:**
- Create: `cucumber.js`
- Create: `features/support/world.ts`
- Create: `features/support/hooks.ts`
- Create: all 9 `.feature` files under `features/`

**Interfaces:**
- Consumes: `FIXTURE_BLOCK_HASH`, `FIXTURE_BLOCK_HEIGHT`, `FIXTURE_CONFIDENTIAL_TXID`, `NONEXISTENT_TXID`, `HEX64_REGEX` from `liquidFixtures.ts`
- Produces: `LiquidWorld` class with `api` (axios instance), `response`, `responseText`, `responseData` fields available to all step definitions

---

- [ ] **Step 1: Create `cucumber.js`**

```javascript
module.exports = {
  default: {
    requireModule: ['ts-node/register'],
    require: ['features/support/*.ts', 'features/step_definitions/**/*.ts'],
    paths: ['features/**/*.feature'],
    format: [
      'progress-bar',
      'html:cucumber-report.html',
    ],
    timeout: 30_000,
  },
};
```

- [ ] **Step 2: Create `features/support/world.ts`**

```typescript
import { setWorldConstructor, World, IWorldOptions } from '@cucumber/cucumber';
import axios, { AxiosInstance, AxiosResponse } from 'axios';

export class LiquidWorld extends World {
  api: AxiosInstance;
  response: AxiosResponse | null = null;
  responseText: string | null = null;
  responseData: unknown = null;

  constructor(options: IWorldOptions) {
    super(options);
    this.api = axios.create({
      baseURL: 'https://blockstream.info/liquid/api',
      timeout: 30_000,
      validateStatus: () => true, // let steps assert status codes — never throw on 4xx/5xx
    });
  }
}

setWorldConstructor(LiquidWorld);
```

- [ ] **Step 3: Create `features/support/hooks.ts`**

```typescript
import { Before } from '@cucumber/cucumber';
import { LiquidWorld } from './world';

Before(function (this: LiquidWorld) {
  this.response = null;
  this.responseText = null;
  this.responseData = null;
});
```

- [ ] **Step 4: Create `features/block_lookup.feature`**

```gherkin
Feature: Block Lookup by Height
  As a Liquid network observer
  I want to look up a block by its height
  So that I can retrieve the matching block hash

  Scenario: Retrieve block hash for the fixture height
    Given the Liquid API is available
    When I request the block hash for height 3000009
    Then the response should succeed
    And the hash should equal "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    And the hash should be 64 hexadecimal characters
```

- [ ] **Step 5: Create `features/block_details.feature`**

```gherkin
Feature: Block Details
  As a Liquid network observer
  I want to retrieve detailed metadata for a block
  So that I can verify its identity and structure

  Scenario: Retrieve block details for the fixture block
    Given the Liquid API is available
    When I request block details for hash "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    Then the block id should match the requested hash
    And the block height should be 3000009
    And the block should contain 3 transactions
    And the block timestamp should be a positive integer
    And the block size should be a positive number
    And the block weight should be a positive number
```

- [ ] **Step 6: Create `features/block_transactions.feature`**

```gherkin
Feature: Block Transaction IDs
  As a Liquid network observer
  I want to list all transaction IDs in a block
  So that I can verify the count and format

  Scenario: List transaction IDs for the fixture block
    Given the Liquid API is available
    When I request the transaction IDs for block "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    Then the response should contain exactly 3 transaction IDs
    And each transaction ID should be 64 hexadecimal characters
    And all transaction IDs should be unique
    And the list should include "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
```

- [ ] **Step 7: Create `features/tx_lookup.feature`**

```gherkin
Feature: Transaction Lookup
  As a Liquid network observer
  I want to retrieve a transaction by its ID
  So that I can verify its structure and block membership

  Scenario: Retrieve the fixture confidential transaction
    Given the Liquid API is available
    When I request transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then the transaction txid should match the requested ID
    And the transaction should belong to the fixture block
    And the transaction inputs should be an array
    And the transaction outputs should be an array
    And the transaction size should be a positive number
```

- [ ] **Step 8: Create `features/liquid_outputs.feature`**

```gherkin
Feature: Liquid Confidential Outputs
  As a Liquid network observer
  I want to inspect transaction outputs
  So that I can distinguish visible amounts from confidential commitments

  Scenario: Verify mixed outputs in the fixture confidential transaction
    Given the Liquid API is available
    When I request transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then at least one output should have a visible value and asset ID
    And at least one output should have a value commitment and asset commitment
    And no commitment output should expose a plain value field
```

- [ ] **Step 9: Create `features/tx_confirmation.feature`**

```gherkin
Feature: Transaction Confirmation Status
  As a Liquid network observer
  I want to check the confirmation status of a transaction
  So that I can verify it is included in the expected block

  Scenario: Fixture transaction is confirmed in the fixture block
    Given the Liquid API is available
    When I request the status of transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then the transaction should be confirmed
    And the confirmation block height should be 3000009
    And the confirmation block hash should be "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
```

- [ ] **Step 10: Create `features/negative_malformed.feature`**

```gherkin
Feature: Malformed Input Handling
  As a Liquid API consumer
  I want the API to reject badly formatted inputs clearly
  So that I can build robust error handling in my clients

  # Status codes confirmed by manual investigation — see INVESTIGATION.md §Malformed-*
  # Esplora validates input format before touching the chain index, so these fail fast with 400.

  Scenario Outline: Malformed inputs are rejected with 400 Bad Request
    Given the Liquid API is available
    When I send a raw GET request to "<path>"
    Then the response status should be 400

    Examples:
      | path                      |
      | /block/not-a-valid-hash   |
      | /tx/not-a-valid-txid      |
      | /block-height/abc         |
```

- [ ] **Step 11: Create `features/negative_missing.feature`**

```gherkin
Feature: Missing Resource Handling
  As a Liquid API consumer
  I want the API to return a clear not-found response for absent resources
  So that I can distinguish missing data from bad requests

  Scenario: Valid transaction ID format with no matching chain record returns 404
    Given the Liquid API is available
    When I request a transaction with a valid but non-existent ID
    Then the response status should be 404
    # This ID is 64 valid hex chars — it passes format validation and reaches the index lookup.
    # Contrast with the 400 cases above: those fail before the chain is consulted.
    # See INVESTIGATION.md §Missing-resource for ID construction rationale.
```

- [ ] **Step 12: Create `features/tip_height.feature`**

```gherkin
Feature: Live Chain Tip Height
  As a Liquid network observer
  I want to query the current chain tip height
  So that I can confirm the API is live and returning real-time data

  Scenario: Tip height endpoint returns a positive integer
    Given the Liquid API is available
    When I request the current tip height
    Then the tip height should be a positive integer
    # The exact value is not checked — it increases with every new Liquid block
```

- [ ] **Step 13: Dry-run to verify Gherkin parses**

```bash
npx cucumber-js --dry-run
```

Expected: all 12 scenarios listed; "0 scenarios failed" (steps are "pending" until implemented).

- [ ] **Step 14: Commit**

```bash
git add cucumber.js features/
git commit -m "feat: add Cucumber BDD scaffold and Gherkin feature files"
```

---

## Task 10: BDD Step Definitions

**Files:**
- Create: `features/step_definitions/block.steps.ts`
- Create: `features/step_definitions/transaction.steps.ts`
- Create: `features/step_definitions/negative.steps.ts`
- Create: `features/step_definitions/tip.steps.ts`

**Interfaces:**
- Consumes: `LiquidWorld` from `world.ts`, fixture constants from `liquidFixtures.ts`
- Note: step text must match feature files exactly (Cucumber wires steps by regex/string match)

---

- [ ] **Step 1: Create `features/step_definitions/block.steps.ts`**

```typescript
import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_BLOCK_HEIGHT,
  FIXTURE_CONFIDENTIAL_TXID,
  HEX64_REGEX,
} from '../../src/fixtures/liquidFixtures';

Given('the Liquid API is available', function (this: LiquidWorld) {
  // No-op — if the API is unreachable, the first When step will fail with a clear network error.
});

When('I request the block hash for height {int}', async function (this: LiquidWorld, height: number) {
  this.response = await this.api.get(`/block-height/${height}`);
  this.responseText = String(this.response.data).trim();
});

When('I request block details for hash {string}', async function (this: LiquidWorld, hash: string) {
  this.response = await this.api.get(`/block/${hash}`);
  this.responseData = this.response.data;
});

When('I request the transaction IDs for block {string}', async function (this: LiquidWorld, hash: string) {
  this.response = await this.api.get(`/block/${hash}/txids`);
  this.responseData = this.response.data;
});

Then('the response should succeed', function (this: LiquidWorld) {
  assert.ok(this.response!.status < 300, `Expected success, got ${this.response!.status}`);
});

Then('the hash should equal {string}', function (this: LiquidWorld, expected: string) {
  assert.equal(this.responseText, expected);
});

Then('the hash should be 64 hexadecimal characters', function (this: LiquidWorld) {
  assert.match(this.responseText!, HEX64_REGEX);
});

Then('the block id should match the requested hash', function (this: LiquidWorld) {
  const block = this.responseData as Record<string, unknown>;
  assert.equal(block.id, FIXTURE_BLOCK_HASH);
});

Then('the block height should be {int}', function (this: LiquidWorld, height: number) {
  const block = this.responseData as Record<string, unknown>;
  assert.equal(block.height, height);
});

Then('the block should contain {int} transactions', function (this: LiquidWorld, count: number) {
  const block = this.responseData as Record<string, unknown>;
  assert.equal(block.tx_count, count);
});

Then('the block timestamp should be a positive integer', function (this: LiquidWorld) {
  const block = this.responseData as Record<string, unknown>;
  assert.ok(typeof block.timestamp === 'number' && block.timestamp > 0);
});

Then('the block size should be a positive number', function (this: LiquidWorld) {
  const block = this.responseData as Record<string, unknown>;
  assert.ok(typeof block.size === 'number' && block.size > 0);
});

Then('the block weight should be a positive number', function (this: LiquidWorld) {
  const block = this.responseData as Record<string, unknown>;
  assert.ok(typeof block.weight === 'number' && block.weight > 0);
});

Then('the response should contain exactly {int} transaction IDs', function (this: LiquidWorld, count: number) {
  const txids = this.responseData as string[];
  assert.equal(txids.length, count);
});

Then('each transaction ID should be 64 hexadecimal characters', function (this: LiquidWorld) {
  const txids = this.responseData as string[];
  for (const txid of txids) {
    assert.match(txid, HEX64_REGEX, `${txid} is not a valid 64-hex txid`);
  }
});

Then('all transaction IDs should be unique', function (this: LiquidWorld) {
  const txids = this.responseData as string[];
  assert.equal(new Set(txids).size, txids.length, 'Duplicate txids found');
});

Then('the list should include {string}', function (this: LiquidWorld, txid: string) {
  const txids = this.responseData as string[];
  assert.ok(txids.includes(txid), `${txid} not found in txids list`);
});
```

- [ ] **Step 2: Create `features/step_definitions/transaction.steps.ts`**

```typescript
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_CONFIDENTIAL_TXID,
  HEX64_REGEX,
  NONEXISTENT_TXID,
} from '../../src/fixtures/liquidFixtures';

When('I request transaction {string}', async function (this: LiquidWorld, txid: string) {
  this.response = await this.api.get(`/tx/${txid}`);
  this.responseData = this.response.data;
});

When('I request the status of transaction {string}', async function (this: LiquidWorld, txid: string) {
  this.response = await this.api.get(`/tx/${txid}/status`);
  this.responseData = this.response.data;
});

When('I request a transaction with a valid but non-existent ID', async function (this: LiquidWorld) {
  this.response = await this.api.get(`/tx/${NONEXISTENT_TXID}`);
  this.responseData = this.response.data;
});

Then('the transaction txid should match the requested ID', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  assert.equal(tx.txid, FIXTURE_CONFIDENTIAL_TXID);
  assert.match(tx.txid as string, HEX64_REGEX);
});

Then('the transaction should belong to the fixture block', async function (this: LiquidWorld) {
  const txidsResponse = await this.api.get(`/block/${FIXTURE_BLOCK_HASH}/txids`);
  const txids = txidsResponse.data as string[];
  const tx = this.responseData as Record<string, unknown>;
  assert.ok(txids.includes(tx.txid as string), `${tx.txid} not found in fixture block`);
});

Then('the transaction inputs should be an array', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  assert.ok(Array.isArray(tx.vin));
});

Then('the transaction outputs should be an array', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  assert.ok(Array.isArray(tx.vout));
});

Then('the transaction size should be a positive number', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  assert.ok(typeof tx.size === 'number' && tx.size > 0);
});

Then('at least one output should have a visible value and asset ID', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  const vout = tx.vout as Array<Record<string, unknown>>;
  const visible = vout.filter(o => typeof o.value === 'number');
  assert.ok(visible.length > 0, 'No visible-value outputs found');
  for (const o of visible) {
    assert.ok(typeof o.asset === 'string' && o.asset.length > 0);
  }
});

Then('at least one output should have a value commitment and asset commitment', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  const vout = tx.vout as Array<Record<string, unknown>>;
  const confidential = vout.filter(o => typeof o.valuecommitment === 'string');
  assert.ok(confidential.length > 0, 'No confidential outputs found');
  for (const o of confidential) {
    assert.ok(o.valuecommitment, 'valuecommitment must not be empty');
    assert.ok(o.assetcommitment, 'assetcommitment must not be empty');
  }
});

Then('no commitment output should expose a plain value field', function (this: LiquidWorld) {
  const tx = this.responseData as Record<string, unknown>;
  const vout = tx.vout as Array<Record<string, unknown>>;
  const confidential = vout.filter(o => typeof o.valuecommitment === 'string');
  for (const o of confidential) {
    assert.ok(!('value' in o), `Confidential output must not expose a plain value field`);
  }
});

Then('the transaction should be confirmed', function (this: LiquidWorld) {
  const status = this.responseData as Record<string, unknown>;
  assert.equal(status.confirmed, true);
});

Then('the confirmation block height should be {int}', function (this: LiquidWorld, height: number) {
  const status = this.responseData as Record<string, unknown>;
  assert.equal(status.block_height, height);
});

Then('the confirmation block hash should be {string}', function (this: LiquidWorld, hash: string) {
  const status = this.responseData as Record<string, unknown>;
  assert.equal(status.block_hash, hash);
});
```

- [ ] **Step 3: Create `features/step_definitions/negative.steps.ts`**

```typescript
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';

When('I send a raw GET request to {string}', async function (this: LiquidWorld, path: string) {
  this.response = await this.api.get(path);
});

Then('the response status should be {int}', function (this: LiquidWorld, expectedStatus: number) {
  assert.equal(
    this.response!.status,
    expectedStatus,
    `Expected HTTP ${expectedStatus}, got ${this.response!.status}`
  );
});
```

- [ ] **Step 4: Create `features/step_definitions/tip.steps.ts`**

```typescript
import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';

When('I request the current tip height', async function (this: LiquidWorld) {
  this.response = await this.api.get('/blocks/tip/height');
  this.responseText = String(this.response.data).trim();
});

Then('the tip height should be a positive integer', function (this: LiquidWorld) {
  const height = parseInt(this.responseText!, 10);
  assert.ok(!isNaN(height), `Expected an integer, got "${this.responseText}"`);
  assert.ok(height > 0, `Expected height > 0, got ${height}`);
});
```

- [ ] **Step 5: Run BDD suite and verify all scenarios pass**

```bash
npx cucumber-js
```

Expected: 12 scenarios, 0 failed. The HTML report is written to `cucumber-report.html`.

- [ ] **Step 6: Run both suites together**

```bash
npm run test:all
```

Expected: Playwright (9 tests) + Cucumber (12 scenarios) both green.

- [ ] **Step 7: Commit**

```bash
git add features/step_definitions/
git commit -m "feat: add Cucumber step definitions — BDD suite complete"
```

---

## Task 11: README and Final Submission Polish

**Files:**
- Create: `README.md`
- Optional: `.github/workflows/ci.yml`

---

- [ ] **Step 1: Write `README.md`**

Sections to include:

1. **What this is** — one paragraph; mention it's a take-home assessment, GET-only, no keys required, two test layers (Playwright + Cucumber BDD)
2. **Prerequisites** — Node.js 20+, `npm install`, nothing else
3. **Run the tests** — three commands: `npm test` (Playwright), `npm run test:bdd` (Cucumber), or `npm run test:all` (both)
4. **View reports** — `npm run test:report` for Playwright HTML; `open cucumber-report.html` for Cucumber HTML
5. **Why two test layers** — a short note: Playwright specs are the technical safety net (retries, parallel, HTML report); Cucumber features are the human-readable specification layer. Same API, different audiences.
6. **Design decisions** — API client layer, fixture-driven, investigation-first for negative tests, BDD as the living specification
7. **AI assistance disclosure** — Claude (Anthropic) used for planning, scaffolding, and documentation drafting; all test logic, assertions, and investigation conclusions reviewed and owned by author
8. **Known limitations** — fixture hash verified 2026-12-04; mainnet data is immutable once finalised, but re-verify if running years later

- [ ] **Step 2: Run the full suite one more time from a clean install**

```bash
rm -rf node_modules
npm install
npm test
```

Expected: all 9 tests pass.

- [ ] **Step 3: (Optional) Add GitHub Actions CI**

Create `.github/workflows/ci.yml`:

```yaml
name: Liquid API Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm test
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: playwright-report
          path: playwright-report/
```

- [ ] **Step 4: Final commit and tag**

```bash
git add README.md .github/
git commit -m "docs: add README with run instructions and AI disclosure"
git tag submission
```

- [ ] **Step 5: Push and collect submission details**

```bash
git remote add origin <your-github-repo-url>
git push origin main --tags
git rev-parse HEAD   # copy this SHA for the submission email
```

---

## Submission Checklist

- [ ] Public (or reviewer-accessible) GitHub repository URL communicated
- [ ] Final commit SHA communicated
- [ ] `README.md` with run instructions and AI-assistance disclosure
- [ ] `INVESTIGATION.md` with real curl output for malformed + missing-resource cases, and fixture re-verification notes
- [ ] 9 Playwright tests passing (`npm test`), all independent
- [ ] 12 Cucumber scenarios passing (`npm run test:bdd`), all independent
- [ ] All 9 Gherkin feature files present under `features/`
- [ ] TypeScript compiles with `npx tsc --noEmit` and no errors
- [ ] No wallet, API key, broadcast, or load-test code
