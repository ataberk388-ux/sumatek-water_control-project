const express = require('express');
const { pool } = require('../config/db');
const { cmdConfig } = require('../mqtt/publisher');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM devices ORDER BY name');
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.get('/:deviceId', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM devices WHERE device_id=$1', [req.params.deviceId]);
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

router.patch('/:deviceId/info', async (req, res, next) => {
  try {
    const { name, location } = req.body;
    await pool.query(
      `UPDATE devices
       SET name = COALESCE($1, name),
           location = COALESCE($2, location)
       WHERE device_id = $3`,
      [name || null, location || null, req.params.deviceId]
    );
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.patch('/:deviceId/config', async (req, res, next) => {
  try {
    const { key, value } = req.body;
    if (!key) return res.status(400).json({ error: 'key required' });
    await pool.query(
      `UPDATE devices SET config = COALESCE(config, '{}') || jsonb_build_object($1::text, $2::jsonb) WHERE device_id=$3`,
      [key, JSON.stringify(value), req.params.deviceId]
    );
    cmdConfig(req.params.deviceId, key, value);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/:deviceId/level', async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const result = await pool.query(
      `SELECT level_pct, level_cm, recorded_at FROM telemetry_level
       WHERE device_id=$1
         AND recorded_at >= $2::timestamptz
         AND recorded_at <= $3::timestamptz
       ORDER BY recorded_at ASC LIMIT 2000`,
      [req.params.deviceId, from || new Date(Date.now() - 86400000), to || new Date()]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.get('/:deviceId/flow', async (req, res, next) => {
  try {
    const { from, to } = req.query;
    const result = await pool.query(
      `SELECT liters, pulses, recorded_at FROM telemetry_flow
       WHERE device_id=$1
         AND recorded_at >= $2::timestamptz
         AND recorded_at <= $3::timestamptz
       ORDER BY recorded_at ASC LIMIT 2000`,
      [req.params.deviceId, from || new Date(Date.now() - 86400000), to || new Date()]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.get('/:deviceId/motor-sessions', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT * FROM motor_sessions WHERE device_id=$1 ORDER BY started_at DESC LIMIT 100`,
      [req.params.deviceId]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.get('/:deviceId/water-entries', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT * FROM water_entries WHERE device_id=$1 ORDER BY started_at DESC LIMIT 100`,
      [req.params.deviceId]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.post('/:deviceId/valve-main', async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!['open', 'close'].includes(action)) return res.status(400).json({ error: 'action must be open or close' });
    const { cmdValveMain } = require('../mqtt/publisher');
    cmdValveMain(req.params.deviceId, action);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/:deviceId/credits', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM device_credits WHERE device_id=$1',
      [req.params.deviceId]
    );
    res.json(result.rows[0] || { device_id: req.params.deviceId, balance_liters: 0 });
  } catch (e) { next(e); }
});

// Manuel kredi yükleme (admin bypass — ödeme gateway'i atlar)
router.post('/:deviceId/credits/topup', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { liters, note } = req.body;
    if (!liters || liters <= 0) return res.status(400).json({ error: 'liters must be positive' });

    await client.query('BEGIN');

    // Ödeme kaydı (audit trail için)
    const amountTl = parseFloat((liters * parseFloat(process.env.LITERS_PER_TL || '1.0')).toFixed(2));
    await client.query(
      `INSERT INTO payments (device_id, amount_tl, credits_liters, qr_token, status, paid_at, provider, provider_ref)
       VALUES ($1, $2, $3, $4, 'paid', NOW(), 'admin_topup', $5)`,
      [req.params.deviceId, amountTl, liters, `admin-${Date.now()}`, note || 'Admin manuel yükleme']
    );

    // Kredi ekle
    const result = await client.query(
      `INSERT INTO device_credits (device_id, balance_liters) VALUES ($1, $2)
       ON CONFLICT (device_id)
       DO UPDATE SET balance_liters = device_credits.balance_liters + $2, updated_at = NOW()
       RETURNING balance_liters`,
      [req.params.deviceId, liters]
    );

    await client.query('COMMIT');

    const { broadcast } = require('../websocket/wsServer');
    broadcast({ type: 'payment_success', device_id: req.params.deviceId, payload: { credits_liters: liters, provider: 'admin_topup' } });

    res.json({ ok: true, added_liters: liters, new_balance: result.rows[0].balance_liters });
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally {
    client.release();
  }
});

module.exports = router;
