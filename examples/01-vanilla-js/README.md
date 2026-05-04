# 01 — Vanilla JS Example

Pure HTML + JavaScript. No build step, no transpilation. Open in a browser, it just works.

## Run it

From the **repository root** (one level up from this folder):

```bash
npm install
npm start
```

Open http://localhost:3000 — you'll be redirected to this example. The mock cabalspy server is already running on the same port.

In the demo:
1. **Mode**: `Mock Server`
2. **Token**: pick BONK, WIF, or MOON from the dropdown — that becomes the active chart's mint
3. Click **Connect**

KOL avatars start appearing on the chart **only for the selected token**. The bottom-left counter shows how many trades matched the active mint vs. were filtered out (those belonged to a different token).

## Switching tokens

Change the dropdown at any time. The chart's marker renderer instantly switches its mint filter, clears the previous markers, and starts rendering only the new token's trades. **No reconnect needed** — we subscribe to `*` once and let the client filter locally. This is the recommended pattern for trading terminals where users frequently switch between tokens.

## What this example demonstrates

The demo has three independent parts. Each part is small enough to copy into your own project.

### Part 1: Set up Lightweight Charts

Standard candlestick chart. Replace `generateDemoCandles()` with your real OHLCV feed (Birdeye, your backend, GeckoTerminal, etc.). cabalspy does NOT provide OHLCV — your terminal already has its own price-data source. cabalspy adds the KOL trade overlay on top.

### Part 2: KOL marker renderer with mint filter

`KolMarkerRenderer` (from `shared/kol-marker.js`) is a small class that:
- Takes a `mint` option — only trades whose `mint` matches will be rendered. **This is essential**: without it, BONK trades would appear on a WIF chart.
- Takes a `coordinator` callback — you write it; it tells the renderer how (time, price) maps to pixel coords on YOUR chart.
- Adds avatar bubbles above the candle high with a constant pixel offset (avatars don't move when you zoom)
- Green border for buys, red for sells
- Tooltip on hover: `Ansem bought $127.50` / `Ansem sold $43.20`
- Repositions everything when you pan/zoom (you must call `renderer.repositionAll()` from the chart's time-range-change subscription)

To switch tokens at runtime:
```js
renderer.setMint(newMintAddress);
renderer.clear();   // optional: also remove existing markers
```

### Part 3: cabalspy WebSocket client

`CabalspyClient` (from `shared/cabalspy-client.js`) handles:
- Connect to wss://kolstream.cabalspy.xyz with an API key
- Reconnect with exponential backoff
- Subscribe / unsubscribe to tokens
- Emits `position_update` events that you pipe into the renderer

The line that wires it together:
```js
client.on('position_update', (trade) => renderer.add(trade));
```

The `renderer.add()` returns `true` if rendered, `false` if filtered out.

## Subscription strategy

You have two valid choices when subscribing:

**A) Subscribe to `*` (all tokens), filter on the client.** Recommended when users frequently switch tokens. One WS connection serves any token; switching is instant.

**B) Subscribe to specific mint(s), no client filter needed.** Use when bandwidth matters or when you only ever care about one token at a time.

This example uses (A) and shows the client-side mint filter in action.

## Production checklist

- [ ] Replace `generateDemoCandles()` with your real OHLCV data source.
- [ ] Update `candlesByTime` from your real-time price feed too.
- [ ] **Don't put the API key in browser JS** — proxy through your backend.
- [ ] Pin `lightweight-charts` to v4.x in your `<script>` tag (v5 changed the API).

## Common gotchas

- **No avatars showing:** open the browser console. Likely production mode without API key, or the WS is being blocked.
- **All trades come in but none render:** check the active mint matches what the server is sending. The "filtered out" counter should reveal this.
- **Avatars float in the wrong place:** make sure `candlesByTime` is being populated from the same data you pass to `series.setData()`. The renderer needs to look up the candle high for the avatar's vertical anchor.
