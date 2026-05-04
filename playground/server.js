// playground/server.js
// Static file server + mock cabalspy WebSocket on the same port.
// Run from the repo root: `npm start`

import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { attachMock } from './mock.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const PORT = process.env.PORT || 3000;

const app = express();
// Serve the entire repo so /shared/* and /examples/* are reachable
app.use(express.static(REPO_ROOT));
app.get('/', (_req, res) => res.redirect('/examples/01-vanilla-js/'));

const httpServer = createServer(app);
const wss = new WebSocketServer({ server: httpServer, path: '/mock-cabalspy' });
attachMock(wss);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  cabalspy demo playground`);
  console.log(`  Vanilla JS example: http://localhost:${PORT}/examples/01-vanilla-js/`);
  console.log(`  Mock WebSocket:     ws://localhost:${PORT}/mock-cabalspy\n`);
});
