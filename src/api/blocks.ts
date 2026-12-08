import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';
import { Block } from '../types/liquid';

export async function getBlockHeight(
  request: APIRequestContext,
  height: number
): Promise<string> {
  const response = await liquidGet(request, `/block-height/${height}`);
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /block-height/${height}`);
  return (await response.text()).trim();
}

export async function getBlock(
  request: APIRequestContext,
  hash: string
): Promise<Block> {
  const response = await liquidGet(request, `/block/${hash}`);
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /block/${hash}`);
  return response.json() as Promise<Block>;
}

export async function getBlockTxids(
  request: APIRequestContext,
  hash: string
): Promise<string[]> {
  const response = await liquidGet(request, `/block/${hash}/txids`);
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /block/${hash}/txids`);
  return response.json() as Promise<string[]>;
}
