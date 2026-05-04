// shared/kol-marker.js
// =================================================================
// KOL avatar marker renderer for Lightweight Charts.
//
// HTML overlay pattern: avatar bubbles are <div>s positioned via
// chart.timeScale().timeToCoordinate() and series.priceToCoordinate().
// On every pan/zoom, the caller must invoke renderer.repositionAll().
//
// IMPORTANT: this renderer filters position_updates by mint. You set
// the active mint with renderer.setMint(mintAddress). Trades for any
// other mint are silently ignored. This is critical because cabalspy
// streams trades for ALL subscribed tokens — without filtering, BONK
// trades would appear on a WIF chart.
//
// NOTE: this renderer is for **Lightweight Charts** (open-source).
// For the TradingView Charting Library (paid/restricted), see the
// 03-tradingview-cl example — that uses createShape() with icon
// shapes, because the Charting Library does NOT expose
// priceToCoordinate as public API.
// =================================================================

export class KolMarkerRenderer {
  /**
   * @param {object} opts
   * @param {HTMLElement} opts.overlayContainer - Element overlaid on the chart
   *   (position:absolute, inset:0, pointer-events:none on the container itself).
   * @param {(time: number, price: number) => {x: number, y: number} | null} opts.coordinator
   *   Converts (time, price) into pixel coordinates relative to the overlay container.
   *   Return null if the point is outside the visible range.
   * @param {string} [opts.mint] - Mint address of the chart's active token.
   *   Only trades whose `mint` matches this value will be rendered.
   *   If undefined, ALL trades are rendered (use with caution).
   * @param {number} [opts.avatarOffsetPx=36] - Pixels above the candle high
   * @param {number} [opts.maxMarkers=200] - Max simultaneously rendered markers
   * @param {(positionUpdate) => {time, mint, price, side, kol_name, avatar_url, sol_value_usd}} [opts.normalizeFn]
   *   Override the cabalspy → internal-trade normalization (advanced use).
   */
  constructor(opts) {
    if (!opts || !opts.overlayContainer || typeof opts.coordinator !== 'function') {
      throw new Error('KolMarkerRenderer: overlayContainer and coordinator are required');
    }
    this.overlay = opts.overlayContainer;
    this.coordinator = opts.coordinator;
    this.mint = opts.mint || null;
    this.avatarOffsetPx = opts.avatarOffsetPx ?? 36;
    this.maxMarkers = opts.maxMarkers ?? 200;
    this.normalizeFn = opts.normalizeFn || normalizeCabalspy;
    this.markers = []; // Array<{ trade, el, time, price }>
    this._tooltipEl = null;
    this._injectStylesOnce();
    this._initTooltip();
  }

  /**
   * Set the active mint. All previously rendered markers stay until you
   * call clear(). Call clear() right after setMint() if you want a fresh
   * chart when the user switches tokens.
   */
  setMint(mint) {
    this.mint = mint || null;
  }

  /**
   * Render a marker for one cabalspy position_update event.
   * Returns true if the marker was rendered, false if filtered out.
   */
  add(positionUpdate) {
    // Filter: mint must match the chart's active token
    if (this.mint && positionUpdate?.mint !== this.mint) {
      return false;
    }

    const trade = this.normalizeFn(positionUpdate);
    if (!trade) return false;

    const el = document.createElement('div');
    el.className = `kol-marker kol-marker-${trade.side}`;

    if (trade.avatar_url) {
      el.style.backgroundImage = `url("${escapeUrl(trade.avatar_url)}")`;
      // Fallback to initials on image load failure
      const probe = new Image();
      probe.onerror = () => {
        el.style.backgroundImage = '';
        el.textContent = (trade.kol_name || '?').slice(0, 2).toUpperCase();
      };
      probe.src = trade.avatar_url;
    } else {
      el.textContent = (trade.kol_name || '?').slice(0, 2).toUpperCase();
    }

    // Connector line from avatar to candle
    const connector = document.createElement('div');
    connector.className = 'kol-marker-connector';
    connector.style.height = `${this.avatarOffsetPx - 18}px`;
    el.appendChild(connector);

    el.addEventListener('mouseenter', (e) => this._showTooltip(trade, e));
    el.addEventListener('mousemove', (e) => this._positionTooltip(e));
    el.addEventListener('mouseleave', () => this._hideTooltip());

    this.overlay.appendChild(el);

    // Animation: use a CSS class that doesn't conflict with the
    // translate() transform required for positioning
    requestAnimationFrame(() => el.classList.add('kol-marker-arrived'));

    const marker = { trade, el, time: trade.time, price: trade.price };
    this.markers.push(marker);
    this._position(marker);

    // Enforce max-markers limit
    while (this.markers.length > this.maxMarkers) {
      const old = this.markers.shift();
      old.el.remove();
    }
    return true;
  }

  /** Reposition all markers — call this on chart pan, zoom, and resize. */
  repositionAll() {
    for (const m of this.markers) this._position(m);
  }

  clear() {
    for (const m of this.markers) m.el.remove();
    this.markers = [];
  }

  destroy() {
    this.clear();
    this._tooltipEl?.remove();
    this._tooltipEl = null;
  }

  // ─── Internal ────────────────────────────────────────────────

