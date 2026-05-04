// shared/types.d.ts
// =================================================================
// TypeScript definitions for the cabalspy KOL stream.
// =================================================================

export type CabalspyAction = 'buy' | 'sell';

export interface CabalspyWalletData {
  name: string | null;
  wallet_address: string;
  telegram: string | null;
  twitter: string | null;
  image_url: string | null;
}

export interface CabalspyPositionUpdate {
  type: 'position_update';
  signature: string;
  slot: number;
  timestamp: number;
  blockchain: 'solana';
  action: CabalspyAction;
  transaction_type: CabalspyAction;
  wallet: string;
  wallet_name: string | null;
  wallet_image: string | null;
  telegram: string | null;
  twitter: string | null;
  wallet_data: CabalspyWalletData;
  sol_value: number;
  sol_value_raw: number;
  sol_value_usd: number;
  sol_price_usd: number;
  sol_value_peak: number;
  sol_value_current: number;
  fee: number;
  fee_sol: number;
  fee_payer: string;
  mint: string;
  symbol: string;
  token_name: string | null;
  token_logo: string | null;
  token_decimals: number;
  token_supply: number;
  token_amount: number;
  held: number;
  peak: number;
  bag_pct: number;
  supply_pct: number;
  prev_supply_pct: number;
  prev_bag_pct: number;
  delta_supply_pct: number;
  delta_bag_pct: number;
  delta_held: number;
  used_fallback: boolean;
}

export interface CabalspySystemMessage {
  type: 'connected' | 'subscribed' | 'unsubscribed' | 'subscriptions' | 'error';
  message?: string;
  token?: string;
  subscriptions?: string[];
  count?: number;
  docs?: string;
}

export type CabalspyMessage = CabalspyPositionUpdate | CabalspySystemMessage;
export type CabalspyConnectionState = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface CabalspyClientOptions {
  apiKey?: string;
  url?: string;
  useMock?: boolean;
  mockUrl?: string;
  reconnect?: { initialDelayMs?: number; maxDelayMs?: number; factor?: number };
  WebSocketImpl?: typeof WebSocket;
}

export class CabalspyClient {
  constructor(opts?: CabalspyClientOptions);
  connect(): void;
  disconnect(): void;
  subscribe(token: string): void;
  unsubscribe(token: string): void;
  listSubscriptions(): void;
  on(event: 'position_update', cb: (msg: CabalspyPositionUpdate) => void): () => void;
  on(event: 'connected' | 'subscribed' | 'unsubscribed' | 'subscriptions' | 'error',
     cb: (msg: CabalspySystemMessage) => void): () => void;
  on(event: 'state', cb: (state: CabalspyConnectionState) => void): () => void;
  on(event: 'message', cb: (msg: CabalspyMessage) => void): () => void;
  off(event: string, cb: (...args: any[]) => void): void;
  readonly connectionState: CabalspyConnectionState;
  readonly activeSubscriptions: Set<string>;
}

export default CabalspyClient;
