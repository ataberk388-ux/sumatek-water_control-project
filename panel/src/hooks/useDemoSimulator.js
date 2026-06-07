import { useEffect, useRef } from 'react';
import { useDeviceStore } from '../store/deviceStore';

const DEVICE_ID = 'device_001';
const OTHER_DEVICES = [
  'device_002', 'device_003', 'device_004',
  'device_005', 'device_006', 'device_007', 'device_008',
];
const TICK = 2000;

const ALERT_POOL = [
  { type: 'fill_complete',  severity: 'info',     message: '19 L Damacana dolumu başarıyla tamamlandı.' },
  { type: 'fill_complete',  severity: 'info',     message: '5 L Bidon dolumu başarıyla tamamlandı.' },
  { type: 'motor_anomaly',  severity: 'warning',  message: 'Motor beklenen süreden %38 uzun çalıştı. Dolum anomalisi tespit edildi.' },
  { type: 'motor_anomaly',  severity: 'warning',  message: 'Kısa motor çalışma tespiti. Depo tam dolmamış olabilir.' },
  { type: 'vitamin_dosage', severity: 'info',     message: 'D3 ve B12 vitamini dozajı tamamlandı. Toplam 5.5 mL katkı eklendi.' },
  { type: 'payment',        severity: 'info',     message: 'QR ödeme alındı: 25 TL → 25 L kredi cihaza yüklendi.' },
  { type: 'system',         severity: 'info',     message: 'Sistem sağlık kontrolü başarıyla tamamlandı. Tüm sensörler normal.' },
  { type: 'water_entry',    severity: 'info',     message: 'Şebeke suyu girişi tespit edildi. Su kalitesi: Normal.' },
  { type: 'vitamin_dosage', severity: 'info',     message: 'Günlük D vitamini dozajı tamamlandı. 3.5 mL eklendi.' },
  { type: 'payment',        severity: 'info',     message: 'QR ödeme alındı: 50 TL → 50 L kredi cihaza yüklendi.' },
];

let _id = 500;

const store = () => useDeviceStore.getState();

function tm(sub, payload) {
  store().handleWsMessage({
    type: 'telemetry',
    device_id: DEVICE_ID,
    topic: `somatek/${DEVICE_ID}/${sub}`,
    payload,
  });
}

function pushAlert(tpl, overrideMsg) {
  store().handleWsMessage({
    type: 'alert',
    payload: {
      id: ++_id,
      device_id: DEVICE_ID,
      created_at: new Date().toISOString(),
      acknowledged_at: null,
      ...tpl,
      ...(overrideMsg ? { message: overrideMsg } : {}),
    },
  });
}

// Her cihaz için sabit başlangıç TDS/pH (bazı cihazlar yüksek TDS ile başlar)
const DEVICE_WQ_SEED = {
  device_002: { tds: 18 + Math.random() * 10, ph: 6.9 + Math.random() * 0.3 },
  device_003: { tds: 55 + Math.random() * 20, ph: 7.3 + Math.random() * 0.3 },  // biraz yüksek TDS
  device_004: { tds: 28 + Math.random() * 15, ph: 7.0 + Math.random() * 0.2 },
  device_005: { tds: 75 + Math.random() * 30, ph: 6.4 + Math.random() * 0.3 },  // yüksek TDS, asidik
  device_006: { tds: 32 + Math.random() * 12, ph: 6.8 + Math.random() * 0.3 },
  device_007: { tds: 42 + Math.random() * 18, ph: 7.1 + Math.random() * 0.2 },
  device_008: { tds: 20 + Math.random() * 10, ph: 6.9 + Math.random() * 0.2 },
};

