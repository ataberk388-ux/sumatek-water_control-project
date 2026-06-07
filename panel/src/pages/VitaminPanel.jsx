import { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useDeviceStore } from '../store/deviceStore';
import { VitaminDosageModal } from '../components/VitaminDosageModal';
import api from '../api/client';

// ── Channel definitions ────────────────────────────────────────────────────
const CH = {
  A: { fluid: '#3b82f6', bg: 'bg-blue-900/20', border: 'border-blue-700/40', text: 'text-blue-300', ring: 'ring-blue-500/30', badge: 'bg-blue-500/20 text-blue-300 border-blue-600/40', dot: 'bg-blue-400', label: 'C Vitamini' },
  B: { fluid: '#10b981', bg: 'bg-emerald-900/20', border: 'border-emerald-700/40', text: 'text-emerald-300', ring: 'ring-emerald-500/30', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-600/40', dot: 'bg-emerald-400', label: 'Magnezyum' },
  C: { fluid: '#8b5cf6', bg: 'bg-violet-900/20', border: 'border-violet-700/40', text: 'text-violet-300', ring: 'ring-violet-500/30', badge: 'bg-violet-500/20 text-violet-300 border-violet-600/40', dot: 'bg-violet-400', label: 'Elektrolit' },
  D: { fluid: '#f59e0b', bg: 'bg-amber-900/20', border: 'border-amber-700/40', text: 'text-amber-300', ring: 'ring-amber-500/30', badge: 'bg-amber-500/20 text-amber-300 border-amber-600/40', dot: 'bg-amber-400', label: 'Özel Karışım' },
};

const CH_BADGE = {
  A: 'bg-blue-500/20 text-blue-300 border-blue-600/40',
  B: 'bg-emerald-500/20 text-emerald-300 border-emerald-600/40',
  C: 'bg-violet-500/20 text-violet-300 border-violet-600/40',
  D: 'bg-amber-500/20 text-amber-300 border-amber-600/40',
};

// Random starting levels per device (seeded once)
function initDeviceReservoirs(deviceId) {
  const seed = parseInt(deviceId.replace(/\D/g, ''), 10) || 1;
  return {
    A: 40 + ((seed * 17) % 55),
    B: 15 + ((seed * 31) % 70),
    C: 25 + ((seed * 43) % 65),
    D: 10 + ((seed * 59) % 80),
  };
}

// ── Fluid tank ─────────────────────────────────────────────────────────────
function FluidTank({ channelKey, name, level, isPumping, activeDevices, todayMl, onLevelChange, onFill, readonly }) {
  const c = CH[channelKey];
  const pct = Math.max(0, Math.min(100, Math.round(level)));
  const isLow = pct < 20;
  const isMed = pct >= 20 && pct < 40;
  const fluidColor = isLow ? '#ef4444' : isMed ? '#f59e0b' : c.fluid;

  return (
    <div className={`relative bg-slate-800 rounded-2xl border flex flex-col transition-all duration-500 ${
      isPumping ? `${c.border} ring-1 ${c.ring} shadow-lg` : isLow ? 'border-red-700/60' : 'border-slate-700'
    }`}>
      {isPumping && (
        <div className={`absolute top-3 right-3 z-10 flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${c.badge} animate-pulse`}>
          <span className="w-1.5 h-1.5 rounded-full animate-ping inline-block" style={{ backgroundColor: c.fluid }} />
          Dozaj
        </div>
      )}
      {isLow && !isPumping && (
        <div className="absolute top-3 right-3 z-10 text-xs font-bold px-2.5 py-1 rounded-full bg-red-900/60 border border-red-700/50 text-red-300">
          ⚠ Düşük
        </div>
      )}
      <div className="absolute top-3 left-3 z-10">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold ${c.text} bg-slate-900/80 border ${c.border}`}>
          {channelKey}
        </div>
      </div>

      {/* Tank body */}
      <div className="relative mx-3 mt-3 rounded-xl overflow-hidden" style={{ height: '152px', background: '#0c1425' }}>
        {[75, 50, 25].map((mark) => (
          <div key={mark} className="absolute left-0 right-0 pointer-events-none" style={{ bottom: `${mark}%` }}>
            <div className="w-full border-t border-slate-700/30" />
            <span className="absolute right-1.5 -top-3.5 text-xs text-slate-700 select-none">{mark}</span>
          </div>
        ))}
        <div className="absolute bottom-0 left-0 right-0 transition-all duration-1000"
          style={{ height: `${pct}%`, background: `linear-gradient(to top, ${fluidColor}55, ${fluidColor}18)` }}>
          {/* Wave */}
          <div className="absolute -top-1.5 left-0 h-3 pointer-events-none"
            style={{ width: '200%', animation: `waveFloat ${isPumping ? '1.4s' : '3s'} linear infinite` }}>
            <svg viewBox="0 0 200 10" preserveAspectRatio="none" style={{ width: '100%', height: '100%' }}>
              <path d="M0,5 C10,0 20,10 30,5 C40,0 50,10 60,5 C70,0 80,10 90,5 C100,0 110,10 120,5 C130,0 140,10 150,5 C160,0 170,10 180,5 C190,0 200,10 200,5 L200,0 L0,0 Z"
                fill={fluidColor} opacity="0.75" />
            </svg>
          </div>
          {isPumping && [0,1,2,3].map((i) => (
            <div key={i} className="absolute rounded-full"
              style={{ width:`${4+i*2}px`, height:`${4+i*2}px`, background:`${fluidColor}55`, left:`${12+i*22}%`, bottom:`${8+i*9}%`, animation:`bubbleUp ${1.1+i*0.4}s ease-in infinite`, animationDelay:`${i*0.3}s` }} />
          ))}
        </div>
        {/* Center % */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <p className={`text-3xl font-black font-mono drop-shadow ${isLow?'text-red-400':isMed?'text-amber-400':c.text}`}>{pct}%</p>
            <p className="text-xs text-slate-500 mt-0.5">kalan</p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <p className={`font-bold text-sm ${c.text}`}>{name}</p>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-1">
            <span>{activeDevices} cihaz aktif</span>
            <span className="font-mono tabular-nums">{todayMl.toFixed(1)} ml bugün</span>
          </div>
        </div>

        {readonly ? (
          <div className="py-2 px-3 rounded-xl bg-slate-700/30 border border-slate-700 text-center">
            <p className="text-xs text-slate-500">Kontrol için cihaz seçin</p>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Rezervuar seviyesi</span>
                {isLow && <span className="text-red-400 font-semibold animate-pulse">Dolum gerekli!</span>}
              </div>
              <input type="range" min={0} max={100} value={pct}
                onChange={(e) => onLevelChange(parseInt(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{ background: `linear-gradient(to right, ${fluidColor} ${pct}%, #1e293b ${pct}%)` }}
              />
              <div className="flex justify-between text-xs text-slate-700"><span>0%</span><span>50%</span><span>100%</span></div>
            </div>
            <button type="button" onClick={onFill}
              className={`flex items-center justify-center gap-2 py-2 rounded-xl border text-xs font-semibold transition-all hover:brightness-125 active:scale-95 ${c.bg} ${c.border} ${c.text}`}>
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
              Doldur
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Device card ────────────────────────────────────────────────────────────
function DeviceDosageCard({ device, liveData, configOverrides, reservoirs, selected, onSelect, onEdit }) {
  const id  = device.device_id;
  const vit = liveData[id]?.vitamin;
  const cfg = { ...(device.config || {}), ...(configOverrides[id] || {}) };
  const channels       = cfg.dosage_channels || {};
  const isDosing       = vit?.active === true;
  const lastDose       = vit?.lastDoseAt;
  const activeChannels = Object.entries(channels).filter(([, c]) => c.enabled);
  const devRes         = reservoirs[id] || {};
  const hasLowRes      = Object.values(devRes).some((v) => v < 20);

  return (
    <div onClick={() => onSelect(id)}
      className={`relative bg-slate-800 rounded-xl border p-4 flex flex-col gap-3 transition-all duration-200 cursor-pointer ${
        selected
          ? 'border-blue-500 ring-1 ring-blue-500/30 shadow-lg shadow-blue-900/20'
          : isDosing
          ? 'border-violet-600/50 shadow-md shadow-violet-900/20 hover:border-violet-400'
          : hasLowRes
          ? 'border-red-700/40 hover:border-red-600/60'
          : 'border-slate-700 hover:border-slate-500'
      }`}>

      {selected && (
        <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center z-10">
          <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
      {isDosing && !selected && (
        <div className="absolute -inset-px rounded-xl border border-violet-500/25 animate-pulse pointer-events-none" />
      )}

      {/* Header */}
      <div className="flex items-center gap-2 min-w-0 pr-6">
        <div className={`w-2 h-2 rounded-full shrink-0 ${isDosing ? 'bg-violet-400 animate-ping' : hasLowRes ? 'bg-red-400' : 'bg-slate-600'}`} />
        <p className="text-sm font-bold text-white truncate">{device.name || id}</p>
        {isDosing && <span className="ml-auto text-xs bg-violet-900/60 text-violet-300 border border-violet-700/50 px-2 py-0.5 rounded-full shrink-0">Dozaj</span>}
        {hasLowRes && !isDosing && <span className="ml-auto text-xs bg-red-900/50 text-red-300 border border-red-700/40 px-2 py-0.5 rounded-full shrink-0">⚠ Düşük</span>}
      </div>
      {device.location && <p className="text-xs text-slate-500 -mt-1">{device.location}</p>}

      {/* Mini reservoir bars */}
      <div className="grid grid-cols-4 gap-1">
        {['A','B','C','D'].map((k) => {
          const lv = devRes[k] ?? 0;
          const ch = channels[k];
          const enabled = ch?.enabled;
          const barColor = lv < 20 ? 'bg-red-500' : lv < 40 ? 'bg-amber-500' : CH[k].dot;
          return (
            <div key={k} className="flex flex-col items-center gap-0.5">
              <div className="w-full h-8 rounded-md overflow-hidden bg-slate-700/60 relative">
                <div className={`absolute bottom-0 left-0 right-0 transition-all duration-700 ${enabled ? barColor : 'bg-slate-600'} opacity-${enabled ? '80' : '30'}`}
                  style={{ height: `${enabled ? lv : 30}%` }} />
                {enabled && isDosing && (
                  <div className="absolute inset-0 flex items-end justify-center pb-0.5">
                    <div className="w-1 h-1 rounded-full bg-white/60 animate-bounce" />
                  </div>
                )}
              </div>
              <span className={`text-xs font-bold ${CH[k].text} ${!enabled ? 'opacity-30' : ''}`}>{k}</span>
            </div>
          );
        })}
      </div>

      {/* Channel badges */}
      <div className="flex gap-1 flex-wrap">
        {activeChannels.length === 0 ? (
          <span className="text-xs text-slate-600">Kanal yapılandırılmadı</span>
        ) : activeChannels.slice(0, 4).map(([k, ch]) => (
          <div key={k} className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-xs font-medium ${CH_BADGE[k]}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${CH[k].dot}`} />
            {k}{ch.ml_per_liter != null ? ` ${ch.ml_per_liter}ml/L` : ''}
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 mt-auto">
        <p className="text-xs text-slate-500 truncate">
          {isDosing ? '● Dozaj yapılıyor'
            : lastDose ? `Son: ${formatDistanceToNow(new Date(lastDose), { addSuffix: true, locale: tr })}`
            : activeChannels.length > 0 ? 'Henüz dozaj yok'
            : 'Düzenle → kanal ekle'}
        </p>
        <button type="button"
          onClick={(e) => { e.stopPropagation(); onEdit({ ...device, config: cfg }); }}
          className="flex items-center gap-1 text-xs px-3 py-1.5 bg-slate-700 hover:bg-blue-600 border border-slate-600 hover:border-blue-500 text-slate-300 hover:text-white rounded-lg transition-all active:scale-95 shrink-0">
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
          Düzenle
        </button>
      </div>
    </div>
  );
}

// ── Activity log entry ─────────────────────────────────────────────────────
function LogEntry({ entry }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-slate-700/40 last:border-0">
      <div className="mt-1 w-2 h-2 rounded-full bg-violet-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-white">{entry.deviceName}</span>
          {entry.types.map((t) => (
            <span key={t} className="text-xs bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">{t}</span>
          ))}
          {entry.totalMlPerL > 0 && (
            <span className="text-xs text-violet-400 font-mono ml-auto shrink-0">~{(entry.totalMlPerL * 5).toFixed(1)} ml</span>
          )}
        </div>
        <p className="text-xs text-slate-500 mt-0.5">
          {formatDistanceToNow(entry.at, { addSuffix: true, locale: tr })}{entry.location ? ` · ${entry.location}` : ''}
        </p>
      </div>
      <p className="text-xs text-slate-600 shrink-0 font-mono tabular-nums">
        {entry.at.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </p>
    </div>
  );
}

// ── KPI card ───────────────────────────────────────────────────────────────
function KpiCard({ icon, label, value, sub, color, pulse }) {
  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4 flex items-center gap-4">
      <div className="text-3xl shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 font-medium">{label}</p>
        <p className={`text-2xl font-black leading-tight ${color} ${pulse ? 'animate-pulse' : ''}`}>{value}</p>
        <p className="text-xs text-slate-600">{sub}</p>
      </div>
    </div>
  );
}

// ── VitaminPanel ───────────────────────────────────────────────────────────
export function VitaminPanel() {
  const liveData        = useDeviceStore((s) => s.liveData);
  const configOverrides = useDeviceStore((s) => s.configOverrides);
  const qc = useQueryClient();

  const { data: devices = [] } = useQuery({
    queryKey: ['devices'],
    queryFn:  () => api.get('/devices').then((r) => r.data),
    staleTime: 300000,
  });

  const deviceList = devices.filter(
    (d) => !['device_010', 'device_011', 'device_012'].includes(d.device_id)
  );

  // Per-device reservoir levels: { [deviceId]: { A, B, C, D } }
  const [reservoirs, setReservoirs] = useState({});
  const resInitialized = useRef(false);

  useEffect(() => {
    if (deviceList.length === 0 || resInitialized.current) return;
    resInitialized.current = true;
    const init = {};
    deviceList.forEach((d) => { init[d.device_id] = initDeviceReservoirs(d.device_id); });
    setReservoirs(init);
  }, [deviceList.length]); // eslint-disable-line

  // Activity log + daily ml
  const [dosageLog,        setDosageLog]        = useState([]);
  const [todayMlByChannel, setTodayMlByChannel] = useState({ A: 0, B: 0, C: 0, D: 0 });
  const prevVitamin    = useRef({});
  const deviceListRef  = useRef([]);
  deviceListRef.current = deviceList;

  // Seed from existing liveData on first device load
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || deviceList.length === 0) return;
    seeded.current = true;
    const entries = [];
    deviceList.forEach((device) => {
      const id  = device.device_id;
      const vit = liveData[id]?.vitamin;
      if (!vit?.lastDoseAt) return;
      const cfg       = { ...(device.config || {}), ...(configOverrides[id] || {}) };
      const channels  = cfg.dosage_channels || {};
      const enabledCh = Object.entries(channels).filter(([, c]) => c.enabled);
      const totalMlPerL = enabledCh.reduce((a, [, c]) => a + (c.ml_per_liter || 0), 0);
      const types = vit.types?.length ? vit.types : enabledCh.map(([k]) => channels[k]?.name || `Kanal ${k}`);
      entries.push({
        id: `seed-${id}`,
        deviceId: id,
        deviceName: device.name || id,
        location:   device.location || '',
        types: types.length ? types : ['D3', 'B12'],
        totalMlPerL: totalMlPerL || 0.5,
        at: new Date(vit.lastDoseAt),
      });
      prevVitamin.current[id] = vit;
    });
    if (entries.length > 0) setDosageLog(entries.sort((a, b) => b.at - a.at));
  }, [deviceList.length]); // eslint-disable-line

  // Live vitamin event tracking
  useEffect(() => {
    const list = deviceListRef.current;
    if (list.length === 0) return;
    list.forEach((device) => {
      const id   = device.device_id;
      const vit  = liveData[id]?.vitamin;
      const prev = prevVitamin.current[id];

      if (vit?.active && !prev?.active) {
        const cfg       = { ...(device.config || {}), ...(configOverrides[id] || {}) };
        const channels  = cfg.dosage_channels || {};
        const enabledCh = Object.entries(channels).filter(([, c]) => c.enabled);
        const totalMlPerL = enabledCh.reduce((a, [, c]) => a + (c.ml_per_liter || 0), 0);
        const types = vit.types?.length
          ? vit.types
          : enabledCh.map(([k]) => channels[k]?.name || `Kanal ${k}`);

        // Add to activity log (replace seed entry for this device)
        setDosageLog((prev) => [{
          id: `${id}-${Date.now()}`,
          deviceId: id,
          deviceName: device.name || id,
          location:   device.location || '',
          types,
          totalMlPerL,
          at: new Date(),
        }, ...prev.filter((e) => e.id !== `seed-${id}`).slice(0, 49)]);

        // Decrease THIS device's reservoir levels only
        setReservoirs((prev) => {
          const devRes = { ...(prev[id] || initDeviceReservoirs(id)) };
          enabledCh.forEach(([k]) => {
            devRes[k] = Math.max(0, parseFloat((devRes[k] - 0.5 - Math.random() * 0.4).toFixed(1)));
          });
          return { ...prev, [id]: devRes };
        });

        setTodayMlByChannel((prev) => {
          const next = { ...prev };
          enabledCh.forEach(([k, c]) => {
            next[k] = parseFloat(((next[k] || 0) + (c.ml_per_liter || 0) * 5).toFixed(2));
          });
          return next;
        });
      }

      prevVitamin.current[id] = vit;
    });
  }, [liveData, configOverrides]); // eslint-disable-line

  // UI state
  const [editDevice,       setEditDevice]       = useState(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);

  const handleSelectDevice = (id) => setSelectedDeviceId((prev) => prev === id ? null : id);

  const selectedDevice = deviceList.find((d) => d.device_id === selectedDeviceId);

  // Displayed reservoir: selected device's OR system average
  const displayReservoirs = (() => {
    if (selectedDeviceId && reservoirs[selectedDeviceId]) return reservoirs[selectedDeviceId];
    // Average
    const vals = Object.values(reservoirs);
    if (vals.length === 0) return { A: 0, B: 0, C: 0, D: 0 };
    return {
      A: Math.round(vals.reduce((s, r) => s + (r.A || 0), 0) / vals.length),
      B: Math.round(vals.reduce((s, r) => s + (r.B || 0), 0) / vals.length),
      C: Math.round(vals.reduce((s, r) => s + (r.C || 0), 0) / vals.length),
      D: Math.round(vals.reduce((s, r) => s + (r.D || 0), 0) / vals.length),
    };
  })();

  const handleLevelChange = (k, v) => {
    if (!selectedDeviceId) return;
    setReservoirs((p) => ({ ...p, [selectedDeviceId]: { ...(p[selectedDeviceId] || {}), [k]: v } }));
  };

  const handleFill = (k) => {
    if (!selectedDeviceId) return;
    setReservoirs((p) => ({ ...p, [selectedDeviceId]: { ...(p[selectedDeviceId] || {}), [k]: 100 } }));
  };

  // Per-channel stats
  const channelStats = ['A', 'B', 'C', 'D'].map((k) => {
    const activeDevices = deviceList.filter((d) => {
      const cfg = { ...(d.config || {}), ...(configOverrides[d.device_id] || {}) };
      return cfg.dosage_channels?.[k]?.enabled;
    }).length;

    const sample = deviceList.find((d) => {
      const cfg = { ...(d.config || {}), ...(configOverrides[d.device_id] || {}) };
      return cfg.dosage_channels?.[k]?.name;
    });
    const name = sample
      ? ({ ...(sample.config || {}), ...(configOverrides[sample.device_id] || {}) }).dosage_channels?.[k]?.name || CH[k].label
      : CH[k].label;

    // isPumping: for selected device check only that device, else any
    const isPumping = selectedDeviceId
      ? (() => {
          const cfg = { ...(selectedDevice?.config || {}), ...(configOverrides[selectedDeviceId] || {}) };
          return liveData[selectedDeviceId]?.vitamin?.active && cfg.dosage_channels?.[k]?.enabled;
        })()
      : deviceList.some((d) => {
          const cfg = { ...(d.config || {}), ...(configOverrides[d.device_id] || {}) };
          return liveData[d.device_id]?.vitamin?.active && cfg.dosage_channels?.[k]?.enabled;
        });

    return { key: k, name, activeDevices, todayMl: todayMlByChannel[k] || 0, isPumping };
  });

  // KPIs
  const totalActiveChannels = channelStats.reduce((a, c) => a + c.activeDevices, 0);
  const totalTodayMl        = Object.values(todayMlByChannel).reduce((a, b) => a + b, 0);
  const devicesDosing       = deviceList.filter((d) => liveData[d.device_id]?.vitamin?.active).length;
  const lowResCount         = Object.values(reservoirs).filter((r) => Object.values(r).some((v) => v < 20)).length;

  // Filtered activity
  const filteredLog = selectedDeviceId
    ? dosageLog.filter((e) => e.deviceId === selectedDeviceId)
    : dosageLog;

  return (
    <div className="p-6 space-y-6 min-h-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-violet-900/50 border border-violet-700/50 flex items-center justify-center text-xl">💊</div>
          <div>
            <h1 className="text-2xl font-black text-white">Vitamin & Dozaj Sistemi</h1>
            <p className="text-sm text-slate-500 mt-0.5">Her cihaz kendi rezervuarıyla çalışır · Cihaz seçerek kontrol et</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selectedDeviceId && (
            <span className="inline-flex items-center gap-1.5 bg-blue-900/40 border border-blue-700/50 text-blue-300 text-xs font-medium px-3 py-1.5 rounded-full">
              📍 {selectedDevice?.name || selectedDeviceId}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 bg-green-900/40 border border-green-700/50 text-green-300 text-xs font-medium px-3 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping" />
            Canlı
          </span>
        </div>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard icon="📡" label="Aktif Kanal" value={totalActiveChannels} sub="tüm cihazlar" color="text-blue-400" />
        <KpiCard icon="💧" label="Bugün Toplam" value={`${totalTodayMl.toFixed(1)} ml`} sub="vitamin dağıtıldı" color="text-violet-400" />
        <KpiCard icon="⚡" label="Şu An Dozaj" value={devicesDosing} sub="aktif cihaz" color="text-green-400" pulse={devicesDosing > 0} />
        <KpiCard icon={lowResCount > 0 ? '⚠️' : '✅'} label="Düşük Rezervuar"
          value={lowResCount > 0 ? `${lowResCount} Cihaz` : 'Normal'}
          sub={lowResCount > 0 ? 'dolum gerekli' : 'tüm seviyeler normal'}
          color={lowResCount > 0 ? 'text-red-400' : 'text-slate-400'} pulse={lowResCount > 0} />
      </div>

      {/* ── Reservoir tanks ── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
              {selectedDeviceId
                ? `${selectedDevice?.name || selectedDeviceId} — Rezervuarlar`
                : 'Sistem Ortalama Rezervuarı'}
            </h2>
            {!selectedDeviceId && (
              <span className="text-xs bg-slate-700 text-slate-400 px-2 py-0.5 rounded-full">
                Tüm cihazlar ortalaması
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {selectedDeviceId && (
              <>
                <button type="button"
                  onClick={() => ['A','B','C','D'].forEach((k) => handleFill(k))}
                  className="text-xs px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-600/40 text-blue-300 rounded-lg transition-all">
                  ↑ Tümünü Doldur
                </button>
                <button type="button" onClick={() => setSelectedDeviceId(null)}
                  className="text-xs text-slate-500 hover:text-slate-300 px-2 py-1 hover:bg-slate-700 rounded-lg transition-colors">
                  ✕ Seçimi Kaldır
                </button>
              </>
            )}
            {!selectedDeviceId && (
              <p className="text-xs text-slate-500">↓ Cihaz seçin → bireysel kontrol</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {channelStats.map(({ key, name, activeDevices, todayMl, isPumping }) => (
            <FluidTank
              key={key}
              channelKey={key}
              name={name}
              level={displayReservoirs[key] ?? 0}
              isPumping={isPumping}
              activeDevices={activeDevices}
              todayMl={todayMl}
              readonly={!selectedDeviceId}
              onLevelChange={(v) => handleLevelChange(key, v)}
              onFill={() => handleFill(key)}
            />
          ))}
        </div>
      </div>

      {/* ── Device grid + Activity (side by side) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Device cards */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Cihaz Durumları</h2>
              {selectedDeviceId && (
                <span className="text-xs bg-blue-900/40 border border-blue-700/50 text-blue-300 px-2.5 py-1 rounded-full">
                  ✓ {selectedDevice?.name || selectedDeviceId}
                </span>
              )}
            </div>
            <span className="text-xs text-slate-500">{deviceList.length} cihaz · Tıkla → rezervuarı gör</span>
          </div>
          {deviceList.length === 0 ? (
            <div className="py-12 text-center text-slate-500 bg-slate-800 rounded-2xl border border-slate-700">
              <div className="text-4xl mb-3 opacity-30">📡</div>
              <p>Cihaz bekleniyor...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {deviceList.map((device) => (
                <DeviceDosageCard
                  key={device.device_id}
                  device={device}
                  liveData={liveData}
                  configOverrides={configOverrides}
                  reservoirs={reservoirs}
                  selected={selectedDeviceId === device.device_id}
                  onSelect={handleSelectDevice}
                  onEdit={setEditDevice}
                />
              ))}
            </div>
          )}
        </div>

        {/* Activity feed */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                {selectedDeviceId ? `${selectedDevice?.name || 'Cihaz'} Aktivitesi` : 'Canlı Aktivite'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {dosageLog.length > 0 && (
                <button type="button" onClick={() => setDosageLog([])} className="text-xs text-slate-600 hover:text-slate-400 transition-colors">Temizle</button>
              )}
              <span className="text-xs text-slate-600 bg-slate-700 px-2 py-0.5 rounded-full">{filteredLog.length}</span>
            </div>
          </div>

          <div className="flex-1 bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden flex flex-col">
            {selectedDeviceId && (
              <div className="px-4 py-2 bg-blue-900/20 border-b border-blue-800/30 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <svg className="w-3 h-3 text-blue-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <p className="text-xs text-blue-300">{selectedDevice?.name || selectedDeviceId}</p>
                </div>
                <button type="button" onClick={() => setSelectedDeviceId(null)} className="text-xs text-slate-500 hover:text-slate-300">Tümü</button>
              </div>
            )}
            <div className="px-4 overflow-y-auto flex-1" style={{ maxHeight: '400px' }}>
              {filteredLog.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <div className="text-4xl opacity-20">💊</div>
                  <p className="text-slate-500 text-sm">{selectedDeviceId ? 'Bu cihaz henüz dozaj yapmadı' : 'Henüz aktivite yok'}</p>
                  <p className="text-slate-600 text-xs">Dozajlar burada anlık görünür</p>
                </div>
              ) : filteredLog.map((entry) => <LogEntry key={entry.id} entry={entry} />)}
            </div>
          </div>
        </div>
      </div>

      {/* ── Edit modal ── */}
      {editDevice && (
        <VitaminDosageModal device={editDevice} onClose={() => setEditDevice(null)} />
      )}
    </div>
  );
}
