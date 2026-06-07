-- Somatek Initial Schema
-- Run: psql -U somatek -d somatek -f 001_initial.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Devices
CREATE TABLE IF NOT EXISTS devices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) UNIQUE NOT NULL,
    name            VARCHAR(128),
    location        VARCHAR(256),
    firmware_version VARCHAR(32),
    last_seen       TIMESTAMPTZ,
    config          JSONB DEFAULT '{
        "motor_min_runtime_s": 30,
        "motor_max_runtime_s": 900,
        "fill_timeout_s": 120,
        "flow_calibration_ml_per_pulse": 2.25,
        "dosage_ml_per_liter": 0.5,
        "dosage_pump_flow_ml_per_s": 1.0,
        "tank_height_cm": 100,
        "tank_capacity_liters": 200
    }'::jsonb,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Users (operator accounts)
CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(256) UNIQUE NOT NULL,
    password_hash   VARCHAR(256) NOT NULL,
    role            VARCHAR(32) DEFAULT 'operator',
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Flow telemetry (partitioned by month)
CREATE TABLE IF NOT EXISTS telemetry_flow (
    id              BIGSERIAL,
    device_id       VARCHAR(64) NOT NULL,
    liters          NUMERIC(10,4),
    pulses          INTEGER,
    recorded_at     TIMESTAMPTZ NOT NULL
) PARTITION BY RANGE (recorded_at);

CREATE TABLE IF NOT EXISTS telemetry_flow_2026_06
    PARTITION OF telemetry_flow
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

CREATE TABLE IF NOT EXISTS telemetry_flow_2026_07
    PARTITION OF telemetry_flow
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');

CREATE TABLE IF NOT EXISTS telemetry_flow_default
    PARTITION OF telemetry_flow DEFAULT;

-- Level telemetry (partitioned by month)
CREATE TABLE IF NOT EXISTS telemetry_level (
    id              BIGSERIAL,
    device_id       VARCHAR(64) NOT NULL,
    level_pct       NUMERIC(5,2),
    level_cm        NUMERIC(7,2),
    recorded_at     TIMESTAMPTZ NOT NULL
) PARTITION BY RANGE (recorded_at);

CREATE TABLE IF NOT EXISTS telemetry_level_2026_06
    PARTITION OF telemetry_level
    FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');

CREATE TABLE IF NOT EXISTS telemetry_level_2026_07
    PARTITION OF telemetry_level
    FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');

CREATE TABLE IF NOT EXISTS telemetry_level_default
    PARTITION OF telemetry_level DEFAULT;

-- Water entry events (when mains supply flows in)
CREATE TABLE IF NOT EXISTS water_entries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    started_at      TIMESTAMPTZ NOT NULL,
    ended_at        TIMESTAMPTZ,
    total_liters    NUMERIC(10,4)
);

-- Motor sessions (each ON→OFF cycle)
CREATE TABLE IF NOT EXISTS motor_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    started_at      TIMESTAMPTZ NOT NULL,
    ended_at        TIMESTAMPTZ,
    runtime_s       INTEGER,
    level_before    NUMERIC(5,2),
    level_after     NUMERIC(5,2),
    anomaly         VARCHAR(64),   -- NULL | too_short | too_long | no_fill | slow_fill
    notes           TEXT
);

-- Fill sessions (each dispensing event)
CREATE TABLE IF NOT EXISTS fill_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    payment_id      UUID,
    container_type  VARCHAR(16) NOT NULL,  -- 19L | 5L
    requested_liters NUMERIC(8,4),
    dispensed_liters NUMERIC(8,4),
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    status          VARCHAR(32) DEFAULT 'pending'  -- pending|running|complete|cancelled|error
);

-- Leak events
CREATE TABLE IF NOT EXISTS leak_events (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    sensor_id       VARCHAR(64),
    detected_at     TIMESTAMPTZ NOT NULL,
    resolved_at     TIMESTAMPTZ,
    valve_closed    BOOLEAN DEFAULT FALSE,
    acknowledged    BOOLEAN DEFAULT FALSE
);

-- Dosage logs
CREATE TABLE IF NOT EXISTS dosage_logs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    pump_name       VARCHAR(64),
    ml_dispensed    NUMERIC(8,4),
    triggered_by    VARCHAR(32),   -- auto | manual | fill_session
    dispensed_at    TIMESTAMPTZ NOT NULL
);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    amount_tl       NUMERIC(10,2),
    credits_liters  NUMERIC(8,4),
    provider        VARCHAR(32),   -- iyzico | paytr
    provider_ref    VARCHAR(128),
    qr_token        VARCHAR(256) UNIQUE,
    qr_expires_at   TIMESTAMPTZ,
    status          VARCHAR(32) DEFAULT 'pending',  -- pending|paid|used|expired
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    paid_at         TIMESTAMPTZ
);

-- Device credit balances
CREATE TABLE IF NOT EXISTS device_credits (
    device_id       VARCHAR(64) PRIMARY KEY,
    balance_liters  NUMERIC(10,4) DEFAULT 0,
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Alerts
CREATE TABLE IF NOT EXISTS alerts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64) NOT NULL,
    type            VARCHAR(64),   -- leak | motor_anomaly | low_level | ota_fail
    severity        VARCHAR(16),   -- info | warning | critical
    message         TEXT,
    payload         JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    acknowledged_at TIMESTAMPTZ,
    acknowledged_by VARCHAR(128)
);

-- Ads
CREATE TABLE IF NOT EXISTS ads (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id       VARCHAR(64),   -- NULL = all devices
    title           VARCHAR(256),
    media_url       VARCHAR(512),
    media_type      VARCHAR(16),   -- image | video
    duration_s      INTEGER DEFAULT 10,
    active          BOOLEAN DEFAULT TRUE,
    schedule_start  TIMESTAMPTZ,
    schedule_end    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_telemetry_flow_device ON telemetry_flow (device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_telemetry_level_device ON telemetry_level (device_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_motor_sessions_device ON motor_sessions (device_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_fill_sessions_device ON fill_sessions (device_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_fill_sessions_status ON fill_sessions (status);
CREATE INDEX IF NOT EXISTS idx_leak_events_device ON leak_events (device_id, detected_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_device ON alerts (device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_token ON payments (qr_token);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);
CREATE INDEX IF NOT EXISTS idx_water_entries_device ON water_entries (device_id, started_at DESC);
