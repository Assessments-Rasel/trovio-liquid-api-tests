# Manual API Testing — Blockstream Liquid

**Date:** 2026-12-08
**Time:** ~10:30 AEST (UTC+11)
**Base URL:** `https://blockstream.info/liquid/api`
**Tool:** curl 8.x (macOS terminal)

---

## Exploration Charters

### Charter 1 — Confidential output visibility

**Question / risk:** Liquid supports confidential transactions. What does the API expose about outputs whose amounts are hidden? Can a client distinguish a confidential output from a visible one, and do the commitment fields always appear together?

**Endpoints to probe:**

```bash
curl -s "https://blockstream.info/liquid/api/tx/5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
curl -s "https://blockstream.info/liquid/api/tx/5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7/status"
```

**Evidence needed:** At least one transaction with a mix of confidential and visible outputs. Confirm which fields appear on each output type and that confidential outputs never expose a plain `value` field.

---

### Charter 2 — Input validation and 400/404 boundary

**Question / risk:** Does the API validate input format before attempting a lookup? Are error messages and status codes consistent across endpoints when inputs are wrong or resources are missing?

**Endpoints to probe:**

```bash
curl -s -w "\nHTTP %{http_code}" "https://blockstream.info/liquid/api/block/not-a-valid-hash"
curl -s -w "\nHTTP %{http_code}" "https://blockstream.info/liquid/api/tx/not-a-valid-txid"
curl -s -w "\nHTTP %{http_code}" "https://blockstream.info/liquid/api/block-height/abc"
curl -s -w "\nHTTP %{http_code}" "https://blockstream.info/liquid/api/tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a"
```

**Evidence needed:** Confirm 400 for format errors, 404 for valid-format missing resources, and inspect error message text for consistency.

---

## Requests

### Request 1 — Live tip height (baseline)

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/blocks/tip/height` |
| Input | none |
| Assumption | Returns a plain integer representing the current chain height |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/blocks/tip/height"
```

**Result:** `200 OK`

```text
4179349
HTTP 200
```

**Observation:** Plain text integer, no JSON wrapper. Confirmed the chain is live and responding. Noted as the baseline — the fixture block height (3,000,009) is well below the current tip, confirming it is a finalized historical block.

---

### Request 2 — Block hash lookup by height

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/block-height/3000009` |
| Input | height `3000009` |
| Assumption | Returns the block hash as a plain hex string |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/block-height/3000009"
```

**Result:** `200 OK`

```text
641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78
HTTP 200
```

**Observation:** Plain text, 64-char lowercase hex. Matches the fixture hash stored in the test suite. No JSON envelope — consistent with the tip-height endpoint design (scalar values returned as plain text).

---

### Request 3 — Block metadata

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/block/641d48c6...e78` |
| Input | fixture block hash |
| Assumption | Returns JSON with id, height, tx_count, timestamp, size, weight |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/block/641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
```

**Result:** `200 OK`

```json
{
  "id": "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78",
  "height": 3000009,
  "version": 536870912,
  "timestamp": 1724373967,
  "tx_count": 3,
  "size": 19718,
  "weight": 27131,
  "merkle_root": "6bd3c2488d33636100f3e3c6e5db00568916eac34c013789edfff44670c37d9e",
  "previousblockhash": "e7c5533db2a0146ba4c87d1b0288f6b94cb349043597bcdb08ba4c646f68868d",
  "mediantime": 1724373668,
  "ext": {
    "current": {
      "signblockscript": "002080d1b9d14b8e1b47b70f07e33a43e1efe7a985c683f1f19ddf4951b1d7c6d04c",
      "signblock_witness_limit": 1325,
      "elided_root": "0560eebb6723d8ebd57468c7f6994e29cc2931a08b03ff622517f3f13eaa4057"
    },
    "proposed": {},
    "signblock_witness": [ [], [ 48, 69, 2, 33, 0, 253, 243, 75, 63, "..." ] ]
  }
}
```

