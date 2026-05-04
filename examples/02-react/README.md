# 02 — React Example

Vite + React + TypeScript. Shows a `useCabalspy` hook and a `<KolChart>` component with mint-based filtering.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5173.

For mock mode, run the mock server in a separate terminal:
```bash
cd ../../mock-server
npm install
npm start
```

Then in the demo, leave **Mock** checked. Use the dropdown to switch tokens — the avatar markers update instantly to show only that mint's trades.

## Files

- **`src/useCabalspy.ts`** — React hook wrapping `CabalspyClient`. Reusable; copy into your own project.
- **`src/KolChart.tsx`** — Full chart component combining Lightweight Charts + the marker renderer + the cabalspy hook. Has a mandatory `mint` prop that controls which token's trades appear.
- `src/App.tsx` — Demo wrapper

## Integrating into your own React app

Copy these four files:
```
shared/cabalspy-client.js
shared/kol-marker.js
shared/types.d.ts
src/useCabalspy.ts
```

Adjust the import paths in `useCabalspy.ts`. Then use the hook:

```tsx
import { useCabalspy } from './hooks/useCabalspy';
import { KolMarkerRenderer } from './shared/kol-marker.js';

function MyTradingTerminal({ activeMint }: { activeMint: string }) {
  const { state, latestTrade, subscribe } = useCabalspy({
    apiKey: import.meta.env.VITE_CABALSPY_KEY,
  });

  // Subscribe to all tokens once we're connected
  useEffect(() => {
    if (state === 'connected') subscribe('*');
  }, [state, subscribe]);

  // Pipe trades into the renderer; mint filter handles the rest
  useEffect(() => {
    if (latestTrade) renderer.add(latestTrade);
  }, [latestTrade]);

  // When the user switches tokens
  useEffect(() => {
    renderer.setMint(activeMint);
    renderer.clear();
  }, [activeMint]);

  return <YourChart />;
}
```

Or just lift the whole `<KolChart>` component:

```tsx
<KolChart
  apiKey={key}
  mint="EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm"
  candles={yourLiveCandles}
/>
```

## Production checklist

- [ ] Set `VITE_CABALSPY_KEY` only for development. In production, **proxy through your backend**.
- [ ] Replace the demo `candles` prop with your real OHLCV data feed.
- [ ] If you display many tokens at once on different charts, share one `CabalspyClient` instance across all charts and set the `mint` prop independently on each `<KolChart>`.
