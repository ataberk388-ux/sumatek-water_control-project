require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const logger = require('./config/logger');
const { initDb } = require('./config/db');
const { runSeed } = require('./db/seed');
const { initMqtt } = require('./mqtt/client');
const { initWebSocket } = require('./websocket/wsServer');
const { startAdScheduler } = require('./services/adScheduler');

const devicesRouter   = require('./routes/devices');
const fillsRouter     = require('./routes/fills');
const paymentsRouter  = require('./routes/payments');
const alertsRouter    = require('./routes/alerts');
const adsRouter       = require('./routes/ads');
const authRouter      = require('./routes/auth');
const inventoryRouter = require('./routes/inventory');

const app    = express();
const server = http.createServer(app);

app.use(cors({ origin: '*' }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/v1/auth',      authRouter);
app.use('/api/v1/devices',   devicesRouter);
app.use('/api/v1/devices',   fillsRouter);
app.use('/api/v1/payments',  paymentsRouter);
app.use('/api/v1/alerts',    alertsRouter);
app.use('/api/v1/ads',       adsRouter);
app.use('/api/v1/inventory', inventoryRouter);

app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date() }));

app.use((err, _req, res, _next) => {
  logger.error(err, 'Unhandled error');
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  await initDb();
  await runSeed();
  initWebSocket(server);

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => logger.info(`Somatek backend çalışıyor → port ${PORT}`));

  // MQTT arka planda bağlanır — HTTP server'ı bloklamaz
  initMqtt();
  startAdScheduler();
}

start().catch((err) => {
  logger.error(err, 'Başlatma hatası');
  process.exit(1);
});
