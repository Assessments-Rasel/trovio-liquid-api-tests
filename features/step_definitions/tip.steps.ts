import { When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';

When('I request the current tip height', async function (this: LiquidWorld) {
  this.response = await this.api.get('/blocks/tip/height');
  this.responseText = String(this.response!.data).trim();
});

Then('the tip height should be a positive integer', function (this: LiquidWorld) {
  const height = parseInt(this.responseText!, 10);
  assert.ok(!isNaN(height), `Expected an integer, got "${this.responseText}"`);
  assert.ok(height > 0, `Expected height > 0, got ${height}`);
});
