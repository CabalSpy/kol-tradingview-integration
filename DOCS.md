# cabalspy KOL Stream — Protocol Reference

> **This example uses an older CabalSpy stream.** For new projects connect to `wss://stream.cabalspy.xyz` and subscribe with `{"op":"subscribe","stream":"tx","blockchain":"solana","type":"kol","token":"*"}`. See the [Transactions Stream](https://docs.cabalspy.xyz/transactions-1).

> The official source of truth is cabalspy's own documentation. This file is a developer-friendly summary distilled from it.

## Endpoint

```
wss://kolstream.cabalspy.xyz?apiKey=YOUR_API_KEY
```

Alternative: `wss://kolstream.cabalspy.xyz` with an `Authorization: Bearer YOUR_API_KEY` header.

Without a valid API key the connection is rejected immediately.

## Connection lifecycle

```
1. Client opens WebSocket
2. Server sends   { type: "connected", message: "..." }
3. Client sends   { type: "subscribe", token: "<MINT>" | "*" }
4. Server sends   { type: "subscribed", token, subscriptions, message }
5. Server streams { type: "position_update", ... }   ← repeated
6. Client may    { type: "unsubscribe" } / { type: "subscriptions" }
7. Connection closes (client or network)
```

You **must subscribe** before receiving any events.

## Client → Server messages

```json
{ "type": "subscribe",   "token": "DezXAZ8z..." }
{ "type": "subscribe",   "token": "*" }
{ "type": "unsubscribe", "token": "DezXAZ8z..." }
{ "type": "subscriptions" }
```

## Server → Client system messages

| `type`           | When                       | Fields                                  |
|------------------|----------------------------|-----------------------------------------|
| `connected`      | On successful connect      | `message`, `docs`                       |
| `subscribed`     | After subscribe            | `token`, `subscriptions`, `message`     |
| `unsubscribed`   | After unsubscribe          | `token`, `subscriptions`, `message`     |
| `subscriptions`  | After requesting list      | `subscriptions`, `count`                |
| `error`          | On invalid message or auth | `message`                               |

## Server → Client `position_update`

```json
{
  "type": "position_update",
  "signature": "5fX9kJ...",
  "slot": 289145678,
  "timestamp": 1740404242,
  "blockchain": "solana",
  "action": "buy",
  "transaction_type": "buy",
  "wallet": "9WzDXmQ...8kQA",
  "wallet_name": "Whale #42",
  "wallet_image": "https://cabalspy.xyz/...",
  "telegram": null,
  "twitter": "https://x.com/Whale42",
  "wallet_data": { "name": "Whale #42", "wallet_address": "...", ... },
  "sol_value": 0.85,
  "sol_value_raw": 850000000,
  "sol_value_usd": 127.50,
  "sol_price_usd": 150.00,
  "sol_value_peak": 2.80,
  "sol_value_current": 2.15,
  "fee": 5000,
  "fee_sol": 0.000005,
  "fee_payer": "9WzDXmQ...8kQA",
  "mint": "pumpABC...",
  "symbol": "MOON",
  "token_name": "Moon Token",
  "token_logo": "https://...",
  "token_decimals": 6,
  "token_supply": 1000000000,
  "token_amount": 12450000,
  "held": 12450000,
  "peak": 15000000,
  "supply_pct": 1.2450,
  "bag_pct": 83.00,
  "prev_supply_pct": 0.0000,
  "prev_bag_pct": 100.00,
  "delta_supply_pct": 1.2450,
  "delta_bag_pct": -17.00,
  "delta_held": 12450000,
  "used_fallback": false
}
```

### Field reference

| Field | Type | Notes |
|---|---|---|
| `type` | string | Always `"position_update"` |
| `signature` | string | Solana transaction signature |
| `slot` | number | Solana slot number |
| `timestamp` | number | Unix seconds |
| `blockchain` | string | Always `"solana"` |
| `action` | `"buy"` \| `"sell"` | |
| `transaction_type` | string | Same as `action` (compat) |
| `wallet` | string | Trading wallet pubkey |
| `wallet_name` | string \| null | Human-readable name (e.g. "Ansem") |
| `wallet_image` | string \| null | Avatar URL |
| `telegram` | string \| null | |
| `twitter` | string \| null | |
| `wallet_data` | object | Bundles all wallet fields |
| `sol_value` | number | SOL traded in this tx |
| `sol_value_raw` | number | Lamports |
| `sol_value_usd` | number | USD value of this tx ← **used in tooltip** |
| `sol_price_usd` | number | SOL price at broadcast |
| `sol_value_peak` | number | Total SOL ever spent buying this token |
| `sol_value_current` | number | Remaining unrealized SOL |
| `fee` / `fee_sol` / `fee_payer` | | Tx fee details |
| `mint` | string | Token mint address ← **used as filter key** |
| `symbol` | string | Ticker (e.g. "BONK") |
| `token_name` | string \| null | |
| `token_logo` | string \| null | |
| `token_decimals` | number | |
| `token_supply` | number | Total on-chain supply (raw, includes decimals) |
| `token_amount` | number | Amount traded in this tx (raw, includes decimals) |
| `held` | number | Wallet's current balance for this mint (raw) |
| `peak` | number | All-time high balance this wallet held (raw) |
| `bag_pct` | number | `held / peak * 100` (0–100) |
| `supply_pct` | number | `held / supply * 100` |
| `prev_supply_pct` / `prev_bag_pct` | number | Values before this tx |
| `delta_supply_pct` / `delta_bag_pct` / `delta_held` | number | Change from this tx |
| `used_fallback` | boolean | `true` if supply was estimated (1B fallback) |

## Errors

```json
{ "type": "error", "message": "Invalid or missing API key" }
{ "type": "error", "message": "Unknown type: xyz. Valid: subscribe, unsubscribe, subscriptions" }
{ "type": "error", "message": "Invalid JSON message" }
```

## Notes

- You must subscribe before receiving any events.
- Use `"token": "*"` to subscribe to all tokens.
- Multiple tokens can be subscribed simultaneously — send one subscribe message per token.
- `token_supply` falls back to 1,000,000,000 (raw, before decimals) if the on-chain value is unavailable. Check `used_fallback: true` to detect this.
- `bag_pct = held / peak * 100`. A value of 0% means the position was fully closed.
- `token_amount` is the amount traded in this specific transaction, in raw units. To get human-readable units, divide by `10^token_decimals`.
- `held` is the cumulative position, also in raw units.
- `sol_value_current` tracks unrealized SOL based on buys minus sells — does not reflect real-time price.

## Mint filtering — important for chart integration

When you subscribe to `'*'`, you receive `position_update` events for every tracked token. **A trading-terminal chart shows only ONE token at a time**, so you must filter incoming events by `mint`:

```js
client.on('position_update', (trade) => {
  if (trade.mint !== currentChartMint) return;   // skip foreign tokens
  renderer.add(trade);
});
```

The `KolMarkerRenderer` shipped in this repo has a built-in mint filter (`renderer.setMint(...)`). You don't have to write the check yourself if you use it.

You have two valid subscription strategies:

1. **Subscribe to `'*'`, filter on the client.** Recommended when users frequently switch tokens — instant token swap with no WebSocket round-trip.
2. **Subscribe to specific mint(s), no client filter needed.** Saves bandwidth when you only ever care about one token.

## Security

**Never expose the API key in browser-side code.** Front-end JavaScript can be inspected by anyone visiting your site.

```
Browser ←→ Your Backend (holds API key) ←→ wss://kolstream.cabalspy.xyz
```

Your backend opens the WS to cabalspy with the real key, and re-broadcasts events to the browser over your own (separately authenticated) WebSocket. The `CabalspyClient` works equally well against your proxy — just point `url` at your backend instead of cabalspy and don't pass `apiKey`.

The examples in this repo accept the key directly in the browser **only for local development convenience**.
