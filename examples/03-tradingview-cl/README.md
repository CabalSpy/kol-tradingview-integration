# 03 — TradingView Charting Library Example

⚠️ **The TradingView Charting Library is NOT included** — TradingView's license forbids redistribution. You must request access yourself.

## Why this example differs from the Lightweight Charts one

The Lightweight Charts demo uses an HTML overlay positioned with `priceToCoordinate()` and `timeToCoordinate()`. **The Charting Library does not expose those methods** in its public API.

Instead, this example uses the official Drawings API:

```js
widget.activeChart().createShape(
  { time, price },
  { shape: 'icon', icon: 0xf062, overrides: { color: '#1D9E75' } }
);
```

> Docs: <https://www.tradingview.com/charting-library-docs/latest/ui_elements/drawings/drawings-api/>

This is the official, supported way to draw markers at a specific (time, price) on a Charting Library chart.

### Tradeoff: no per-KOL avatar images on the chart itself

`createShape` with `shape: 'icon'` uses Font Awesome unicode glyphs — not arbitrary images. So we render colored buy/sell arrow icons at the trade location, and show the **KOL name and details in a tooltip** that appears when the user hovers near the marker (driven by `crossHairMoved`).

If you absolutely need avatar images on the chart, your options are:
1. **Use Lightweight Charts instead** (see `examples/01-vanilla-js`). It has a public `priceToCoordinate` API, so HTML overlays work cleanly.
2. **Custom Datafeed marks** — implement `getMarks()` in your Datafeed to attach metadata to bars. Avatars still go in the tooltip, not on the chart.

Most production memecoin terminals that show avatar bubbles directly on candles use Lightweight Charts.

## Mint filtering

This example follows the same pattern as the Lightweight Charts demos: subscribe to `'*'` once and filter on the client.

```js
function placeKolMarker(positionUpdate) {
  if (positionUpdate.mint !== activeMint) return;  // ← drop other tokens
  // … createShape logic …
}
```

The dropdown at the top lets you switch the active mint. When it changes, all existing shapes are removed and the new mint's trades start appearing.

## Step 1: Get the Charting Library

1. Go to <https://www.tradingview.com/charting-library/>
2. Submit the access form
3. Wait 1–3 days for approval
4. Once approved, you get GitHub access to the private repo
5. Download the latest release zip

## Step 2: Place the files

```
03-tradingview-cl/
├── index.html
├── README.md
└── charting_library/        ← unzipped library files go here
    ├── charting_library.standalone.js
    ├── charting_library.js
    ├── bundles/
    └── ...
```

## Step 3: Run a static server

From the **repository root**:
```bash
npm install
npm start
# → http://localhost:3000/examples/03-tradingview-cl/
```

The mock cabalspy WS is on the same port: `ws://localhost:3000/mock-cabalspy`.

## Step 4: Connect

Either:
- Leave **API key empty** to use the mock server
- Or paste your real cabalspy API key

Buy/sell arrows appear at the trade points — only for the selected token. Hover near them to see the KOL details tooltip.

## Production checklist

- [ ] TradingView Charting Library files placed in `./charting_library/`
- [ ] Datafeed implemented against your real OHLCV data source
- [ ] `library_path` in widget config matches your file location
- [ ] cabalspy API key proxied through your backend
- [ ] Decide between this approach (icons + tooltip) vs. Lightweight Charts (avatar bubbles)
