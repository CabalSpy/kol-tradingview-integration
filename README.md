# KOL Trades on TradingView Charts: Buy and Sell Markers for Solana Tokens

> **This example uses an older CabalSpy stream.** For new projects connect to `wss://stream.cabalspy.xyz` and subscribe with `{"op":"subscribe","stream":"tx","blockchain":"solana","type":"kol","token":"*"}`. See the [Transactions Stream](https://docs.cabalspy.xyz/transactions-1).

Developer reference pack for integrating the cabalspy KOL position-update stream into a trading-terminal chart.

This is for **developers building trading terminals** who want to overlay KOL trades as markers on their token charts. Contents:

1. Framework-agnostic WebSocket client (`shared/cabalspy-client.js`)
2. Drop-in marker renderer for Lightweight Charts with **built-in mint filtering** (`shared/kol-marker.js`)
3. Working examples for **Vanilla JS**, **React/TypeScript**, and the **TradingView Charting Library**
4. A mock server that simulates the cabalspy protocol exactly
5. Protocol reference in [`DOCS.md`](./DOCS.md)

## What you get

- Avatar bubble (Lightweight Charts) or buy/sell icon (Charting Library) at every KOL trade location
- For Lightweight Charts: avatar sits **above the candle** with a constant pixel offset (stays in place during zoom)
- Green for buys, red for sells
- **Per-mint filtering**: trades for other tokens never appear on the active chart
- Tooltip on hover: `Ansem bought $127.50` / `Ansem sold $43.20`
- Auto-reconnect with exponential backoff

## Quick start

```bash
npm install
npm start
```

Opens http://localhost:3000 — auto-redirects to the Vanilla JS demo. The mock cabalspy WebSocket runs on the same port.

For other examples:
- React: `cd examples/02-react && npm install && npm run dev`
- TradingView Charting Library: see `examples/03-tradingview-cl/README.md` (you must request the library from TradingView yourself)

## Repo layout

```
.
├── README.md                    ← you are here
├── DOCS.md                      ← protocol reference
├── package.json                 ← runs the all-in-one playground
├── shared/                      ← reusable, framework-agnostic code
│   ├── cabalspy-client.js       ← WebSocket client (reconnect, subscriptions, events)
│   ├── kol-marker.js            ← Avatar overlay renderer with mint filter
│   └── types.d.ts               ← TypeScript definitions
├── mock-server/                 ← stand-alone mock if you want to run it separately
├── playground/                  ← all-in-one server (`npm start`)
└── examples/
    ├── 01-vanilla-js/           ← pure HTML+JS, no build step
    ├── 02-react/                ← Vite + React + TypeScript
    └── 03-tradingview-cl/       ← TradingView Charting Library integration
```

## The mint-filter problem (read this!)

cabalspy's `position_update` stream sends trades for **every token** you've subscribed to. If your customer subscribes to `'*'` (all tokens), they will receive thousands of trades per minute — for BONK, WIF, MOON, every meme out there.

**A chart in your trading terminal shows ONE token at a time.** So you must filter the incoming stream to render only the trades whose `mint` matches the chart's active token.

This pack solves that for you in two ways:

**Option A: Use `KolMarkerRenderer`'s built-in filter (recommended)**

```js
const renderer = new KolMarkerRenderer({
  overlayContainer: document.getElementById('overlay'),
  mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', // ← active token
  coordinator: (time, price) => { /* ... */ },
});

// When the user switches tokens:
renderer.setMint(newMint);
renderer.clear();   // optional: also wipe existing markers
```

The renderer's `add()` method silently drops trades whose mint doesn't match.

**Option B: Filter manually before calling your renderer**

```js
client.on('position_update', (trade) => {
  if (trade.mint !== currentChartMint) return;   // skip foreign tokens
  myCustomMarkerRenderer.add(trade);
});
```

Use this if you have your own marker rendering code.

## How customer devs should integrate this

Two pieces — independent, you can use one without the other.

### 1. The WebSocket client (always required)

```js
import { CabalspyClient } from './shared/cabalspy-client.js';

const client = new CabalspyClient({
  apiKey: 'YOUR_KEY',  // or { useMock: true } for local development
});

client.on('position_update', (trade) => {
  console.log(`${trade.wallet_name} ${trade.action} ${trade.sol_value_usd} USD of ${trade.symbol}`);
});

client.connect();
client.subscribe('*');  // or a specific mint address
```

### 2. The marker renderer (optional — for avatars on a Lightweight Chart)

```js
import { KolMarkerRenderer } from './shared/kol-marker.js';

const renderer = new KolMarkerRenderer({
  overlayContainer: document.getElementById('overlay-container'),
  mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
  coordinator: (time, price) => {
    const x = chart.timeScale().timeToCoordinate(time);
    const y = series.priceToCoordinate(price);
    return (x === null || y === null) ? null : { x, y };
  },
  avatarOffsetPx: 36,
});

chart.timeScale().subscribeVisibleTimeRangeChange(() => renderer.repositionAll());

client.on('position_update', (trade) => renderer.add(trade));
```

The `coordinator` function is the only thing that varies between chart libraries — see the examples for the exact shape.

## Choosing between Lightweight Charts and the Charting Library

|                         | Lightweight Charts | Charting Library |
|-------------------------|--------------------|------------------|
| License                 | Apache 2.0, free   | Free, but requires application |
| Files                   | Public on npm      | Private GitHub repo, must be downloaded |
| Indicators              | Limited            | 100+ built-in |
| Drawing tools           | Basic              | Full TradingView toolset |
| Avatar bubbles on chart | ✅ Yes (HTML overlay) | ❌ Not officially possible — use icon shapes + hover tooltip |
| Production-ready        | ✅ for memecoin terminals | ✅ for full-featured terminals |

**Most memecoin trading terminals use Lightweight Charts** because of the per-trade avatar overlay. If your customer is building a more comprehensive trading platform with indicators, the Charting Library is a better fit.

## API key handling

⚠️ **Never expose the API key in browser-side code in production.**

```
Browser ←→ Your Backend (holds the key) ←→ wss://kolstream.cabalspy.xyz
```

Your backend opens the WebSocket to cabalspy with the real key, and re-broadcasts events to the browser over your own WebSocket.

`CabalspyClient` works the same way against your proxy — just point `url` at your backend and don't pass `apiKey`:

```js
const client = new CabalspyClient({
  url: 'wss://api.your-product.com/cabalspy-proxy',
});
```

The examples accept the key directly in the browser **only for local development convenience**.

## Running the mock alongside your own frontend

If you're developing a separate frontend (e.g. your existing React terminal):

```bash
cd mock-server
npm install
npm start
# now ws://localhost:4000/mock-cabalspy is available
```

```js
const client = new CabalspyClient({
  useMock: true,
  mockUrl: 'ws://localhost:4000/mock-cabalspy',
});
```

The mock implements the full protocol with all 36 documented fields, and **alternates between three different tokens (BONK, WIF, MOON)** — so you can verify your mint filter is working correctly.

## TradingView attribution

Both Lightweight Charts and the Charting Library require attribution to TradingView (per their licenses). The default chart options enable the attribution logo. Don't disable it.

## Links

- [`DOCS.md`](./DOCS.md) — full protocol reference
- [`shared/types.d.ts`](./shared/types.d.ts) — TypeScript types for every message
- [`examples/01-vanilla-js/README.md`](./examples/01-vanilla-js/README.md) — vanilla integration walk-through
- [`examples/02-react/README.md`](./examples/02-react/README.md) — React hook + component
- [`examples/03-tradingview-cl/README.md`](./examples/03-tradingview-cl/README.md) — Charting Library specifics
- [Lightweight Charts docs](https://tradingview.github.io/lightweight-charts/)
- [TradingView Charting Library docs](https://www.tradingview.com/charting-library-docs/) (access required)

## More from CabalSpy

Built on [CabalSpy](https://www.cabalspy.xyz/), the labeled wallet API: 3,400+ KOL and 3,200+ smart money wallets, whales, 546,000+ token deployers, 37,000+ sniper wallets and insider data. [Docs](https://docs.cabalspy.xyz) · [SDKs](https://www.cabalspy.xyz/sdks/) · [KOL API](https://www.cabalspy.xyz/kol-api/) · [Deployer API](https://www.cabalspy.xyz/deployer-api/) · [Sniper API](https://www.cabalspy.xyz/sniper-api/) · [MCP server](https://www.cabalspy.xyz/mcp/) · [Free API key](https://apidashboard.cabalspy.xyz/register)
