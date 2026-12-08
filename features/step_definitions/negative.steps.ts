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
