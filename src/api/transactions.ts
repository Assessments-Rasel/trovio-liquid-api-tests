import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';
import { Transaction, TxStatus } from '../types/liquid';

export async function getTx(
  request: APIRequestContext,
  txid: string
): Promise<Transaction> {
  const response = await liquidGet(request, `/tx/${txid}`);
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /tx/${txid}`);
  return response.json() as Promise<Transaction>;
}

export async function getTxStatus(
  request: APIRequestContext,
  txid: string
): Promise<TxStatus> {
  const response = await liquidGet(request, `/tx/${txid}/status`);
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /tx/${txid}/status`);
  return response.json() as Promise<TxStatus>;
}
