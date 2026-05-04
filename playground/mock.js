// playground/mock.js
// Mock cabalspy WebSocket server logic.
// Implements the full cabalspy protocol:
//   System messages: connected, subscribed, unsubscribed, subscriptions, error
//   Stream events:   position_update (with all 36 fields)
//
// The mock alternates between three different tokens so we can verify
// that consumers correctly filter by mint and don't show foreign tokens'
// trades on the active chart.

const SAMPLE_KOLS = [
  { name: 'Ansem',     wallet: '9WzDXmQ8GBxRxmM2VQ1vJTvfGYz5pRQ8kQA1WzDXmQ8', image: 'https://api.dicebear.com/7.x/bottts/svg?seed=ansem',  twitter: 'https://x.com/blknoiz06' },
  { name: 'Mert',      wallet: 'MertHelius4Kx8m7TPxQ9zNvBy5LhKr2WjFp3CgEnRtY', image: 'https://api.dicebear.com/7.x/bottts/svg?seed=mert',   twitter: 'https://x.com/0xMert_' },
  { name: 'Cupsey',    wallet: 'CupseyXyz7K2PhVqWnRtYjBz4MhKgFp9LcEdGsRtNvBy', image: 'https://api.dicebear.com/7.x/bottts/svg?seed=cupsey', twitter: null },
  { name: 'Pow',       wallet: 'PowKol8N3RtVqYjBz4MhKgFp9LcEdGsRtNvBy7K2PhV',  image: 'https://api.dicebear.com/7.x/bottts/svg?seed=pow',    twitter: 'https://x.com/traderpow' },
  { name: 'Euris',     wallet: 'Euris9X4PhVqWnRtYjBz4MhKgFp9LcEdGsRtNvBy7K2',  image: 'https://api.dicebear.com/7.x/bottts/svg?seed=euris',  twitter: 'https://x.com/Euris_JT' },
  { name: 'Whale #42', wallet: 'Wha1eXyz7K2PhVqWnRtYjBz4MhKgFp9LcEdGsRtNvBy',  image: 'https://api.dicebear.com/7.x/bottts/svg?seed=whale42', twitter: null },
];

// Three different tokens — the mock produces trades for all three so
// developers can test that their mint filter works correctly.
const SAMPLE_TOKENS = [
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk',      decimals: 5, supply: 88_888_888_888_888 * Math.pow(10, 5), price: 0.000022 },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF',  name: 'dogwifhat', decimals: 6, supply: 998_926_392 * Math.pow(10, 6),         price: 2.45 },
  { mint: 'pumpABCxyz123MoonTokenSampleMintAddress0001',  symbol: 'MOON', name: 'Moon Token',decimals: 6, supply: 1_000_000_000 * Math.pow(10, 6),       price: 0.00012 },
];

export function attachMock(wss) {
  wss.on('connection', (ws) => {
    console.log('[mock] client connected');
    const subscriptions = new Set();

    // Greeting per cabalspy docs
    ws.send(JSON.stringify({
      type: 'connected',
      message: 'Welcome to cabalspy MOCK.',
      docs: 'See DOCS.md in this repo for the protocol reference.',
    }));

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(raw); }
      catch { return ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON message' })); }

      switch (msg.type) {
        case 'subscribe':
          if (!msg.token) {
            ws.send(JSON.stringify({ type: 'error', message: 'Missing "token" field' }));
            return;
          }
          subscriptions.add(msg.token);
          ws.send(JSON.stringify({
            type: 'subscribed',
            token: msg.token,
            subscriptions: [...subscriptions],
            message: `Subscribed to ${msg.token === '*' ? 'all tokens' : msg.token}`,
          }));
          break;
        case 'unsubscribe':
          subscriptions.delete(msg.token);
          ws.send(JSON.stringify({
            type: 'unsubscribed',
            token: msg.token,
            subscriptions: [...subscriptions],
            message: `Unsubscribed from ${msg.token}`,
          }));
          break;
        case 'subscriptions':
          ws.send(JSON.stringify({
            type: 'subscriptions',
            subscriptions: [...subscriptions],
            count: subscriptions.size,
          }));
          break;
        default:
          ws.send(JSON.stringify({
            type: 'error',
            message: `Unknown type: ${msg.type}. Valid: subscribe, unsubscribe, subscriptions`,
          }));
      }
    });

    function scheduleTrade() {
      if (ws.readyState !== ws.OPEN) return;
      const delay = 1500 + Math.random() * 2500;
      setTimeout(() => {
        if (ws.readyState !== ws.OPEN) return;
        if (subscriptions.size === 0) return scheduleTrade();
        const event = generatePositionUpdate();
        // Filter on the SERVER too: if the client subscribed to a specific
        // mint, only deliver that mint's events. '*' subscribers get
        // everything. This mirrors the real cabalspy server's behavior.
        if (subscriptions.has('*') || subscriptions.has(event.mint)) {
          ws.send(JSON.stringify(event));
        }
        scheduleTrade();
      }, delay);
    }
    scheduleTrade();

    ws.on('close', () => console.log('[mock] client disconnected'));
  });
}

