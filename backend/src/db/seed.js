const bcrypt = require('bcryptjs');
const path   = require('path');
const fs     = require('fs');
const { pool } = require('../config/db');
const logger   = require('../config/logger');

const DEMO_DEVICES = [
  { id: 'device_001', name: 'Cihaz 1 — Kadıköy',  location: 'Moda Cd. No:12, Kadıköy / İstanbul',    customer: 'Ahmet Yıldız',  addr: 'Moda Cd. No:12, Kadıköy' },
  { id: 'device_002', name: 'Cihaz 2 — Beşiktaş', location: 'Barbaros Blvd. No:45, Beşiktaş / İstanbul', customer: 'Fatma Kaya', addr: 'Barbaros Blvd. No:45, Beşiktaş' },
  { id: 'device_003', name: 'Cihaz 3 — Üsküdar',  location: 'Bağlarbaşı Cd. No:7, Üsküdar / İstanbul',   customer: 'Mehmet Demir', addr: 'Bağlarbaşı Cd. No:7, Üsküdar' },
  { id: 'device_004', name: 'Cihaz 4 — Şişli',    location: 'Halaskargazi Cd. No:98, Şişli / İstanbul',  customer: 'Zeynep Çelik',  addr: 'Halaskargazi Cd. No:98, Şişli' },
  { id: 'device_005', name: 'Cihaz 5 — Ataşehir', location: 'Atatürk Cd. No:22, Ataşehir / İstanbul',  customer: 'Can Öztürk',  addr: 'Atatürk Cd. No:22, Ataşehir' },
  { id: 'device_006', name: 'Cihaz 6 — Maltepe',  location: 'Bağdat Cd. No:134, Maltepe / İstanbul',  customer: 'Ayşe Şahin',  addr: 'Bağdat Cd. No:134, Maltepe' },
  { id: 'device_007', name: 'Cihaz 7 — Pendik',   location: 'Kurtköy Blvd. No:8, Pendik / İstanbul',  customer: 'Hasan Arslan', addr: 'Kurtköy Blvd. No:8, Pendik' },
  { id: 'device_008', name: 'Cihaz 8 — Bağcılar', location: 'Fevzi Çakmak Cd. No:55, Bağcılar / İstanbul', customer: 'Emine Koç', addr: 'Fevzi Çakmak Cd. No:55, Bağcılar' },
];

const DEFAULT_CONFIG = {
  active: true, maintenance: false, fill_enabled: true, allow_19L: true, allow_5L: true,
  motor_min_runtime_s: 30, motor_max_runtime_s: 900, fill_timeout_s: 120,
  flow_calibration_ml_per_pulse: 2.25, dosage_ml_per_liter: 0.5, dosage_pump_flow_ml_per_s: 1.0,
  tank_height_cm: 100, tank_capacity_liters: 200,
};

// ── Inventory seed data ────────────────────────────────────────────────────
const LOCATIONS = [
  { code: 'depo-merkez', name: 'Merkez Depo',         type: 'depot',   address: 'Sanayi Mah. Fabrika Cd. No:1, Pendik / İstanbul', contact_name: 'Stok Sorumlusu', contact_phone: '0216 000 00 01' },
  { code: 'arac-001',    name: 'Servis Aracı — 01',    type: 'vehicle', address: 'Gezici — İstanbul', contact_name: 'Teknisyen: Murat Yılmaz', contact_phone: '0532 000 00 01' },
  { code: 'bayi-kadikoy',name: 'Bayi — Kadıköy',       type: 'dealer',  address: 'Moda Cd. No:88, Kadıköy / İstanbul', contact_name: 'Bayi: Selim Tunç', contact_phone: '0216 000 00 02' },
];

