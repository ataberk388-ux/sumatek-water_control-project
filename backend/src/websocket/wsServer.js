const { WebSocketServer } = require('ws');
const logger = require('../config/logger');

let wss = null;

function initWebSocket(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    logger.debug('WebSocket client connected');
    ws.on('error', (e) => logger.error(e, 'WebSocket client error'));
    ws.on('close', () => logger.debug('WebSocket client disconnected'));

    // Bağlantı onayı — panelin WS'nin hazır olduğunu anlaması için
    ws.send(JSON.stringify({ type: 'connected', ts: Date.now() }));
  });

  logger.info('WebSocket server initialized at /ws');
}

function broadcast(data) {
  if (!wss) return;
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(msg);
  });
}

module.exports = { initWebSocket, broadcast };
