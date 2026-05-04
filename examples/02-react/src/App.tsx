// src/App.tsx
import React, { useState, useMemo } from 'react';
import { KolChart, type KolChartCandle } from './KolChart';

function generateDemoCandles(): KolChartCandle[] {
  const now = Math.floor(Date.now() / 1000);
  const candles: KolChartCandle[] = [];
  let price = 2.45;
  for (let i = 0; i < 100; i++) {
    const t = now - (100 - i) * 300;
    const open = price;
    const change = (Math.random() - 0.49) * 0.04;
    const close = Math.max(0.01, open + change);
    const high = Math.max(open, close) + Math.random() * 0.02;
    const low = Math.min(open, close) - Math.random() * 0.02;
    candles.push({ time: t, open, high, low, close });
    price = close;
  }
  return candles;
}

const TOKENS = [
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', label: 'BONK' },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', label: 'WIF' },
  { mint: 'pumpABCxyz123MoonTokenSampleMintAddress0001',  label: 'MOON' },
];

const ENV_KEY = (import.meta as any).env?.VITE_CABALSPY_KEY ?? '';

export default function App() {
  const [apiKey, setApiKey] = useState<string>(ENV_KEY);
  const [mint, setMint] = useState(TOKENS[1].mint);
  const [useMock, setUseMock] = useState(true);
  const candles = useMemo(() => generateDemoCandles(), []);

  return (
    <div style={{
      height: '100vh', display: 'flex', flexDirection: 'column',
      background: '#0d0e12', color: '#e8e8e8',
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
    }}>
      <header style={{
        height: 56, background: '#15171c', borderBottom: '1px solid #232631',
        padding: '0 20px', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0,
      }}>
        <strong style={{ fontSize: 14 }}>cabalspy + Lightweight Charts (React)</strong>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <input type="checkbox" checked={useMock} onChange={e => setUseMock(e.target.checked)} />
            Mock
          </label>
          {!useMock && (
            <input
              type="password" placeholder="API Key"
              value={apiKey} onChange={e => setApiKey(e.target.value)}
              style={{ ...inputStyle, width: 200 }}
            />
          )}
          <select value={mint} onChange={e => setMint(e.target.value)} style={inputStyle}>
            {TOKENS.map(t => <option key={t.mint} value={t.mint}>{t.label}</option>)}
          </select>
        </div>
      </header>
      <main style={{ flex: 1, minHeight: 0 }}>
        <KolChart
          apiKey={apiKey}
          useMock={useMock}
          mockUrl="ws://localhost:4000/mock-cabalspy"
          mint={mint}
          candles={candles}
        />
      </main>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: '#1a1c22', border: '1px solid #2a2d38',
  color: '#e8e8e8', padding: '6px 10px', borderRadius: 6, fontSize: 12,
};
