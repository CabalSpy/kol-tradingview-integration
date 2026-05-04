// shared/cabalspy-client.js
// =================================================================
// Framework-agnostic WebSocket client for the cabalspy KOL stream.
// Works in browsers (Vanilla, React, Vue) and Node.js (with `ws`).
//
// Spec:    DOCS.md in this repo (distilled from cabalspy's official docs)
// Source:  cabalspy.xyz
//
// Usage:
//   const client = new CabalspyClient({ apiKey: 'xxx' });
//   client.on('position_update', (msg) => console.log(msg));
//   client.connect();
//   client.subscribe('TOKEN_MINT');  // or '*' for all
// =================================================================

export class CabalspyClient {
  /**
   * @param {object} opts
   * @param {string} [opts.apiKey] - cabalspy API key (required unless useMock=true)
   * @param {string} [opts.url] - Override URL. Default: wss://kolstream.cabalspy.xyz
   * @param {boolean} [opts.useMock=false] - If true, connect to mockUrl instead
   * @param {string} [opts.mockUrl] - WebSocket URL of the mock server
   * @param {object} [opts.reconnect] - Reconnect tuning
   * @param {*} [opts.WebSocketImpl] - Custom WebSocket class (for Node.js, pass `ws`)
   */
  constructor(opts = {}) {
    this.apiKey = opts.apiKey || '';
    this.useMock = opts.useMock || false;
    this.mockUrl = opts.mockUrl || 'ws://localhost:3000/mock-cabalspy';
    this.prodUrl = opts.url || 'wss://kolstream.cabalspy.xyz';
    this.reconnectOpts = {
      initialDelayMs: 1000,
      maxDelayMs: 30000,
      factor: 1.5,
      ...opts.reconnect,
    };
    this.WS = opts.WebSocketImpl || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    if (!this.WS) {
      throw new Error('No WebSocket implementation available. Pass WebSocketImpl in Node.js.');
    }

    this.ws = null;
    this.listeners = new Map();
    this.pendingSubscriptions = new Set();
    this.activeSubscriptions = new Set();
    this.reconnectAttempt = 0;
    this.shouldReconnect = true;
    this.connectionState = 'disconnected';
    this._reconnectTimer = null;
  }

  // ─── Public API ──────────────────────────────────────────────

  connect() {
    // Don't connect if already connecting (0) or open (1)
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    this.shouldReconnect = true;
    this._setState('connecting');

    let url;
    try {
      url = this._buildUrl();
    } catch (err) {
      this._emit('error', { message: err.message });
      return;
    }

    try {
      this.ws = new this.WS(url);
    } catch (err) {
      this._emit('error', { message: `Failed to create WebSocket: ${err.message}` });
      this._scheduleReconnect();
      return;
    }

    this.ws.onopen = () => this._onOpen();
    this.ws.onmessage = (e) => this._onMessage(e);
    this.ws.onclose = () => this._onClose();
    this.ws.onerror = () => {
      // Don't pass the raw event — it varies between browsers and Node `ws`
      this._emit('error', { message: 'WebSocket error' });
    };
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
    this._setState('disconnected');
  }

  /**
   * Subscribe to a token. Use '*' for all tokens.
   * If not yet connected, the subscription is queued and sent on connect.
   */
  subscribe(token) {
    if (!token) throw new Error('subscribe: token is required');
    this.pendingSubscriptions.add(token);
    this._sendIfOpen({ type: 'subscribe', token });
  }

  unsubscribe(token) {
    this.pendingSubscriptions.delete(token);
    this.activeSubscriptions.delete(token);
    this._sendIfOpen({ type: 'unsubscribe', token });
  }

  listSubscriptions() {
    this._sendIfOpen({ type: 'subscriptions' });
  }

  /**
   * Register an event listener. Returns an unsubscribe function.
   *
   * Events:
   *   'state' (state)              - 'connecting' | 'connected' | 'disconnected' | 'reconnecting'
   *   'connected' (msg)            - server sent type='connected'
   *   'subscribed' (msg)           - server sent type='subscribed'
   *   'unsubscribed' (msg)         - server sent type='unsubscribed'
   *   'subscriptions' (msg)        - server sent type='subscriptions'
   *   'position_update' (trade)    - server sent type='position_update' ← the important one
   *   'error' (msg)                - server or local error
   *   'message' (msg)              - catch-all, fires for every server message
   */
  on(event, callback) {
    if (typeof callback !== 'function') throw new Error('on: callback must be a function');
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    this.listeners.get(event)?.delete(callback);
  }

  // ─── Internal ────────────────────────────────────────────────

  _buildUrl() {
    if (this.useMock) return this.mockUrl;
    if (!this.apiKey) {
      throw new Error('cabalspy: apiKey is required when useMock=false');
    }
    return `${this.prodUrl}?apiKey=${encodeURIComponent(this.apiKey)}`;
  }

  _onOpen() {
    this.reconnectAttempt = 0;
    this._setState('connected');
    // Re-subscribe after reconnect — covers the case where the server
    // restarted and forgot our subscriptions
    for (const token of this.pendingSubscriptions) {
      this._send({ type: 'subscribe', token });
    }
  }

  _onMessage(event) {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      this._emit('error', { message: 'Invalid JSON from server' });
      return;
    }

    // Track active subscriptions internally
    if (msg.type === 'subscribed' && msg.token) {
      this.activeSubscriptions.add(msg.token);
    } else if (msg.type === 'unsubscribed' && msg.token) {
      this.activeSubscriptions.delete(msg.token);
    }

    this._emit('message', msg);
    if (msg.type) this._emit(msg.type, msg);
  }

  _onClose() {
    this.ws = null;
    if (this.shouldReconnect) {
      this._scheduleReconnect();
    } else {
      this._setState('disconnected');
    }
  }

  _scheduleReconnect() {
    const { initialDelayMs, maxDelayMs, factor } = this.reconnectOpts;
    const delay = Math.min(initialDelayMs * Math.pow(factor, this.reconnectAttempt), maxDelayMs);
    this.reconnectAttempt++;
    this._setState('reconnecting');
    this._emit('reconnecting', { delayMs: delay, attempt: this.reconnectAttempt });
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      if (this.shouldReconnect) this.connect();
    }, delay);
  }

  _send(obj) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  _sendIfOpen(obj) {
    this._send(obj);
  }

  _emit(event, ...args) {
    const set = this.listeners.get(event);
    if (!set) return;
    // Iterate over a copy so handlers can safely off() themselves
    for (const cb of [...set]) {
      try { cb(...args); } catch (err) {
        if (typeof console !== 'undefined') console.error('[cabalspy] listener error:', err);
      }
    }
  }

  _setState(state) {
    if (this.connectionState === state) return;
    this.connectionState = state;
    this._emit('state', state);
  }
}

export default CabalspyClient;