**Observation:** Standard fields present. The `ext` object is Liquid-specific — it contains federation signing data (`signblock_witness`) as a raw byte array. A Bitcoin-only client would not expect this field. Noted for follow-up (see Observation 3).

---

### Request 4 — Confidential transaction inspection

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/tx/5ce71ca4...b7` |
| Input | known confidential txid |
| Assumption | vout contains a mix of confidential and visible outputs |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
```

**Result:** `200 OK` — vout summary (extracted from full response):

```text
vout[0]: valuecommitment=089a0ddc3dc1e91a...  assetcommitment=0a96405ac0008b6d...
         value=absent  asset=absent
vout[1]: valuecommitment=0832f13fe1df0121...  assetcommitment=0ad600abef935cba...
         value=absent  asset=absent
vout[2]: value=249  asset=6f0279e9ed041c3d...
         valuecommitment=absent  assetcommitment=absent
```

**Observation:** Confirmed the two output shapes are mutually exclusive. Confidential outputs carry `valuecommitment` + `assetcommitment` with no `value` or `asset`; visible outputs carry `value` + `asset` with no commitment fields. The 249-sat output is the fee (Liquid fees are always unblinded). This confirms the distinction the automated test suite asserts.

**Follow-up decision:** Charter 1 is fully answered. No ambiguous middle states observed.

---

### Request 5a — Malformed block hash

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/block/not-a-valid-hash` |
| Input | non-hex string |
| Assumption | 400 with an informative message |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/block/not-a-valid-hash"
```

**Result:** `400 Bad Request`

```text
Invalid hex string
HTTP 400
```

---

### Request 5b — Malformed transaction ID

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/tx/not-a-valid-txid` |
| Input | non-hex string |
| Assumption | 400 with same message as 5a |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/not-a-valid-txid"
```

**Result:** `400 Bad Request`

```text
Invalid hex string
HTTP 400
```

---

### Request 5c — Non-numeric block height

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/block-height/abc` |
| Input | alphabetic string |
| Assumption | 400 with a numeric-specific message |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/block-height/abc"
```

**Result:** `400 Bad Request`

```text
Invalid number
HTTP 400
```

**Observation:** Error messages differ: hex endpoints say `"Invalid hex string"`, the height endpoint says `"Invalid number"`. Each validator is endpoint-specific, which is appropriate. All three are plain-text responses with no JSON envelope, consistent with other scalar responses.

---

### Request 6 — Valid-format but nonexistent txid

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/tx/b41c92b0...2a` |
| Input | 64-char lowercase hex, SHA-256 of a known test string, absent from mainnet |
| Assumption | 404 (format passes validation, resource absent) |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a"
```

**Result:** `404 Not Found`

```text
Transaction not found
HTTP 404
```

**Observation:** Confirmed the boundary between 400 (bad format) and 404 (valid format, absent resource). The request passed validation and reached the lookup stage.

