const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../config/db');
const { cmdAdPush } = require('../mqtt/publisher');

const router = express.Router();

const storage = multer.diskStorage({
  destination: path.join(__dirname, '../../uploads'),
  filename: (req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE_MB || '50') * 1024 * 1024 },
});

router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM ads ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (e) { next(e); }
});

router.post('/', upload.single('media'), async (req, res, next) => {
  try {
    const { title, device_id, duration_s, schedule_start, schedule_end } = req.body;
    if (!req.file) return res.status(400).json({ error: 'media file required' });
    const isVideo  = req.file.mimetype.startsWith('video/');
    const mediaUrl = `/uploads/${req.file.filename}`;
    const result = await pool.query(
      `INSERT INTO ads (device_id, title, media_url, media_type, duration_s, schedule_start, schedule_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [device_id || null, title, mediaUrl, isVideo ? 'video' : 'image',
       parseInt(duration_s || 10), schedule_start || null, schedule_end || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (e) { next(e); }
});

router.patch('/:adId', async (req, res, next) => {
  try {
    const { active, duration_s, schedule_start, schedule_end, title } = req.body;
    const result = await pool.query(
      `UPDATE ads SET
         active = COALESCE($1, active),
         duration_s = COALESCE($2, duration_s),
         schedule_start = COALESCE($3::timestamptz, schedule_start),
         schedule_end = COALESCE($4::timestamptz, schedule_end),
         title = COALESCE($5, title)
       WHERE id=$6 RETURNING *`,
      [active, duration_s, schedule_start, schedule_end, title, req.params.adId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

router.delete('/:adId', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM ads WHERE id=$1', [req.params.adId]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

router.post('/:adId/push/:deviceId', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM ads WHERE id=$1', [req.params.adId]);
    if (!result.rows.length) return res.status(404).json({ error: 'Ad not found' });
    const ad = result.rows[0];
    const fullUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}${ad.media_url}`;
    cmdAdPush(req.params.deviceId, fullUrl, ad.duration_s);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