  _position(marker) {
    const coord = this.coordinator(marker.time, marker.price);
    if (!coord) {
      marker.el.style.display = 'none';
      return;
    }
    marker.el.style.display = 'flex';
    marker.el.style.left = `${coord.x}px`;
    marker.el.style.top = `${coord.y - this.avatarOffsetPx}px`;
  }

  _initTooltip() {
    const tt = document.createElement('div');
    tt.className = 'kol-marker-tooltip';
    document.body.appendChild(tt);
    this._tooltipEl = tt;
  }

  _showTooltip(trade, event) {
    if (!this._tooltipEl) return;
    const action = trade.side === 'buy' ? 'bought' : 'sold';
    const colorClass = trade.side === 'buy' ? 'kol-tt-buy' : 'kol-tt-sell';
    // Format: "<KOL name> bought $127.50"  /  "<KOL name> sold $43.20"
    const usd = formatUSD(trade.sol_value_usd);
    this._tooltipEl.innerHTML =
      `<strong>${escapeHtml(trade.kol_name)}</strong> ` +
      `<span class="${colorClass}">${action}</span> ` +
      `<strong>${usd}</strong>`;
    this._tooltipEl.style.display = 'block';
    this._positionTooltip(event);
  }

  _positionTooltip(event) {
    if (!this._tooltipEl) return;
    this._tooltipEl.style.left = `${event.clientX + 12}px`;
    this._tooltipEl.style.top = `${event.clientY + 12}px`;
  }

  _hideTooltip() {
    if (this._tooltipEl) this._tooltipEl.style.display = 'none';
  }

  _injectStylesOnce() {
    if (document.getElementById('kol-marker-styles')) return;
    const style = document.createElement('style');
    style.id = 'kol-marker-styles';
    style.textContent = `
.kol-marker {
  position: absolute;
  width: 36px; height: 36px;
  border-radius: 50%;
  border: 2px solid;
  background-size: cover; background-position: center;
  background-color: #2a2d38;
  color: #fff; font-size: 11px; font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; pointer-events: auto;
  transform: translate(-50%, -50%) scale(0);
  opacity: 0;
  transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), opacity 0.2s;
  z-index: 10;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.kol-marker.kol-marker-arrived {
  transform: translate(-50%, -50%) scale(1);
  opacity: 1;
}
.kol-marker:hover {
  transform: translate(-50%, -50%) scale(1.25);
  z-index: 100;
}
.kol-marker-buy { border-color: #1D9E75; }
.kol-marker-sell { border-color: #E24B4A; }
.kol-marker-buy:hover  { box-shadow: 0 0 0 4px rgba(29,158,117,0.25); }
.kol-marker-sell:hover { box-shadow: 0 0 0 4px rgba(226,75,74,0.25); }
.kol-marker-connector {
  position: absolute;
  width: 2px;
  background: currentColor;
  left: 50%; top: 100%;
  transform: translateX(-50%);
  opacity: 0.5;
  pointer-events: none;
}
.kol-marker-buy  .kol-marker-connector { color: #1D9E75; }
.kol-marker-sell .kol-marker-connector { color: #E24B4A; }
.kol-marker-tooltip {
  position: fixed;
  background: #1a1c22;
  border: 1px solid #2a2d38;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px; color: #e8e8e8;
  pointer-events: none;
  z-index: 10000;
  white-space: nowrap;
  display: none;
  box-shadow: 0 4px 12px rgba(0,0,0,0.4);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.kol-tt-buy  { color: #1D9E75; }
.kol-tt-sell { color: #E24B4A; }
`;
    document.head.appendChild(style);
  }
}

// =================================================================
// Default normalization: cabalspy position_update → internal trade.
//
// The price is derived from sol_value_usd / token_amount_human, which
// gives a per-token USD price at the moment of the trade. This is used
// only to know where to place the marker vertically when no candle
// data is available for that timestamp.
// =================================================================
export function normalizeCabalspy(pu) {
  if (!pu || pu.type !== 'position_update') return null;
  // token_amount is the RAW on-chain amount (with decimals applied).
  // Convert to human units to get the per-token USD price.
  const decimals = pu.token_decimals ?? 0;
  const tokenAmountHuman = pu.token_amount / Math.pow(10, decimals);
  const pricePerTokenUsd = tokenAmountHuman > 0 ? pu.sol_value_usd / tokenAmountHuman : 0;
  return {
    raw: pu,
    time: pu.timestamp,
    mint: pu.mint,
    price: pricePerTokenUsd,
    side: pu.action,                         // 'buy' | 'sell'
    sol_value: pu.sol_value,
    sol_value_usd: pu.sol_value_usd,
    kol_name: pu.wallet_name || (pu.wallet || '').slice(0, 6),
    avatar_url: pu.wallet_image,
    symbol: pu.symbol,
    twitter: pu.twitter,
    bag_pct: pu.bag_pct,
    signature: pu.signature,
  };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
  }[c]));
}
function escapeUrl(u) {
  return String(u ?? '').replace(/["\\]/g, '');
}
function formatUSD(n) {
  if (n == null || isNaN(n)) return '—';
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  return `$${n.toFixed(4)}`;
}

export default KolMarkerRenderer;