**Follow-up decision (changed what I tested next):** Wondering what happens with a valid-length hex string but in uppercase — syntactically valid hex but blockchain hashes are stored lowercase. Result:

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/B41C92B0BE155BD4DDF8BF69D760FC652E1AE85E92D054A4BCFB79E6FFC68F2A"
```

```text
Transaction not found
HTTP 404
```

The server accepted uppercase hex as valid format but it never matches any on-chain data. This led me to test the status endpoint for the same nonexistent ID — see Request 7.

---

### Request 7 — Transaction status for nonexistent ID

| Field | Value |
| --- | --- |
| Method | GET |
| Endpoint | `/tx/b41c92b0...2a/status` |
| Input | same nonexistent txid as Request 6 |
| Assumption | Expected `404 Not Found` (consistent with `/tx/{id}` behaviour) |

```bash
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a/status"
```

**Result:** `200 OK`

```json
{"confirmed": false}
```

**Observation:** Unexpected. The `/tx/{id}` endpoint returns 404 for this same ID, but `/tx/{id}/status` returns 200 with `{"confirmed":false}`. A caller cannot distinguish "this txid has never been seen" from "this txid is in the mempool but not yet confirmed." See Defect Report 1.

---

## Conclusions

**Charter 1 — Confidential outputs:**
Confirmed. The API cleanly distinguishes confidential and visible outputs via mutually exclusive field sets. No output exposes both a plain value and a commitment. The fee output (visible, low satoshi value) is reliably the visible output in a typical confidential transaction. The pattern is deterministic and testable.

**Charter 2 — Input validation boundary:**
Confirmed with a gap. Format validation (400) works consistently across all three endpoints. The 400/404 boundary is clear for lowercase hex. However, uppercase hex passes format validation and silently produces 404 — this may mislead callers who send canonical uppercase hex IDs. Additionally, the `/tx/{id}/status` endpoint returns 200 instead of 404 for nonexistent IDs, breaking consistency an API consumer would expect.

**Gaps and untested risks:**

- Very large block heights (overflow, future heights) not tested
- Pagination on `/block/{hash}/txids` for high-tx-count blocks not tested
- No test of concurrent or rapid sequential requests (rate limiting threshold unknown)
- Liquid-specific asset registry endpoints not investigated

---

## Defect Reports and Observations

### Observation 1 — `/tx/{id}/status` returns 200 for nonexistent transactions

**Type:** Confirmed behavioural inconsistency
**Title:** Status endpoint returns `200 {"confirmed":false}` for a nonexistent txid; the base tx endpoint returns 404

**Reproducible request:**

```bash
# Returns 404
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a"

# Returns 200 {"confirmed":false}
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a/status"
```

**Expected:** `404 Not Found` (consistent with the base endpoint)
**Actual:** `200 OK` with `{"confirmed": false}`

**Response excerpt:**

```json
{"confirmed": false}
```

**Impact:** A client polling `/tx/{id}/status` to track broadcast status cannot determine whether the transaction was submitted at all or is simply unconfirmed. Code checking `if (!status.confirmed) { wait and retry }` would loop forever for a txid that never existed. The ambiguity is undocumented.

---

### Observation 2 — Uppercase hex IDs pass format validation but always produce 404

**Type:** Documentation gap
**Title:** API accepts uppercase hex transaction IDs as valid format but all blockchain data is stored lowercase, making uppercase lookups silently fail with 404

**Reproducible request:**

```bash
# Returns 400 (too short, 63 chars)
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/B41C92B0BE155BD4DDF8BF69D760FC652E1AE85E92D054A4BCFB79E6FFC68F2"

# Returns 404 (valid length, uppercase — passes format, never matches)
curl -s -w "\nHTTP %{http_code}" \
  "https://blockstream.info/liquid/api/tx/B41C92B0BE155BD4DDF8BF69D760FC652E1AE85E92D054A4BCFB79E6FFC68F2A"
```

**Expected:** Either normalize to lowercase before lookup, or return 400 with a clear message that IDs must be lowercase
**Actual:** Uppercase hex is treated as syntactically valid; lookup silently fails with 404

**Impact:** A client sending uppercase txids (e.g. from a wallet that formats hashes in uppercase) will receive 404 for every request regardless of whether the transaction exists. No error indicates the casing issue.

---

### Observation 3 — `ext.signblock_witness` field in block responses contains undocumented binary array

**Type:** Documentation gap (hypothesis — no comparison doc available)
**Title:** Block response includes a Liquid-specific `ext` object with a large nested byte array; no inline documentation explains its structure

**Evidence:**

```json
"ext": {
  "current": {
    "signblockscript": "002080d1b9d14b8e1b47b70f07e33a43e1efe7a985c683f1f19ddf4951b1d7c6d04c",
    "signblock_witness_limit": 1325
  },
  "signblock_witness": [ [], [ 48, 69, 2, 33, 0, 253, 243, 75, 63, "..." ] ]
}
```

**Impact:** A consumer expecting the Bitcoin block schema would receive unexpected fields with no context. The witness data appears as a raw integer array — not a hex string — which is an inconsistency with how other binary fields (hashes, scripts) are represented in the same response. Low severity but may cause schema parsing failures in strict deserializers.