const PRODUCTS = [
  { sku: 'SMT-DEV-19L',  name: 'Somatek 19L IoT Cihazı', category: 'Cihaz',     unit: 'adet', is_serialized: true,  warranty_months: 24, maintenance_interval_days: 180, min_stock_level: 2 },
  { sku: 'FLT-UV-10',    name: 'UV Filtre Kartuşu 10"',   category: 'Filtre',    unit: 'adet', is_serialized: false, warranty_months: 0,  maintenance_interval_days: 0,   min_stock_level: 5 },
  { sku: 'FLT-CRB-10',   name: 'Karbon Filtre 10"',       category: 'Filtre',    unit: 'adet', is_serialized: false, warranty_months: 0,  maintenance_interval_days: 0,   min_stock_level: 5 },
  { sku: 'FLT-MBR-50',   name: 'Membran Filtre 50GPD',    category: 'Filtre',    unit: 'adet', is_serialized: false, warranty_months: 0,  maintenance_interval_days: 0,   min_stock_level: 3 },
  { sku: 'PMP-MOT-12V',  name: 'Motor Pompası 12V',       category: 'Yedek Parça', unit: 'adet', is_serialized: false, warranty_months: 6,  maintenance_interval_days: 0,   min_stock_level: 2 },
  { sku: 'ELK-PSU-12V',  name: 'Güç Kaynağı 12V/5A',     category: 'Yedek Parça', unit: 'adet', is_serialized: false, warranty_months: 12, maintenance_interval_days: 0,   min_stock_level: 2 },
  { sku: 'SNS-FLOW-G34', name: 'Flow Sensörü G3/4"',      category: 'Yedek Parça', unit: 'adet', is_serialized: false, warranty_months: 12, maintenance_interval_days: 0,   min_stock_level: 3 },
  { sku: 'PMP-VIT-DC',   name: 'Vitamin Dozaj Pompası',   category: 'Aksesuvar', unit: 'adet', is_serialized: false, warranty_months: 12, maintenance_interval_days: 0,   min_stock_level: 2 },
];

// Stock in each location (product_sku → {locationCode: qty})
const INITIAL_STOCK = {
  'FLT-UV-10':    { 'depo-merkez': 18, 'arac-001': 4, 'bayi-kadikoy': 3 },
  'FLT-CRB-10':   { 'depo-merkez': 22, 'arac-001': 5, 'bayi-kadikoy': 4 },
  'FLT-MBR-50':   { 'depo-merkez': 10, 'arac-001': 2, 'bayi-kadikoy': 1 },
  'PMP-MOT-12V':  { 'depo-merkez': 6,  'arac-001': 1 },
  'ELK-PSU-12V':  { 'depo-merkez': 8,  'arac-001': 1 },
  'SNS-FLOW-G34': { 'depo-merkez': 7,  'arac-001': 2 },
  'PMP-VIT-DC':   { 'depo-merkez': 4,  'arac-001': 1 },
};

// Device items with warranty and maintenance info
function deviceItems() {
  const now = new Date('2026-06-07');
  return DEMO_DEVICES.map((d, i) => {
    const installed = new Date(now);
    installed.setMonth(installed.getMonth() - (6 + i * 3)); // staggered install dates
    const wStart = new Date(installed);
    const wEnd   = new Date(installed);
    wEnd.setMonth(wEnd.getMonth() + 24);
    return {
      device_id: d.id,
      serial_number: `SMT-2024-${String(i + 1).padStart(3, '0')}`,
      customer_name: d.customer,
      customer_address: d.addr,
      installed_at: installed.toISOString(),
      warranty_start: wStart.toISOString().split('T')[0],
      warranty_end:   wEnd.toISOString().split('T')[0],
    };
  });
}

