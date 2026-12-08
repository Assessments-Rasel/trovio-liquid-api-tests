import { setWorldConstructor, World, IWorldOptions } from '@cucumber/cucumber';
import axios, { AxiosInstance, AxiosResponse } from 'axios';

export class LiquidWorld extends World {
  api: AxiosInstance;
  response: AxiosResponse | null = null;
  responseText: string | null = null;
  responseData: unknown = null;

  constructor(options: IWorldOptions) {
    super(options);
    this.api = axios.create({
      baseURL: 'https://blockstream.info/liquid/api',
      timeout: 30_000,
      validateStatus: () => true, // let steps assert status codes — never throw on 4xx/5xx
    });
  }
}

setWorldConstructor(LiquidWorld);
