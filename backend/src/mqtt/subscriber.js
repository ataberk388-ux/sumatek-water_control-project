const { pool } = require('../config/db');
const logger = require('../config/logger');
const { broadcast } = require('../websocket/wsServer');
const { cmdValveMain } = require('./publisher');
const anomalyDetector = require('../services/anomalyDetector');

const openMotorSessions = new Map();
const openWaterEntries = new Map();

async function handleMessage(topic, data) {
  const parts = topic.split('/');
  if (parts.length < 4 || parts[0] !== 'somatek') return;

  const deviceId = parts[1];
  const category = parts[2];
  const sub = parts[3];

  await updateDeviceLastSeen(deviceId);
  broadcast({ type: 'telemetry', device_id: deviceId, topic, payload: data });

  if (category === 'telemetry') {
    if (sub === 'flow') await handleFlow(deviceId, data);
    else if (sub === 'level') await handleLevel(deviceId, data);
    else if (sub === 'motor') await handleMotor(deviceId, data);
    else if (sub === 'leak') await handleLeak(deviceId, data);
    else if (sub === 'water_entry') await handleWaterEntry(deviceId, data);
    else if (sub === 'fill_session') await handleFillSession(deviceId, data);
    else if (sub === 'dosage') await handleDosage(deviceId, data);
  } else if (category === 'status' && sub === 'heartbeat') {
    await handleHeartbeat(deviceId, data);
  }
}

async function updateDeviceLastSeen(deviceId) {
  await pool.query(
    `INSERT INTO devices (device_id, last_seen) VALUES ($1, NOW())
     ON CONFLICT (device_id) DO UPDATE SET last_seen = NOW()`,
    [deviceId]
  );
}

async function handleFlow(deviceId, data) {
  await pool.query(
    'INSERT INTO telemetry_flow (device_id, liters, pulses, recorded_at) VALUES ($1, $2, $3, $4)',
    [deviceId, data.liters, data.pulses, data.ts || new Date()]
  );
}

async function handleLevel(deviceId, data) {
  await pool.query(
    'INSERT INTO telemetry_level (device_id, level_pct, level_cm, recorded_at) VALUES ($1, $2, $3, $4)',
    [deviceId, data.percent, data.cm, data.ts || new Date()]
  );
}

async function handleMotor(deviceId, data) {
  if (data.state === 'running' && !openMotorSessions.has(deviceId)) {
    const result = await pool.query(
      'INSERT INTO motor_sessions (device_id, started_at) VALUES ($1, $2) RETURNING id',
      [deviceId, data.ts || new Date()]
    );
    const levelRow = await pool.query(
      'SELECT level_pct FROM telemetry_level WHERE device_id=$1 ORDER BY recorded_at DESC LIMIT 1',
      [deviceId]
    );
    openMotorSessions.set(deviceId, {
      id: result.rows[0].id,
      levelBefore: levelRow.rows[0]?.level_pct ?? null,
    });
  } else if (data.state === 'idle' && openMotorSessions.has(deviceId)) {
    const session = openMotorSessions.get(deviceId);
    openMotorSessions.delete(deviceId);

    const levelRow = await pool.query(
      'SELECT level_pct FROM telemetry_level WHERE device_id=$1 ORDER BY recorded_at DESC LIMIT 1',
      [deviceId]
    );
    const levelAfter = levelRow.rows[0]?.level_pct ?? null;
    const endedAt = data.ts || new Date();

    const updated = await pool.query(
      `UPDATE motor_sessions SET ended_at=$1, level_after=$2, level_before=$3,
       runtime_s=EXTRACT(EPOCH FROM ($1::timestamptz - started_at))::int
       WHERE id=$4 RETURNING *`,
      [endedAt, levelAfter, session.levelBefore, session.id]
    );

    const motorSession = updated.rows[0];
    const deviceRow = await pool.query('SELECT config FROM devices WHERE device_id=$1', [deviceId]);
    const config = deviceRow.rows[0]?.config || {};

    const anomaly = anomalyDetector.detect(motorSession, config);
    if (anomaly) {
      await pool.query(
        'UPDATE motor_sessions SET anomaly=$1 WHERE id=$2',
        [anomaly, session.id]
      );
      const alertMsg = `Motor anomalisi tespit edildi: ${anomaly} (${motorSession.runtime_s}s)`;
      const alertRow = await pool.query(
        `INSERT INTO alerts (device_id, type, severity, message, payload)
         VALUES ($1, 'motor_anomaly', 'warning', $2, $3) RETURNING *`,
        [deviceId, alertMsg, JSON.stringify(motorSession)]
      );
      broadcast({ type: 'alert', device_id: deviceId, payload: alertRow.rows[0] });
      logger.warn({ deviceId, anomaly }, alertMsg);
    }
  }
}

