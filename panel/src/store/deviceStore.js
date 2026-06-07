import { create } from 'zustand';

const MAX_HISTORY = 20;

export const useDeviceStore = create((set, get) => ({
  devices: [],
  selectedDeviceId: null,
  liveData: {},        // { [deviceId]: { level, motor, runtimeS, leak, lastFlow, vitamin, lastUpdate } }
  levelHistory: {},    // { [deviceId]: [{ t: number, v: number }] }
  fillProgress: {},    // { [sessionId]: { deviceId, type, percent, liters, targetL } }
  alerts: [],
  demoStats: { fillsToday: 4, volumeToday: 62.5 },

  // Tab değişimlerinde kaybolmayan kalıcı overrides
  configOverrides: {},    // { [deviceId]: { maintenance, active, fill_enabled, ... } }
  maintenanceItems: {},   // { [deviceId]: { [filterId]: lastChanged } }

  setDevices: (devices) => set({ devices }),
  selectDevice: (id) => set({ selectedDeviceId: id }),

  setConfigOverride: (deviceId, cfg) =>
    set((s) => ({
      configOverrides: {
        ...s.configOverrides,
        [deviceId]: { ...(s.configOverrides[deviceId] || {}), ...cfg },
      },
    })),

  setMaintenanceItem: (deviceId, filterId, lastChanged) =>
    set((s) => ({
      maintenanceItems: {
        ...s.maintenanceItems,
        [deviceId]: { ...(s.maintenanceItems[deviceId] || {}), [filterId]: lastChanged },
      },
    })),

  unacknowledgedCount: () => get().alerts.filter((a) => !a.acknowledged_at).length,

  addDemoFill: (liters) =>
    set((s) => ({
      demoStats: {
        fillsToday: s.demoStats.fillsToday + 1,
        volumeToday: parseFloat((s.demoStats.volumeToday + liters).toFixed(1)),
      },
    })),

  acknowledgeAlert: (id) =>
    set((s) => ({
      alerts: s.alerts.map((a) =>
        a.id === id ? { ...a, acknowledged_at: new Date().toISOString() } : a
      ),
    })),

  acknowledgeAll: () =>
    set((s) => ({
      alerts: s.alerts.map((a) => ({
        ...a,
        acknowledged_at: a.acknowledged_at || new Date().toISOString(),
      })),
    })),

  addFillSession: (sessionId, deviceId, type, targetL) =>
    set((s) => ({
      fillProgress: {
        ...s.fillProgress,
        [sessionId]: { deviceId, type, percent: 0, liters: 0, targetL },
      },
    })),

  removeFillSession: (sessionId) =>
    set((s) => {
      const next = { ...s.fillProgress };
      delete next[sessionId];
      return { fillProgress: next };
    }),

  handleWsMessage: (msg) =>
    set((state) => {
      if (msg.type === 'telemetry') {
        const { device_id, payload, topic } = msg;
        const sub = topic?.split('/').at(-1);
        const prev = state.liveData[device_id] || {};
        const update = { ...prev, lastUpdate: Date.now() };

        if (sub === 'level') {
          update.level = payload.percent;
          update.levelCm = payload.cm;

          const history = state.levelHistory[device_id] || [];
          const entry = { t: Date.now(), v: payload.percent };
          const newHistory = [...history, entry].slice(-MAX_HISTORY);
          return {
            liveData: { ...state.liveData, [device_id]: update },
            levelHistory: { ...state.levelHistory, [device_id]: newHistory },
          };
        }

        if (sub === 'motor') {
          update.motor = payload.state;
          update.runtimeS = payload.runtime_s;
          update.motorTs = Date.now();
          if (payload.state === 'running') update.motorAnomaly = null;
          if (payload.anomaly) update.motorAnomaly = payload.anomaly;
        }
        if (sub === 'leak')          update.leak = payload.detected;
        if (sub === 'flow')          update.lastFlow = payload.liters;
        if (sub === 'vitamin')       update.vitamin = payload;
        if (sub === 'water_quality') update.waterQuality = payload;

        return { liveData: { ...state.liveData, [device_id]: update } };
      }

      if (msg.type === 'fill_update') {
        const { session_id, percent, liters_dispensed } = msg.payload;
        const prev = state.fillProgress[session_id] || {};
        return {
          fillProgress: {
            ...state.fillProgress,
            [session_id]: { ...prev, percent, liters: liters_dispensed },
          },
        };
      }

      if (msg.type === 'alert') {
        return { alerts: [msg.payload, ...state.alerts].slice(0, 60) };
      }

      if (msg.type === 'payment_success') {
        return { lastPaymentTs: Date.now() };
      }

      return {};
    }),
}));