export function useDemoSimulator() {
  const ref = useRef({
    level: 22 + Math.random() * 12,  // 22-34% — motor kısa sürede devreye girsin
    motor: false,
    motorT: 0,
    flow: 2.48,
    fill: null,
    tick: 0,
    nextAlert: 90 + Math.floor(Math.random() * 60),
    nextFill: 18 + Math.floor(Math.random() * 12),
    pendingAnomaly: null,
    tds: 28 + Math.random() * 15,
    ph: 6.8 + Math.random() * 0.4,
  });

  useEffect(() => {
    const s = ref.current;

    // Seed sparkline history
    const seedLevel = s.level;
    for (let i = 20; i >= 1; i--) {
      const historicLevel = Math.max(5, Math.min(95, seedLevel - i * 0.8 + (Math.random() - 0.4) * 6));
      store().handleWsMessage({
        type: 'telemetry',
        device_id: DEVICE_ID,
        topic: `somatek/${DEVICE_ID}/level`,
        payload: { percent: parseFloat(historicLevel.toFixed(1)), cm: 50 },
      });
    }

    pushAll(s);

    // Başlangıç water quality — cihaz 1
    tm('water_quality', { tds: parseFloat(s.tds.toFixed(1)), ph: parseFloat(s.ph.toFixed(2)), temp: parseFloat((20 + Math.random() * 3).toFixed(1)) });

    // İlk 2 anlamlı uyarı
    setTimeout(() => pushAlert(ALERT_POOL[2]), 3000);
    setTimeout(() => pushAlert(ALERT_POOL[0]), 7000);

    // Diğer cihazlar seed
    OTHER_DEVICES.forEach((id) => {
      const lvl = 25 + Math.random() * 55;
      for (let i = 8; i >= 1; i--) {
        const h = Math.max(5, Math.min(95, lvl - i * 0.8 + (Math.random() - 0.5) * 6));
        store().handleWsMessage({
          type: 'telemetry', device_id: id,
          topic: `somatek/${id}/level`,
          payload: { percent: parseFloat(h.toFixed(1)), cm: Math.round((1 - h / 100) * 100) },
        });
      }
      store().handleWsMessage({
        type: 'telemetry', device_id: id,
        topic: `somatek/${id}/level`,
        payload: { percent: parseFloat(lvl.toFixed(1)), cm: Math.round((1 - lvl / 100) * 100) },
      });
      // Gerçekçi son oturum süresi seed'le (120-720 saniye arası)
      store().handleWsMessage({
        type: 'telemetry', device_id: id,
        topic: `somatek/${id}/motor`,
        payload: { state: 'idle', runtime_s: 120 + Math.floor(Math.random() * 600) },
      });
      // Başlangıç water quality — diğer cihazlar
      const wq = DEVICE_WQ_SEED[id] || { tds: 30 + Math.random() * 20, ph: 6.8 + Math.random() * 0.4 };
      store().handleWsMessage({
        type: 'telemetry', device_id: id,
        topic: `somatek/${id}/water_quality`,
        payload: { tds: parseFloat(wq.tds.toFixed(1)), ph: parseFloat(wq.ph.toFixed(2)), temp: parseFloat((20 + Math.random() * 3).toFixed(1)) },
      });
    });

    const iv = setInterval(() => step(ref.current), TICK);

    // Diğer cihazlar drift (her 8 saniyede bir — seviye + motor + water quality + vitamin)
    const otherWq     = {};
    const otherMotor  = {};
    const vitaminTick = {};
    OTHER_DEVICES.forEach((id) => {
      const seed = DEVICE_WQ_SEED[id] || { tds: 30, ph: 7.0 };
      otherWq[id]     = { tds: seed.tds, ph: seed.ph };
      otherMotor[id]  = { running: false, motorT: 0 };
      vitaminTick[id] = Math.floor(Math.random() * 12); // stagger başlangıç
    });

    const ivOther = setInterval(() => {
      OTHER_DEVICES.forEach((id) => {
        const m   = otherMotor[id];
        const cur = store().liveData[id]?.level ?? 50;

        // Motor kontrol — seviye < 28 ise çalıştır, >= 90 ise durdur
        if (!m.running && cur < 28) {
          m.running = true; m.motorT = 0;
          store().handleWsMessage({
            type: 'telemetry', device_id: id,
            topic: `somatek/${id}/motor`,
            payload: { state: 'running', runtime_s: 0 },
          });
        }
        if (m.running && cur >= 90) {
          m.running = false;
          store().handleWsMessage({
            type: 'telemetry', device_id: id,
            topic: `somatek/${id}/motor`,
            payload: { state: 'idle', runtime_s: Math.round(m.motorT) },
          });
          m.motorT = 0;
        }
        if (m.running) m.motorT += 8;

        // Seviye drift — motor çalışıyorsa yukarı, değilse yavaş tüketim
        const drift = m.running
          ? (0.25 + Math.random() * 0.3)
          : (Math.random() - 0.54) * 0.8;
        const next = Math.max(5, Math.min(96, cur + drift));
        store().handleWsMessage({
          type: 'telemetry', device_id: id,
          topic: `somatek/${id}/level`,
          payload: { percent: parseFloat(next.toFixed(1)), cm: Math.round((1 - next / 100) * 100) },
        });

        // Water quality drift
        const wq = otherWq[id];
        wq.tds = Math.max(8, Math.min(130, wq.tds + (Math.random() - 0.49) * 1.2));
        wq.ph  = Math.max(6.1, Math.min(8.1, wq.ph  + (Math.random() - 0.5) * 0.04));
        store().handleWsMessage({
          type: 'telemetry', device_id: id,
          topic: `somatek/${id}/water_quality`,
          payload: { tds: parseFloat(wq.tds.toFixed(1)), ph: parseFloat(wq.ph.toFixed(2)), temp: parseFloat((20 + Math.random() * 3).toFixed(1)) },
        });

        // Vitamin dozaj simülasyonu — her ~96 saniyede bir rastgele
        vitaminTick[id] = (vitaminTick[id] || 0) + 1;
        if (vitaminTick[id] % 12 === 0) {
          const types = ['D3', 'B12', 'Mg'].slice(0, 1 + Math.floor(Math.random() * 2));
          store().handleWsMessage({
            type: 'telemetry', device_id: id,
            topic: `somatek/${id}/vitamin`,
            payload: { active: true, types, lastDoseAt: new Date().toISOString() },
          });
          setTimeout(() => {
            store().handleWsMessage({
              type: 'telemetry', device_id: id,
              topic: `somatek/${id}/vitamin`,
              payload: { active: false, types, lastDoseAt: new Date().toISOString() },
            });
          }, 6000);
        }
      });
    }, 8000);

    return () => { clearInterval(iv); clearInterval(ivOther); };
  }, []);
}