async function handleLeak(deviceId, data) {
  if (!data.detected) return;

  await pool.query(
    `INSERT INTO leak_events (device_id, sensor_id, detected_at)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [deviceId, data.sensor_id, data.ts || new Date()]
  );

  // Close main supply valve immediately
  cmdValveMain(deviceId, 'close');

  await pool.query(
    `INSERT INTO leak_events (device_id, sensor_id, detected_at, valve_closed)
     VALUES ($1, $2, $3, true)`,
    [deviceId, data.sensor_id, data.ts || new Date()]
  );

  const alertRow = await pool.query(
    `INSERT INTO alerts (device_id, type, severity, message, payload)
     VALUES ($1, 'leak', 'critical', $2, $3) RETURNING *`,
    [deviceId, `Su kaçağı tespit edildi: ${data.sensor_id}. Ana vana kapatıldı.`, JSON.stringify(data)]
  );
  broadcast({ type: 'alert', device_id: deviceId, payload: alertRow.rows[0] });
  logger.error({ deviceId, sensor: data.sensor_id }, 'LEAK DETECTED — main valve closed');
}

async function handleWaterEntry(deviceId, data) {
  if (data.liters === 0 && !openWaterEntries.has(deviceId)) {
    const result = await pool.query(
      'INSERT INTO water_entries (device_id, started_at) VALUES ($1, $2) RETURNING id',
      [deviceId, data.started_at || data.ts || new Date()]
    );
    openWaterEntries.set(deviceId, result.rows[0].id);
  } else if (data.ended && openWaterEntries.has(deviceId)) {
    const entryId = openWaterEntries.get(deviceId);
    openWaterEntries.delete(deviceId);
    await pool.query(
      'UPDATE water_entries SET ended_at=$1, total_liters=$2 WHERE id=$3',
      [data.ts || new Date(), data.liters, entryId]
    );
  }
}

async function handleFillSession(deviceId, data) {
  if (data.complete) {
    await pool.query(
      `UPDATE fill_sessions SET dispensed_liters=$1, completed_at=$2, status='complete'
       WHERE id=$3`,
      [data.liters_dispensed, data.ts || new Date(), data.session_id]
    );

    // Auto-dosage after fill
    const deviceRow = await pool.query('SELECT config FROM devices WHERE device_id=$1', [deviceId]);
    const config = deviceRow.rows[0]?.config || {};
    const doseVolumesMl = (data.liters_dispensed || 0) * (config.dosage_ml_per_liter || 0.5);
    if (doseVolumesMl > 0) {
      const { cmdDosage } = require('./publisher');
      cmdDosage(deviceId, 'vitamin', doseVolumesMl);
    }
  } else {
    // Progress update — broadcast only
    broadcast({ type: 'fill_update', device_id: deviceId, payload: data });
  }
}

async function handleDosage(deviceId, data) {
  await pool.query(
    `INSERT INTO dosage_logs (device_id, pump_name, ml_dispensed, triggered_by, dispensed_at)
     VALUES ($1, $2, $3, 'auto', $4)`,
    [deviceId, data.pump, data.ml_dispensed, data.ts || new Date()]
  );
}

async function handleHeartbeat(deviceId, data) {
  await pool.query(
    `UPDATE devices SET firmware_version=$1, last_seen=NOW() WHERE device_id=$2`,
    [data.firmware_version || null, deviceId]
  );
}

module.exports = { handleMessage };
