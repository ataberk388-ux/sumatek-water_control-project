import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDeviceStore } from '../store/deviceStore';

// ── Harita sınır kutusu ─────────────────────────────────────────────────────
const MIN_LON = 28.82, MAX_LON = 29.35;
const MIN_LAT = 40.84, MAX_LAT = 41.11;
const W = 800, H = 480;

function toXY(lon, lat) {
  return [
    Math.round((lon - MIN_LON) / (MAX_LON - MIN_LON) * W),
    Math.round((MAX_LAT - lat) / (MAX_LAT - MIN_LAT) * H),
  ];
}

const DEVICES = [
  { id: 'device_001', name: 'Cihaz 1', location: 'Kadıköy',  lon: 29.0238, lat: 40.9919 },
  { id: 'device_002', name: 'Cihaz 2', location: 'Beşiktaş', lon: 28.9940, lat: 41.0438 },
  { id: 'device_003', name: 'Cihaz 3', location: 'Üsküdar',  lon: 29.0520, lat: 41.0234 },
  { id: 'device_004', name: 'Cihaz 4', location: 'Şişli',    lon: 28.9650, lat: 41.0600 },
  { id: 'device_005', name: 'Cihaz 5', location: 'Ataşehir', lon: 29.1212, lat: 40.9880 },
  { id: 'device_006', name: 'Cihaz 6', location: 'Maltepe',  lon: 29.1475, lat: 40.9219 },
  { id: 'device_007', name: 'Cihaz 7', location: 'Pendik',   lon: 29.2295, lat: 40.8769 },
  { id: 'device_008', name: 'Cihaz 8', location: 'Bağcılar', lon: 28.8561, lat: 41.0367 },
];

// Boğaz ve Haliç koordinatları (SVG polygon)
const BOSPHORUS_POLY = (() => {
  // Batı kıyısı (kuzeyden güneye) + doğu kıyısı (güneyden kuzeye)
  const pts = [
    toXY(29.017, 41.11), toXY(29.025, 41.11), // kuzey ağzı
    toXY(29.045, 40.92), toXY(29.025, 40.92),  // güney ağzı (Marmara girişi)
  ];
  return pts.map((p) => p.join(',')).join(' ');
})();

const HALIC_POLY = (() => {
  const pts = [
    toXY(28.93, 41.043), toXY(29.017, 41.038),
    toXY(29.017, 41.028), toXY(28.93, 41.033),
  ];
  return pts.map((p) => p.join(',')).join(' ');
})();

// Marmara Denizi — alt alan
const MARMARA_POLY = (() => {
  const [bx1] = toXY(29.025, 40.92);
  const [bx2] = toXY(29.045, 40.92);
  const [, by] = toXY(29.03, 40.92);
  return `0,${by} ${bx1},${by} ${bx2},${by} ${W},${by + 20} ${W},${H} 0,${H}`;
})();

// Karadeniz — üst şerit
const BLACKSEA_POLY = (() => {
  const [bx1] = toXY(29.017, 41.11);
  const [bx2] = toXY(29.025, 41.11);
  return `${bx1},0 ${bx2},0 ${bx2 + 20},40 ${bx1 - 20},40`;
})();

function markerColor(id, liveData, configOverrides) {
  const ov = configOverrides[id] || {};
  if (ov.maintenance) return { fill: '#f59e0b', ring: '#92400e', text: 'Bakımda' };
  if (ov.active === false) return { fill: '#475569', ring: '#1e293b', text: 'Pasif' };
  const level = liveData[id]?.level ?? 55;
  if (level < 20) return { fill: '#ef4444', ring: '#7f1d1d', text: `%${level.toFixed(0)} Kritik` };
  if (level < 35) return { fill: '#f59e0b', ring: '#78350f', text: `%${level.toFixed(0)} Düşük`  };
  return           { fill: '#22c55e', ring: '#14532d', text: `%${level.toFixed(0)} Normal` };
}

