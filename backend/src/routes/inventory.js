const express = require('express');
const { pool } = require('../config/db');

const router = express.Router();

// ── Locations ─────────────────────────────────────────────────────────────
router.get('/locations', async (req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT l.*,
        (SELECT COUNT(*) FROM inventory_items i WHERE i.location_id = l.id AND i.status = 'in_stock') AS items_count,
        (SELECT COUNT(*) FROM inventory_stock s WHERE s.location_id = l.id AND s.quantity > 0) AS product_types
       FROM locations l WHERE l.active = TRUE ORDER BY l.type, l.name`
    );
    res.json(r.rows);
  } catch (e) { next(e); }
});

router.post('/locations', async (req, res, next) => {
  try {
    const { code, name, type = 'depot', address, contact_name, contact_phone } = req.body;
    if (!code || !name) return res.status(400).json({ error: 'code and name required' });
    const r = await pool.query(
      `INSERT INTO locations (code, name, type, address, contact_name, contact_phone)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [code, name, type, address, contact_name, contact_phone]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) { next(e); }
});

// ── Products ──────────────────────────────────────────────────────────────
router.get('/products', async (req, res, next) => {
  try {
    const r = await pool.query('SELECT * FROM products ORDER BY category, name');
    res.json(r.rows);
  } catch (e) { next(e); }
});

