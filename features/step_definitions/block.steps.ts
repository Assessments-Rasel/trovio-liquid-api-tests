import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { LiquidWorld } from '../support/world';
import {
  FIXTURE_BLOCK_HASH,
  FIXTURE_BLOCK_HEIGHT,
  HEX64_REGEX,
} from '../../src/fixtures/liquidFixtures';

Given('the Liquid API is available', function (this: LiquidWorld) {
  // No-op — if unreachable, the first When step fails with a clear network error
});

When('I request the block hash for height {int}', async function (this: LiquidWorld, height: number) {
  this.response = await this.api.get(`/block-height/${height}`);
  this.responseText = String(this.response!.data).trim();
});

When('I request block details for hash {string}', async function (this: LiquidWorld, hash: string) {
  this.response = await this.api.get(`/block/${hash}`);
  this.responseData = this.response!.data;
});

When('I request the transaction IDs for block {string}', async function (this: LiquidWorld, hash: string) {
  this.response = await this.api.get(`/block/${hash}/txids`);
  this.responseData = this.response!.data;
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
