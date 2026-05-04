// mock-server/index.js
// Standalone mock cabalspy WebSocket server. Use this if you want to
// develop a frontend in a separate process. The shared logic lives in
// ../playground/mock.js.

import { WebSocketServer } from 'ws';
import { attachMock } from '../playground/mock.js';

const PORT = process.env.PORT || 4000;
const wss = new WebSocketServer({ port: PORT, path: '/mock-cabalspy' });
attachMock(wss);
console.log(`\n  cabalspy mock server\n  ws://localhost:${PORT}/mock-cabalspy\n`);
