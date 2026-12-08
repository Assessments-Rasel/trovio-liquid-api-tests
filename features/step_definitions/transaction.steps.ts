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
  this.responseData = this.response!.data;
});

When('I request the status of transaction {string}', async function (this: LiquidWorld, txid: string) {
  this.response = await this.api.get(`/tx/${txid}/status`);
  this.responseData = this.response!.data;
});

When('I request a transaction with a valid but non-existent ID', async function (this: LiquidWorld) {
  this.response = await this.api.get(`/tx/${NONEXISTENT_TXID}`);
  this.responseData = this.response!.data;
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
    assert.ok(typeof o.asset === 'string' && o.asset.length > 0, 'visible output missing asset');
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
    assert.ok(!('value' in o), 'Confidential output must not expose a plain value field');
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
