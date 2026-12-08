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
    (o): o is ConfidentialVout =>
      typeof (o as ConfidentialVout).valuecommitment === 'string'
  );

  expect(visibleOutputs.length).toBeGreaterThan(0);
  expect(confidentialOutputs.length).toBeGreaterThan(0);

  for (const o of visibleOutputs) {
    expect(typeof o.value).toBe('number');
    expect(typeof o.asset).toBe('string');
    expect(o.asset.length).toBeGreaterThan(0);
  }

  for (const o of confidentialOutputs) {
    // Never treat hidden amounts as zero
    expect(o.valuecommitment).toBeTruthy();
    expect(o.assetcommitment).toBeTruthy();
    // A commitment output must NOT expose a plain value
    expect('value' in o).toBe(false);
  }
});
