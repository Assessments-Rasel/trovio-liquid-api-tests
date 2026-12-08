export interface Block {
  id: string;
  height: number;
  tx_count: number;
  timestamp: number;
  size: number;
  weight: number;
  [key: string]: unknown;
}

export interface VisibleVout {
  value: number;
  asset: string;
  scriptpubkey?: string;
  scriptpubkey_type?: string;
}

export interface ConfidentialVout {
  valuecommitment: string;
  assetcommitment: string;
  scriptpubkey?: string;
  scriptpubkey_type?: string;
}

export type Vout = VisibleVout | ConfidentialVout;

export interface Vin {
  txid?: string;
  vout?: number;
  is_coinbase: boolean;
  [key: string]: unknown;
}

export interface Transaction {
  txid: string;
  version: number;
  locktime: number;
  size: number;
  vin: Vin[];
  vout: Vout[];
  [key: string]: unknown;
}

export interface TxStatus {
  confirmed: boolean;
  block_height?: number;
  block_hash?: string;
  block_time?: number;
}