function generatePositionUpdate() {
  const kol = SAMPLE_KOLS[Math.floor(Math.random() * SAMPLE_KOLS.length)];
  const token = SAMPLE_TOKENS[Math.floor(Math.random() * SAMPLE_TOKENS.length)];
  const action = Math.random() > 0.5 ? 'buy' : 'sell';
  const solAmount = +(Math.random() * 5 + 0.05).toFixed(4);
  const solPriceUsd = 145 + Math.random() * 20;
  const solValueUsd = solAmount * solPriceUsd;
  const tokenAmountHuman = solValueUsd / token.price;
  const tokenAmount = Math.floor(tokenAmountHuman * Math.pow(10, token.decimals));
  const peak = Math.floor(tokenAmount * (1 + Math.random() * 3));
  const held = action === 'buy'
    ? Math.floor(peak * (0.5 + Math.random() * 0.5))
    : Math.floor(peak * Math.random());

  return {
    type: 'position_update',
    signature: '5' + Math.random().toString(36).slice(2, 15) + Math.random().toString(36).slice(2, 15),
    slot: 289_000_000 + Math.floor(Math.random() * 1_000_000),
    timestamp: Math.floor(Date.now() / 1000),
    blockchain: 'solana',
    action, transaction_type: action,
    wallet: kol.wallet, wallet_name: kol.name, wallet_image: kol.image,
    telegram: null, twitter: kol.twitter,
    wallet_data: {
      name: kol.name, wallet_address: kol.wallet,
      telegram: null, twitter: kol.twitter, image_url: kol.image,
    },
    sol_value: solAmount,
    sol_value_raw: Math.floor(solAmount * 1e9),
    sol_value_usd: +solValueUsd.toFixed(2),
    sol_price_usd: +solPriceUsd.toFixed(2),
    sol_value_peak: +(solAmount * (1 + Math.random())).toFixed(4),
    sol_value_current: +(solAmount * Math.random()).toFixed(4),
    fee: 5000, fee_sol: 0.000005, fee_payer: kol.wallet,
    mint: token.mint, symbol: token.symbol, token_name: token.name,
    token_logo: `https://api.dicebear.com/7.x/shapes/svg?seed=${token.symbol}`,
    token_decimals: token.decimals, token_supply: token.supply, token_amount: tokenAmount,
    held, peak,
    supply_pct: +((held / token.supply) * 100).toFixed(4),
    bag_pct: peak > 0 ? +((held / peak) * 100).toFixed(2) : 0,
    prev_supply_pct: 0,
    prev_bag_pct: action === 'buy' ? 100 : 50,
    delta_supply_pct: +((held / token.supply) * 100).toFixed(4),
    delta_bag_pct: action === 'buy' ? 5 : -10,
    delta_held: action === 'buy' ? tokenAmount : -tokenAmount,
    used_fallback: false,
  };
}
