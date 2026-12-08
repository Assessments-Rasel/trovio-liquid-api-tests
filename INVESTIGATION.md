# Manual Investigation Notes

Probed 2026-12-08 against `https://blockstream.info/liquid/api`.

---

## § Fixture re-verification

All constants re-verified live before the negative tests were written.

| Item | Expected | Confirmed |
|---|---|---|
| Block height lookup | Returns hash as plain text | ✓ `641d48c6...e78` |
| Block `id` matches hash | Yes | ✓ |
| Block `tx_count` | 3 | ✓ |
| Confidential txid in block | `5ce71ca4...b7` in txids list | ✓ |

---

## § Malformed-hash

```
GET /block/not-a-valid-hash
→ 400 Bad Request
Body: "Invalid hex string"
```

**Why 400:** Esplora validates that the path parameter is a 64-character hex string before touching the chain. The input "not-a-valid-hash" fails that check immediately — no DB lookup is made.

---

## § Malformed-txid

```
GET /tx/not-a-valid-txid
→ 400 Bad Request
Body: "Invalid hex string"
```

**Why 400:** Same validation path as the malformed hash — input is rejected at the format-check layer. The error body is identical.

---

## § Malformed-height

```
GET /block-height/abc
→ 400 Bad Request
Body: "Invalid number"
```

**Why 400:** Height is expected to be a non-negative integer. "abc" fails numeric parsing before any block lookup. The error body differs from the hex cases ("Invalid number" vs "Invalid hex string") because the validator is a different code path.

---

## § Missing-resource

```
GET /tx/b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a
→ 404 Not Found
Body: "Transaction not found"
```

**How the ID was chosen:** SHA-256 of the ASCII string `trovio-assessment-nonexistent-txid`:
```
echo -n "trovio-assessment-nonexistent-txid" | shasum -a 256
# → b41c92b0be155bd4ddf8bf69d760fc652e1ae85e92d054a4bcfb79e6ffc68f2a
```
This is deterministic, reproducible, and provably not a real transaction. It is 64 valid lowercase hex characters, so it passes Esplora's format check.

**Why 404 instead of 400:** The ID is syntactically valid — it passes the hex-format check. The API consults the index and finds nothing, then returns 404. This is the key distinction from the malformed-input cases: 400 means "bad request", 404 means "valid request, resource absent".

---

## § Observations

- All three malformed cases return `Content-Type: text/plain` with a short error string — not JSON.
- The 404 body is also plain text: `"Transaction not found"` — not JSON.
- Retrying on 4xx would be wrong (and the client does not); these are deterministic errors from the API's own validation, not transient failures.
- The malformed-height error body is `"Invalid number"` while the hex cases say `"Invalid hex string"` — they share a 400 status but have different messages. Tests assert on the status code only (not the body), since the body is implementation detail.
