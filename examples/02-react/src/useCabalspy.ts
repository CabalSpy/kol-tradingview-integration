// src/useCabalspy.ts
// React hook wrapping CabalspyClient.

import { useEffect, useRef, useState, useCallback } from 'react';
import { CabalspyClient } from '../../../shared/cabalspy-client.js';
import type {
  CabalspyClientOptions,
  CabalspyConnectionState,
  CabalspyPositionUpdate,
} from '../../../shared/types';

export interface UseCabalspyOptions extends CabalspyClientOptions {
  /** Auto-connect on mount (default: true) */
  autoConnect?: boolean;
  /** How many recent trades to keep in `trades` (default: 200) */
  bufferSize?: number;
}

export function useCabalspy(opts: UseCabalspyOptions) {
  const { autoConnect = true, bufferSize = 200, ...clientOpts } = opts;

  const clientRef = useRef<CabalspyClient | null>(null);
  const optsRef = useRef(clientOpts);
  optsRef.current = clientOpts;

  const [state, setState] = useState<CabalspyConnectionState>('disconnected');
  const [trades, setTrades] = useState<CabalspyPositionUpdate[]>([]);
  const [latestTrade, setLatestTrade] = useState<CabalspyPositionUpdate | null>(null);

  useEffect(() => {
    const client = new CabalspyClient(optsRef.current);
    clientRef.current = client;

    const offState = client.on('state', (s: CabalspyConnectionState) => setState(s));
    const offTrade = client.on('position_update', (trade: CabalspyPositionUpdate) => {
      setLatestTrade(trade);
      setTrades(prev => {
        const next = prev.length >= bufferSize ? prev.slice(-(bufferSize - 1)) : prev;
        return [...next, trade];
      });
    });

    if (autoConnect) client.connect();

    return () => {
      offState();
      offTrade();
      client.disconnect();
      clientRef.current = null;
    };
    // Lifecycle is intentionally tied to mount/unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subscribe = useCallback((token: string) => clientRef.current?.subscribe(token), []);
  const unsubscribe = useCallback((token: string) => clientRef.current?.unsubscribe(token), []);
  const connect = useCallback(() => clientRef.current?.connect(), []);
  const disconnect = useCallback(() => clientRef.current?.disconnect(), []);
  const clearTrades = useCallback(() => { setTrades([]); setLatestTrade(null); }, []);

  return {
    state, trades, latestTrade,
    subscribe, unsubscribe, connect, disconnect, clearTrades,
  };
}