// Maintenance records for demo devices
function maintenanceRecords(now) {
  return [
    // Completed past maintenance
    { deviceIndex: 0, type: 'filter_change', status: 'completed', scheduled_days: -120, completed_days: -118, technician: 'Murat Yılmaz', notes: 'UV + Karbon filtre değiştirildi', cost: 450 },
    { deviceIndex: 1, type: 'filter_change', status: 'completed', scheduled_days: -90,  completed_days: -88,  technician: 'Murat Yılmaz', notes: 'Membran ve karbon filtre değiştirildi', cost: 620 },
    { deviceIndex: 2, type: 'unplanned',     status: 'completed', scheduled_days: -60,  completed_days: -59,  technician: 'Ahmet Kaya',   notes: 'Flow sensörü değiştirildi — tıkanma', cost: 280 },
    // Upcoming scheduled
    { deviceIndex: 0, type: 'filter_change', status: 'scheduled', scheduled_days: 12,  technician: 'Murat Yılmaz', notes: 'Periyodik filtre değişimi (6 aylık)' },
    { deviceIndex: 3, type: 'filter_change', status: 'scheduled', scheduled_days: 5,   technician: 'Ahmet Kaya',   notes: '3 aylık periyodik bakım' },
    { deviceIndex: 4, type: 'filter_change', status: 'scheduled', scheduled_days: -3,  technician: 'Murat Yılmaz', notes: 'Gecikmiş filtre değişimi — ACELE' },
    { deviceIndex: 5, type: 'scheduled',     status: 'scheduled', scheduled_days: 25,  technician: 'Ahmet Kaya',   notes: 'Debi kalibrasyonu' },
    { deviceIndex: 6, type: 'filter_change', status: 'scheduled', scheduled_days: 45,  technician: 'Murat Yılmaz', notes: '6 aylık filtre değişimi' },
    { deviceIndex: 7, type: 'scheduled',     status: 'scheduled', scheduled_days: 8,   technician: 'Ahmet Kaya',   notes: 'Vitamin pompası kontrolü' },
  ].map((m) => {
    const d = new Date(now);
    d.setDate(d.getDate() + m.scheduled_days);
    const cd = m.completed_days != null ? new Date(now) : null;
    if (cd) cd.setDate(cd.getDate() + m.completed_days);
    return { ...m, scheduled_at: d.toISOString().split('T')[0], completed_at: cd?.toISOString() || null };
  });
}