router.post('/products', async (req, res, next) => {
  try {
    const { sku, name, category, unit = 'adet', is_serialized = false, warranty_months = 0, maintenance_interval_days = 0, min_stock_level = 0 } = req.body;
    if (!sku || !name) return res.status(400).json({ error: 'sku and name required' });
    const r = await pool.query(
      `INSERT INTO products (sku, name, category, unit, is_serialized, warranty_months, maintenance_interval_days, min_stock_level)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [sku, name, category, unit, is_serialized, warranty_months, maintenance_interval_days, min_stock_level]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) { next(e); }
});

// ── Stock ─────────────────────────────────────────────────────────────────
router.get('/stock', async (req, res, next) => {
  try {
    const { location_id } = req.query;
    const params = [];
    let where = '';
    if (location_id) { params.push(location_id); where = 'AND s.location_id = $1'; }
    const r = await pool.query(
      `SELECT s.*, p.name AS product_name, p.sku, p.category, p.unit, p.min_stock_level,
              l.name AS location_name, l.type AS location_type
       FROM inventory_stock s
       JOIN products p ON p.id = s.product_id
       JOIN locations l ON l.id = s.location_id
       WHERE TRUE ${where}
       ORDER BY l.name, p.category, p.name`,
      params
    );
    res.json(r.rows);
  } catch (e) { next(e); }
});

// Adjust bulk stock (admin manual adjust)
router.patch('/stock/:product_id/:location_id', async (req, res, next) => {
  try {
    const { quantity } = req.body;
    if (quantity == null) return res.status(400).json({ error: 'quantity required' });
    const r = await pool.query(
      `INSERT INTO inventory_stock (product_id, location_id, quantity)
       VALUES ($1::uuid, $2::uuid, $3)
       ON CONFLICT (product_id, location_id) DO UPDATE SET quantity = $3
       RETURNING *`,
      [req.params.product_id, req.params.location_id, quantity]
    );
    res.json(r.rows[0]);
  } catch (e) { next(e); }
});

// ── Serialized items ──────────────────────────────────────────────────────
router.get('/items', async (req, res, next) => {
  try {
    const { status, location_id, device_id } = req.query;
    const params = [];
    const conds  = [];
    if (status)      { params.push(status);      conds.push(`i.status = $${params.length}`); }
    if (location_id) { params.push(location_id); conds.push(`i.location_id = $${params.length}::uuid`); }
    if (device_id)   { params.push(device_id);   conds.push(`i.device_id = $${params.length}`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await pool.query(
      `SELECT i.*, p.name AS product_name, p.sku, p.category, p.warranty_months,
              p.maintenance_interval_days,
              l.name AS location_name, l.type AS location_type
       FROM inventory_items i
       JOIN products p ON p.id = i.product_id
       LEFT JOIN locations l ON l.id = i.location_id
       ${where}
       ORDER BY i.created_at DESC`,
      params
    );
    res.json(r.rows);
  } catch (e) { next(e); }
});

router.post('/items', async (req, res, next) => {
  try {
    const { product_id, serial_number, location_id, device_id, customer_name, customer_address,
            installed_at, warranty_start, warranty_end, notes, status = 'in_stock' } = req.body;
    if (!product_id || !serial_number) return res.status(400).json({ error: 'product_id and serial_number required' });
    const r = await pool.query(
      `INSERT INTO inventory_items
         (product_id, serial_number, status, location_id, device_id, customer_name,
          customer_address, installed_at, warranty_start, warranty_end, notes)
       VALUES ($1::uuid,$2,$3,$4::uuid,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [product_id, serial_number, status, location_id || null, device_id || null,
       customer_name, customer_address, installed_at || null, warranty_start || null,
       warranty_end || null, notes]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) { next(e); }
});

router.patch('/items/:id', async (req, res, next) => {
  try {
    const allowed = ['status','location_id','device_id','customer_name','customer_address',
                     'installed_at','warranty_start','warranty_end','notes'];
    const sets = []; const vals = [];
    allowed.forEach((k) => {
      if (req.body[k] !== undefined) { vals.push(req.body[k]); sets.push(`${k} = $${vals.length}`); }
    });
    if (!sets.length) return res.status(400).json({ error: 'nothing to update' });
    vals.push(req.params.id);
    const r = await pool.query(
      `UPDATE inventory_items SET ${sets.join(', ')} WHERE id = $${vals.length}::uuid RETURNING *`,
      vals
    );
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    res.json(r.rows[0]);
  } catch (e) { next(e); }
});

// ── Transfers ─────────────────────────────────────────────────────────────
router.get('/transfers', async (req, res, next) => {
  try {
    const { status } = req.query;
    const params = []; const conds = [];
    if (status) { params.push(status); conds.push(`t.status = $1`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await pool.query(
      `SELECT t.*,
              fl.name AS from_name, fl.type AS from_type,
              tl.name AS to_name,   tl.type AS to_type,
              (SELECT json_agg(json_build_object(
                'id', ti.id, 'product_id', ti.product_id, 'quantity', ti.quantity,
                'product_name', p.name, 'sku', p.sku, 'unit', p.unit,
                'inventory_item_id', ti.inventory_item_id,
                'serial_number', ii.serial_number, 'unit_note', ti.unit_note
              ))
               FROM transfer_items ti
               JOIN products p ON p.id = ti.product_id
               LEFT JOIN inventory_items ii ON ii.id = ti.inventory_item_id
               WHERE ti.transfer_id = t.id) AS items
       FROM inventory_transfers t
       LEFT JOIN locations fl ON fl.id = t.from_location_id
       LEFT JOIN locations tl ON tl.id = t.to_location_id
       ${where}
       ORDER BY t.created_at DESC LIMIT 100`,
      params
    );
    res.json(r.rows);
  } catch (e) { next(e); }
});

// Ensure sequence exists on module load
pool.query("CREATE SEQUENCE IF NOT EXISTS transfer_seq START 1").catch(() => {});

router.post('/transfers', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { from_location_id, to_location_id, items = [], notes, created_by } = req.body;
    if (!items.length) return res.status(400).json({ error: 'items required' });

    await client.query('BEGIN');
    await client.query("CREATE SEQUENCE IF NOT EXISTS transfer_seq START 1");

    const seqRow = await client.query("SELECT nextval('transfer_seq') AS n");
    const transfer_no = `TRF-${new Date().getFullYear()}-${String(seqRow.rows[0].n).padStart(4, '0')}`;

    const tr = await client.query(
      `INSERT INTO inventory_transfers (transfer_no, from_location_id, to_location_id, notes, created_by)
       VALUES ($1, $2::uuid, $3::uuid, $4, $5) RETURNING *`,
      [transfer_no, from_location_id || null, to_location_id || null, notes, created_by]
    );
    const transfer = tr.rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO transfer_items (transfer_id, product_id, inventory_item_id, quantity, unit_note)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5)`,
        [transfer.id, item.product_id, item.inventory_item_id || null, item.quantity || 1, item.unit_note || null]
      );
    }

    await client.query('COMMIT');
    res.status(201).json({ ...transfer, items });
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch {}
    next(e);
  } finally {
    client.release();
  }
});

router.patch('/transfers/:id/status', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { status } = req.body;
    if (!['in_transit','completed','cancelled'].includes(status))
      return res.status(400).json({ error: 'invalid status' });

    await client.query('BEGIN');

    const tr = await client.query(
      `UPDATE inventory_transfers SET status=$1, completed_at = CASE WHEN $1='completed' THEN NOW() ELSE NULL END
       WHERE id=$2::uuid RETURNING *`,
      [status, req.params.id]
    );
    if (!tr.rows.length) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'not found' }); }
    const transfer = tr.rows[0];

    // On completion: move stock & serialized items
    if (status === 'completed') {
      const items = await client.query(
        'SELECT ti.*, p.is_serialized FROM transfer_items ti JOIN products p ON p.id=ti.product_id WHERE ti.transfer_id=$1::uuid',
        [transfer.id]
      );
      for (const item of items.rows) {
        if (item.is_serialized && item.inventory_item_id) {
          // Move item location
          await client.query(
            'UPDATE inventory_items SET location_id=$1::uuid WHERE id=$2::uuid',
            [transfer.to_location_id, item.inventory_item_id]
          );
        } else {
          // Deduct from source
          if (transfer.from_location_id) {
            await client.query(
              `INSERT INTO inventory_stock (product_id, location_id, quantity) VALUES ($1::uuid,$2::uuid,0)
               ON CONFLICT (product_id, location_id) DO UPDATE SET quantity = GREATEST(0, inventory_stock.quantity - $3)`,
              [item.product_id, transfer.from_location_id, item.quantity]
            );
          }
          // Add to destination
          if (transfer.to_location_id) {
            await client.query(
              `INSERT INTO inventory_stock (product_id, location_id, quantity) VALUES ($1::uuid,$2::uuid,$3)
               ON CONFLICT (product_id, location_id) DO UPDATE SET quantity = inventory_stock.quantity + $3`,
              [item.product_id, transfer.to_location_id, item.quantity]
            );
          }
        }
      }
    }

    await client.query('COMMIT');
    res.json(tr.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    next(e);
  } finally {
    client.release();
  }
});

// ── Maintenance ───────────────────────────────────────────────────────────
router.get('/maintenance', async (req, res, next) => {
  try {
    const { status, item_id } = req.query;
    const params = []; const conds = [];
    if (status)  { params.push(status);  conds.push(`m.status = $${params.length}`); }
    if (item_id) { params.push(item_id); conds.push(`m.inventory_item_id = $${params.length}::uuid`); }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await pool.query(
      `SELECT m.*, i.serial_number, i.customer_name, i.device_id,
              p.name AS product_name
       FROM maintenance_records m
       JOIN inventory_items i ON i.id = m.inventory_item_id
       JOIN products p ON p.id = i.product_id
       ${where}
       ORDER BY m.scheduled_at ASC NULLS LAST, m.created_at DESC
       LIMIT 200`,
      params
    );
    res.json(r.rows);
  } catch (e) { next(e); }
});

router.post('/maintenance', async (req, res, next) => {
  try {
    const { inventory_item_id, type = 'scheduled', scheduled_at, technician_name, notes, cost_tl } = req.body;
    if (!inventory_item_id) return res.status(400).json({ error: 'inventory_item_id required' });
    const r = await pool.query(
      `INSERT INTO maintenance_records (inventory_item_id, type, scheduled_at, technician_name, notes, cost_tl)
       VALUES ($1::uuid,$2,$3,$4,$5,$6) RETURNING *`,
      [inventory_item_id, type, scheduled_at || null, technician_name, notes, cost_tl || null]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) { next(e); }
});

router.patch('/maintenance/:id', async (req, res, next) => {
  try {
    const { status, completed_at, technician_name, notes, cost_tl } = req.body;
    const r = await pool.query(
      `UPDATE maintenance_records
       SET status = COALESCE($1, status),
           completed_at = COALESCE($2, completed_at),
           technician_name = COALESCE($3, technician_name),
           notes = COALESCE($4, notes),
           cost_tl = COALESCE($5, cost_tl)
       WHERE id = $6::uuid RETURNING *`,
      [status, completed_at, technician_name, notes, cost_tl, req.params.id]
    );
    if (!r.rows.length) return res.status(404).json({ error: 'not found' });
    res.json(r.rows[0]);
  } catch (e) { next(e); }
});

// ── Consumption Report ────────────────────────────────────────────────────
router.get('/reports/consumption', async (req, res, next) => {
  try {
    const { from, to, location_id } = req.query;
    const fromDate = from || new Date(Date.now() - 30 * 86400000).toISOString();
    const toDate   = to   || new Date().toISOString();
    const params = [fromDate, toDate];
    let locFilter = '';
    if (location_id) { params.push(location_id); locFilter = `AND t.from_location_id = $${params.length}::uuid`; }

    const r = await pool.query(
      `SELECT p.sku, p.name AS product_name, p.category, p.unit,
              SUM(ti.quantity) AS total_consumed,
              fl.name AS location_name,
              COUNT(DISTINCT t.id) AS transfer_count
       FROM transfer_items ti
       JOIN inventory_transfers t ON t.id = ti.transfer_id
       JOIN products p ON p.id = ti.product_id
       LEFT JOIN locations fl ON fl.id = t.from_location_id
       WHERE t.status = 'completed'
         AND t.completed_at BETWEEN $1 AND $2
         ${locFilter}
       GROUP BY p.sku, p.name, p.category, p.unit, fl.name
       ORDER BY total_consumed DESC`,
      params
    );
    res.json({ from: fromDate, to: toDate, rows: r.rows });
  } catch (e) { next(e); }
});

module.exports = router;
