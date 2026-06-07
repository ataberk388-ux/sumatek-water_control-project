-- Somatek Inventory & Device Registry Schema
-- Idempotent: all CREATE TABLE IF NOT EXISTS

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Lokasyonlar (Depo / Araç / Bayi) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS locations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code         VARCHAR(60) UNIQUE NOT NULL,
  name         VARCHAR(200) NOT NULL,
  type         VARCHAR(30) NOT NULL DEFAULT 'depot'
                  CHECK (type IN ('depot','vehicle','dealer','field')),
  address      TEXT,
  contact_name VARCHAR(100),
  contact_phone VARCHAR(50),
  active       BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Ürün kataloğu ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id                         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku                        VARCHAR(100) UNIQUE NOT NULL,
  name                       VARCHAR(200) NOT NULL,
  category                   VARCHAR(100),
  unit                       VARCHAR(20) DEFAULT 'adet',
  is_serialized              BOOLEAN DEFAULT FALSE,
  warranty_months            INTEGER DEFAULT 0,
  maintenance_interval_days  INTEGER DEFAULT 0,
  min_stock_level            INTEGER DEFAULT 0,
  created_at                 TIMESTAMPTZ DEFAULT NOW()
);

-- ── Seri numaralı bireysel kalemler ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      UUID NOT NULL REFERENCES products(id),
  serial_number   VARCHAR(200) UNIQUE NOT NULL,
  status          VARCHAR(30) DEFAULT 'in_stock'
                      CHECK (status IN ('in_stock','deployed','maintenance','retired')),
  location_id     UUID REFERENCES locations(id),
  device_id       VARCHAR(64) REFERENCES devices(device_id),
  customer_name   VARCHAR(200),
  customer_address TEXT,
  installed_at    TIMESTAMPTZ,
  warranty_start  DATE,
  warranty_end    DATE,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ── Toplu stok (seri numarasız ürünler) ──────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_stock (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  UUID NOT NULL REFERENCES products(id),
  location_id UUID NOT NULL REFERENCES locations(id),
  quantity    NUMERIC DEFAULT 0,
  UNIQUE (product_id, location_id)
);

-- ── Transfer fişleri ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS inventory_transfers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_no       VARCHAR(60) UNIQUE NOT NULL,
  from_location_id  UUID REFERENCES locations(id),
  to_location_id    UUID REFERENCES locations(id),
  status            VARCHAR(30) DEFAULT 'pending'
                        CHECK (status IN ('pending','in_transit','completed','cancelled')),
  notes             TEXT,
  created_by        VARCHAR(100),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  completed_at      TIMESTAMPTZ
);

-- ── Transfer fiş kalemleri ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transfer_items (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id         UUID NOT NULL REFERENCES inventory_transfers(id) ON DELETE CASCADE,
  product_id          UUID NOT NULL REFERENCES products(id),
  inventory_item_id   UUID REFERENCES inventory_items(id),
  quantity            NUMERIC DEFAULT 1,
  unit_note           TEXT
);

-- ── Bakım kayıtları ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS maintenance_records (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_item_id  UUID NOT NULL REFERENCES inventory_items(id),
  type               VARCHAR(30) DEFAULT 'scheduled'
                         CHECK (type IN ('scheduled','unplanned','installation','removal','filter_change')),
  status             VARCHAR(30) DEFAULT 'scheduled'
                         CHECK (status IN ('scheduled','in_progress','completed','cancelled')),
  scheduled_at       DATE,
  completed_at       TIMESTAMPTZ,
  technician_name    VARCHAR(100),
  notes              TEXT,
  cost_tl            NUMERIC(10,2),
  created_at         TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_inv_items_device   ON inventory_items(device_id);
CREATE INDEX IF NOT EXISTS idx_inv_items_status   ON inventory_items(status);
CREATE INDEX IF NOT EXISTS idx_inv_items_location ON inventory_items(location_id);
CREATE INDEX IF NOT EXISTS idx_stock_location     ON inventory_stock(location_id);
CREATE INDEX IF NOT EXISTS idx_transfers_status   ON inventory_transfers(status);
CREATE INDEX IF NOT EXISTS idx_maint_item         ON maintenance_records(inventory_item_id);
CREATE INDEX IF NOT EXISTS idx_maint_scheduled    ON maintenance_records(scheduled_at);
