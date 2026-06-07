const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { device_id, type, acknowledged } = req.query;
    let query = 'SELECT * FROM alerts WHERE 1=1';
    const params = [];
    if (device_id)  { params.push(device_id); query += ` AND device_id=$${params.length}`; }
    if (type)       { params.push(type);       query += ` AND type=$${params.length}`;      }
    if (acknowledged === 'false') query += ' AND acknowledged_at IS NULL';
    if (acknowledged === 'true')  query += ' AND acknowledged_at IS NOT NULL';
    query += ' ORDER BY created_at DESC LIMIT 100';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.patch('/:alertId/acknowledge', async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE alerts SET acknowledged_at=NOW(), acknowledged_by='admin' WHERE id=$1 RETURNING *`,
      [req.params.alertId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

router.get('/leaks', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM leak_events ORDER BY detected_at DESC LIMIT 50'
    );
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.patch('/leaks/:leakId/resolve', async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE leak_events SET resolved_at=NOW(), acknowledged=true WHERE id=$1 RETURNING *`,
      [req.params.leakId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

module.exports = router;
