import { APIRequestContext } from '@playwright/test';
import { liquidGet } from './liquidClient';

export async function getTipHeight(request: APIRequestContext): Promise<number> {
  const response = await liquidGet(request, '/blocks/tip/height');
  if (!response.ok())
    throw new Error(`Unexpected ${response.status()} for /blocks/tip/height`);
  const text = (await response.text()).trim();
  const height = parseInt(text, 10);
  if (isNaN(height))
    throw new Error(`Expected a plain-text integer, got: "${text}"`);
  return height;
}