function pushAll(s) {
  tm('level', { percent: parseFloat(s.level.toFixed(1)), cm: Math.round((1 - s.level / 100) * 120) });
  tm('motor', { state: s.motor ? 'running' : 'idle', runtime_s: Math.round(s.motorT) });
  tm('flow',  { liters: parseFloat(s.flow.toFixed(3)) });
}

function step(s) {
  s.tick++;
  s.nextAlert--;
  s.nextFill--;

  if (!s.motor && s.level < 30) {
    s.motor = true;
    s.motorT = 0;
    s.pendingAnomaly = Math.random() < 0.12 ? (Math.random() > 0.5 ? 'too_long' : 'too_short') : null;
    pushAlert(
      { type: 'low_level', severity: 'critical' },
      `Depo kritik düzeye düştü (%${s.level.toFixed(0)}). Arıtma motoru devreye alındı.`
    );
  }

  if (s.motor && s.pendingAnomaly === 'too_short' && s.motorT > 40 + Math.random() * 40) {
    const runtime = Math.round(s.motorT);
    s.motor = false; s.motorT = 0; s.flow = 0; s.pendingAnomaly = null;
    tm('motor', { state: 'idle', runtime_s: runtime, anomaly: 'too_short' });
    pushAlert({ type: 'motor_anomaly', severity: 'warning' },
      `Kısa motor çalışma tespiti (${runtime}s). Depo tam dolmamış olabilir.`);
  }

  if (s.motor && s.level >= 93) {
    const runtime = Math.round(s.motorT);
    const anomaly = s.pendingAnomaly === 'too_long' ? 'too_long' : null;
    s.motor = false; s.motorT = 0; s.flow = 0; s.pendingAnomaly = null;
    tm('motor', { state: 'idle', runtime_s: runtime, anomaly });
    if (anomaly) {
      pushAlert({ type: 'motor_anomaly', severity: 'warning' },
        `Motor beklenen süreden %38 uzun çalıştı (${runtime}s). Dolum anomalisi tespit edildi.`);
    }
  }

  if (s.motor) {
    s.level = Math.min(100, s.level + 0.45);
    s.motorT += TICK / 1000;
    s.flow += 0.083;
  } else {
    s.level = Math.max(0, s.level - 0.18);  // daha hızlı tüketim — motor sık devreye girsin
  }

  pushAll(s);

  if (s.tick % 20 === 0) {
    s.tds = Math.max(10, Math.min(80, s.tds + (Math.random() - 0.5) * 2));
    s.ph  = Math.max(6.2, Math.min(8.0, s.ph  + (Math.random() - 0.5) * 0.05));
    tm('water_quality', { tds: parseFloat(s.tds.toFixed(1)), ph: parseFloat(s.ph.toFixed(2)), temp: parseFloat((20 + Math.random() * 3).toFixed(1)) });
  }

  if (s.tick % 60 === 0) {
    tm('vitamin', { active: true, types: ['D3', 'B12'], lastDoseAt: new Date().toISOString() });
    setTimeout(() => tm('vitamin', { active: false, types: ['D3', 'B12'], lastDoseAt: new Date().toISOString() }), 6000);
  }

  if (s.nextFill <= 0 && !s.fill && !s.motor && s.level > 42) {
    const type = Math.random() > 0.38 ? '19L' : '5L';
    const targetL = type === '19L' ? 19 : 5;
    const sid = `demo-${Date.now()}`;
    const totalTicks = type === '19L' ? 22 : 7;
    s.fill = { sid, type, targetL, done: 0, totalTicks };
    s.nextFill = 40 + Math.floor(Math.random() * 28);
    store().addFillSession(sid, DEVICE_ID, type, targetL);
  }

  if (s.fill) {
    s.fill.done++;
    const pct = Math.min(100, (s.fill.done / s.fill.totalTicks) * 100);
    const liters = parseFloat(((pct / 100) * s.fill.targetL).toFixed(2));
    store().handleWsMessage({
      type: 'fill_update',
      payload: { session_id: s.fill.sid, percent: pct, liters_dispensed: liters, type: s.fill.type },
    });
    if (pct >= 100) {
      store().addDemoFill(s.fill.targetL);
      pushAlert(s.fill.type === '19L' ? ALERT_POOL[0] : ALERT_POOL[1]);
      const finSid = s.fill.sid;
      setTimeout(() => store().removeFillSession(finSid), 3500);
      s.fill = null;
    }
  }

  if (s.nextAlert <= 0) {
    const pool = ALERT_POOL.filter((a) => a.severity === 'warning');
    pushAlert(pool[Math.floor(Math.random() * pool.length)]);
    s.nextAlert = 100 + Math.floor(Math.random() * 80);
  }
}