function LevelBar({ level, color }) {
  const pct = Math.max(0, Math.min(100, level));
  const bar = color === '#22c55e' ? 'bg-green-500' : color === '#f59e0b' ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="h-1.5 bg-slate-600 rounded-full overflow-hidden w-full mt-1">
      <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function MapView() {
  const navigate  = useNavigate();
  const liveData  = useDeviceStore((s) => s.liveData);
  const cfgOvr    = useDeviceStore((s) => s.configOverrides);
  const [hover, setHover] = useState(null); // device id

  const hovered = hover ? DEVICES.find((d) => d.id === hover) : null;
  const [hx, hy] = hovered ? toXY(hovered.lon, hovered.lat) : [0, 0];
  const hovColor  = hover ? markerColor(hover, liveData, cfgOvr) : null;

  const statusCounts = DEVICES.reduce((acc, d) => {
    const m = markerColor(d.id, liveData, cfgOvr);
    const key = m.fill === '#22c55e' ? 'ok' : m.fill === '#f59e0b' ? 'warn' : m.fill === '#ef4444' ? 'crit' : 'passive';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6 space-y-6 min-h-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Harita Görünümü</h1>
          <p className="text-sm text-slate-500 mt-0.5">İstanbul genelinde cihaz konumları ve anlık durum</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {[
            { color: 'bg-green-400', label: `${statusCounts.ok || 0} Normal`  },
            { color: 'bg-amber-400', label: `${statusCounts.warn || 0} Uyarı`  },
            { color: 'bg-red-400',   label: `${statusCounts.crit || 0} Kritik` },
            { color: 'bg-slate-500', label: `${statusCounts.passive || 0} Pasif` },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
              <span className="text-xs text-slate-400">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Harita */}
      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          style={{ display: 'block', background: '#1a2744' }}
        >
          {/* Arazi arka plan */}
          <rect x="0" y="0" width={W} height={H} fill="#1e293b" />

          {/* Karadeniz */}
          <polygon points={BLACKSEA_POLY} fill="#1a2744" opacity="0.9" />

          {/* Marmara Denizi */}
          <polygon points={MARMARA_POLY} fill="#1a2744" opacity="0.9" />

          {/* Boğaz */}
          <polygon points={BOSPHORUS_POLY} fill="#1a2744" opacity="0.9" />

          {/* Haliç */}
          <polygon points={HALIC_POLY} fill="#1a2744" opacity="0.9" />

          {/* Kıyı çizgileri */}
          <polyline
            points={[toXY(29.017,41.11), toXY(29.025,41.11), toXY(29.045,40.92)].map(p=>p.join(',')).join(' ')}
            fill="none" stroke="#334155" strokeWidth="1" />
          <polyline
            points={[toXY(29.025,41.11), toXY(29.017,41.11)].map(p=>p.join(',')).join(' ')}
            fill="none" stroke="#334155" strokeWidth="1" />

          {/* Semt etiketleri (hafif) */}
          {[
            { label: 'Avrupa Yakası', lon: 28.93, lat: 41.05 },
            { label: 'Anadolu Yakası', lon: 29.15, lat: 41.00 },
            { label: 'Boğaz', lon: 29.031, lat: 41.00 },
            { label: 'Marmara\nDenizi', lon: 29.05, lat: 40.875 },
          ].map((lb) => {
            const [lx, ly] = toXY(lb.lon, lb.lat);
            return (
              <text key={lb.label} x={lx} y={ly} fill="#334155" fontSize="11" textAnchor="middle" fontFamily="sans-serif">
                {lb.label.includes('\n') ? lb.label.split('\n').map((line, i) => (
                  <tspan key={i} x={lx} dy={i === 0 ? 0 : 14}>{line}</tspan>
                )) : lb.label}
              </text>
            );
          })}

          {/* Cihaz markerları */}
          {DEVICES.map((d) => {
            const [x, y] = toXY(d.lon, d.lat);
            const mc = markerColor(d.id, liveData, cfgOvr);
            const isHov = hover === d.id;
            return (
              <g key={d.id}
                onMouseEnter={() => setHover(d.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => navigate(`/?device=${d.id}`)}
                style={{ cursor: 'pointer' }}
              >
                {/* Halo */}
                <circle cx={x} cy={y} r={isHov ? 22 : 16} fill={mc.fill} opacity="0.15" />
                {/* Ring */}
                <circle cx={x} cy={y} r={isHov ? 13 : 10} fill={mc.ring} stroke={mc.fill} strokeWidth={isHov ? 2.5 : 2} />
                {/* Center dot */}
                <circle cx={x} cy={y} r={4} fill={mc.fill} />
                {/* Label */}
                <text x={x} y={y - 17} fill="#e2e8f0" fontSize="10" textAnchor="middle" fontFamily="sans-serif" fontWeight="600">
                  {d.location}
                </text>
              </g>
            );
          })}

          {/* Hover tooltip (SVG içi) */}
          {hover && hovered && (() => {
            const [tx, ty] = toXY(hovered.lon, hovered.lat);
            const tipX = tx > W * 0.7 ? tx - 145 : tx + 18;
            const tipY = ty > H * 0.6 ? ty - 90  : ty - 10;
            const level = liveData[hover]?.level ?? 55;
            return (
              <g>
                <rect x={tipX} y={tipY} width={130} height={80} rx="8" fill="#0f172a" stroke="#334155" strokeWidth="1" opacity="0.97" />
                <text x={tipX + 10} y={tipY + 18} fill="#f1f5f9" fontSize="11" fontWeight="700" fontFamily="sans-serif">{hovered.name} — {hovered.location}</text>
                <text x={tipX + 10} y={tipY + 34} fill={hovColor.fill} fontSize="11" fontFamily="sans-serif">{hovColor.text}</text>
                <text x={tipX + 10} y={tipY + 50} fill="#64748b" fontSize="10" fontFamily="sans-serif">Seviye: %{level.toFixed(0)}</text>
                <text x={tipX + 10} y={tipY + 65} fill="#3b82f6" fontSize="10" fontFamily="sans-serif">Tıkla → Dashboard</text>
              </g>
            );
          })()}
        </svg>

        {/* Harita altındaki açıklama */}
        <div className="absolute bottom-3 left-3 bg-slate-900/80 border border-slate-700/60 rounded-xl px-3 py-1.5 text-xs text-slate-500 backdrop-blur-sm">
          Boğaz ve Haliç için basitleştirilmiş görünüm · Markere tıkla → Dashboard
        </div>
      </div>

      {/* Cihaz kartları */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {DEVICES.map((d) => {
          const mc    = markerColor(d.id, liveData, cfgOvr);
          const level = liveData[d.id]?.level ?? 55;
          return (
            <div key={d.id}
              onClick={() => navigate(`/?device=${d.id}`)}
              className="bg-slate-800 rounded-xl border border-slate-700 p-3 cursor-pointer hover:border-slate-600 transition-all group"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: mc.fill }} />
                <p className="text-xs font-semibold text-slate-200 group-hover:text-white transition-colors">{d.location}</p>
              </div>
              <p className="text-xs text-slate-500 mb-1">{d.name}</p>
              <LevelBar level={level} color={mc.fill} />
              <p className="text-xs mt-1" style={{ color: mc.fill }}>%{level.toFixed(0)} — {mc.text}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