async function runSeed() {
  const client = await pool.connect();
  try {
    // ── Apply inventory schema migration ──────────────────────────────
    const migrationPath = path.join(__dirname, 'migrations', '002_inventory.sql');
    if (fs.existsSync(migrationPath)) {
      const sql = fs.readFileSync(migrationPath, 'utf8');
      await client.query(sql);
    }

    // ── Create transfer sequence if needed ────────────────────────────
    await client.query("CREATE SEQUENCE IF NOT EXISTS transfer_seq START 1");

    // ── Admin kullanıcısı ─────────────────────────────────────────────
    const userCount = await client.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCount.rows[0].count) === 0) {
      const email    = process.env.ADMIN_EMAIL    || 'admin@somatek.local';
      const password = process.env.ADMIN_PASSWORD;
      if (!password) {
        throw new Error('ADMIN_PASSWORD tanımlı değil — .env dosyasından ayarlayın (.env.example örneğine bakın)');
      }
      const hash = await bcrypt.hash(password, 12);
      await client.query(
        "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin')",
        [email, hash]
      );
      logger.info({ email }, 'Varsayılan admin kullanıcısı oluşturuldu');
    }

    // ── Demo cihazlar ─────────────────────────────────────────────────
    for (const device of DEMO_DEVICES) {
      const existing = await client.query('SELECT 1 FROM devices WHERE device_id=$1', [device.id]);
      if (!existing.rows.length) {
        await client.query(
          `INSERT INTO devices (device_id, name, location, config) VALUES ($1, $2, $3, $4::jsonb)`,
          [device.id, device.name, device.location, JSON.stringify(DEFAULT_CONFIG)]
        );
        logger.info({ deviceId: device.id }, 'Demo cihaz oluşturuldu');
      }
      await client.query(
        `UPDATE devices SET config = $1::jsonb || config WHERE device_id = $2 AND NOT (config ? 'active')`,
        [JSON.stringify({ active: true, maintenance: false, fill_enabled: true, allow_19L: true, allow_5L: true }), device.id]
      );
      await client.query(
        `INSERT INTO device_credits (device_id, balance_liters) VALUES ($1, 100)
         ON CONFLICT (device_id) DO UPDATE SET balance_liters = GREATEST(device_credits.balance_liters, 100), updated_at = NOW()`,
        [device.id]
      );
    }

    // ── Locations ─────────────────────────────────────────────────────
    for (const loc of LOCATIONS) {
      await client.query(
        `INSERT INTO locations (code, name, type, address, contact_name, contact_phone)
         VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (code) DO NOTHING`,
        [loc.code, loc.name, loc.type, loc.address, loc.contact_name, loc.contact_phone]
      );
    }

    // ── Products ──────────────────────────────────────────────────────
    for (const p of PRODUCTS) {
      await client.query(
        `INSERT INTO products (sku, name, category, unit, is_serialized, warranty_months, maintenance_interval_days, min_stock_level)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (sku) DO NOTHING`,
        [p.sku, p.name, p.category, p.unit, p.is_serialized, p.warranty_months, p.maintenance_interval_days, p.min_stock_level]
      );
    }

    // ── Initial stock ─────────────────────────────────────────────────
    for (const [sku, stockMap] of Object.entries(INITIAL_STOCK)) {
      const prodRow = await client.query('SELECT id FROM products WHERE sku=$1', [sku]);
      if (!prodRow.rows.length) continue;
      const productId = prodRow.rows[0].id;
      for (const [locCode, qty] of Object.entries(stockMap)) {
        const locRow = await client.query('SELECT id FROM locations WHERE code=$1', [locCode]);
        if (!locRow.rows.length) continue;
        const locationId = locRow.rows[0].id;
        await client.query(
          `INSERT INTO inventory_stock (product_id, location_id, quantity) VALUES ($1,$2,$3)
           ON CONFLICT (product_id, location_id) DO NOTHING`,
          [productId, locationId, qty]
        );
      }
    }

    // ── Inventory items for demo devices ──────────────────────────────
    const deviceProduct = await client.query("SELECT id FROM products WHERE sku='SMT-DEV-19L'");
    if (deviceProduct.rows.length) {
      const productId = deviceProduct.rows[0].id;
      for (const item of deviceItems()) {
        const exists = await client.query('SELECT 1 FROM inventory_items WHERE serial_number=$1', [item.serial_number]);
        if (!exists.rows.length) {
          await client.query(
            `INSERT INTO inventory_items
               (product_id, serial_number, status, device_id, customer_name, customer_address,
                installed_at, warranty_start, warranty_end)
             VALUES ($1,$2,'deployed',$3,$4,$5,$6,$7,$8)`,
            [productId, item.serial_number, item.device_id, item.customer_name,
             item.customer_address, item.installed_at, item.warranty_start, item.warranty_end]
          );
        }
      }
    }

    // ── Maintenance records ───────────────────────────────────────────
    const now = new Date('2026-06-07');
    for (const m of maintenanceRecords(now)) {
      const deviceId = DEMO_DEVICES[m.deviceIndex].id;
      const itemRow  = await client.query('SELECT id FROM inventory_items WHERE device_id=$1', [deviceId]);
      if (!itemRow.rows.length) continue;
      const itemId = itemRow.rows[0].id;
      // Only insert if no existing record of same type+scheduled_at for this item
      const exists = await client.query(
        'SELECT 1 FROM maintenance_records WHERE inventory_item_id=$1 AND scheduled_at=$2 AND type=$3',
        [itemId, m.scheduled_at, m.type]
      );
      if (!exists.rows.length) {
        await client.query(
          `INSERT INTO maintenance_records (inventory_item_id, type, status, scheduled_at, completed_at, technician_name, notes, cost_tl)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [itemId, m.type, m.status, m.scheduled_at, m.completed_at, m.technician, m.notes, m.cost || null]
        );
      }
    }

    logger.info('Seed tamamlandı — 8 demo cihaz + 3 lokasyon + 8 ürün + envanter verileri');
  } finally {
    client.release();
  }
}

module.exports = { runSeed };
