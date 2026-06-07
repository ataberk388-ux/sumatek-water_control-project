const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { pool } = require('../config/db');

async function createPaymentQr(deviceId, amountTl) {
  const litersPerTl = parseFloat(process.env.LITERS_PER_TL || '1.0');
  const creditsLiters = amountTl * litersPerTl;
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min

  const result = await pool.query(
    `INSERT INTO payments (device_id, amount_tl, credits_liters, qr_token, qr_expires_at, provider)
     VALUES ($1, $2, $3, $4, $5, 'qr') RETURNING id`,
    [deviceId, amountTl, creditsLiters, token, expiresAt]
  );

  const paymentUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/pay/${token}`;
  const qrDataUrl = await QRCode.toDataURL(paymentUrl);

  return {
    payment_id: result.rows[0].id,
    token,
    qr_data_url: qrDataUrl,
    payment_url: paymentUrl,
    expires_at: expiresAt,
    amount_tl: amountTl,
    credits_liters: creditsLiters,
  };
}

async function markPaymentPaid(paymentId, providerRef) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `UPDATE payments SET status='paid', paid_at=NOW(), provider_ref=$1
       WHERE id=$2 AND status='pending' RETURNING *`,
      [providerRef, paymentId]
    );
    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return null;
    }
    const { device_id, credits_liters } = result.rows[0];
    await client.query(
      `INSERT INTO device_credits (device_id, balance_liters) VALUES ($1, $2)
       ON CONFLICT (device_id) DO UPDATE SET balance_liters = device_credits.balance_liters + $2, updated_at=NOW()`,
      [device_id, credits_liters]
    );
    await client.query('COMMIT');
    return result.rows[0];
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { createPaymentQr, markPaymentPaid };
