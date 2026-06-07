const express = require('express');
const { pool } = require('../config/db');
const { createPaymentQr, markPaymentPaid } = require('../services/qrService');
const { broadcast } = require('../websocket/wsServer');

const router = express.Router();

router.post('/qr', async (req, res, next) => {
  try {
    const { device_id, amount_tl } = req.body;
    if (!device_id || !amount_tl || amount_tl <= 0) {
      return res.status(400).json({ error: 'device_id and positive amount_tl required' });
    }
    const qr = await createPaymentQr(device_id, parseFloat(amount_tl));
    res.status(201).json(qr);
  } catch (e) { next(e); }
});

router.get('/:paymentId', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM payments WHERE id=$1', [req.params.paymentId]);
    if (!result.rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (e) { next(e); }
});

// PayTR webhook — no auth, verified by provider token
router.post('/webhook/paytr', async (req, res, next) => {
  try {
    const { merchant_oid, status } = req.body;
    if (status !== 'success') return res.send('OK');
    const paymentRow = await pool.query('SELECT * FROM payments WHERE qr_token=$1', [merchant_oid]);
    if (!paymentRow.rows.length) return res.send('OK');
    const payment = await markPaymentPaid(paymentRow.rows[0].id, merchant_oid);
    if (payment) {
      broadcast({ type: 'payment_success', device_id: payment.device_id, payload: payment });
    }
    res.send('OK');
  } catch (e) { next(e); }
});

// Manual / demo confirmation
router.post('/:paymentId/confirm', async (req, res, next) => {
  try {
    const payment = await markPaymentPaid(req.params.paymentId, 'manual');
    if (!payment) return res.status(404).json({ error: 'Payment not found or already processed' });
    broadcast({ type: 'payment_success', device_id: payment.device_id, payload: payment });
    res.json(payment);
  } catch (e) { next(e); }
});

module.exports = router;
