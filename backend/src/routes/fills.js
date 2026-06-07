const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../config/db');
const { cmdFill, cmdFillCancel } = require('../mqtt/publisher');

const router = express.Router();

router.post('/:deviceId/fill', async (req, res, next) => {
  try {
    const { type, payment_id } = req.body;
    if (!['19L', '5L'].includes(type)) {
      return res.status(400).json({ error: 'type must be 19L or 5L' });
    }
    const volumeL = type === '19L' ? 19.0 : 5.0;
    const deviceId = req.params.deviceId;

    const creditRow = await pool.query(
      'SELECT balance_liters FROM device_credits WHERE device_id=$1',
      [deviceId]
    );
    const balance = parseFloat(creditRow.rows[0]?.balance_liters || 0);
    if (balance < volumeL) {
      return res.status(402).json({ error: 'Insufficient credits', balance, required: volumeL });
    }

    const sessionId = uuidv4();
    await pool.query(
      `INSERT INTO fill_sessions (id, device_id, payment_id, container_type, requested_liters, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')`,
      [sessionId, deviceId, payment_id || null, type, volumeL]
    );

    await pool.query(
      `UPDATE device_credits SET balance_liters = balance_liters - $1, updated_at=NOW()
       WHERE device_id=$2`,
      [volumeL, deviceId]
    );

    cmdFill(deviceId, sessionId, type, volumeL);

    await pool.query(
      `UPDATE fill_sessions SET started_at=NOW(), status='running' WHERE id=$1`,
      [sessionId]
    );

    res.status(201).json({ session_id: sessionId, type, volume_l: volumeL });
  } catch (e) { next(e); }
});

router.get('/:deviceId/fill/:sessionId', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM fill_sessions WHERE id=$1 AND device_id=$2',
      [req.params.sessionId, req.params.deviceId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

router.delete('/:deviceId/fill/:sessionId', async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE fill_sessions SET status='cancelled' WHERE id=$1 AND device_id=$2 AND status='running' RETURNING *`,
      [req.params.sessionId, req.params.deviceId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Session not found or not cancellable' });
    cmdFillCancel(req.params.deviceId, req.params.sessionId);
    await pool.query(
      `INSERT INTO device_credits (device_id, balance_liters) VALUES ($1, $2)
       ON CONFLICT (device_id) DO UPDATE SET balance_liters = device_credits.balance_liters + $2`,
      [req.params.deviceId, result.rows[0].requested_liters]
    );
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.get('/:deviceId/fills', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM fill_sessions WHERE device_id=$1 ORDER BY started_at DESC LIMIT 50',
      [req.params.deviceId]
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

module.exports = router;
