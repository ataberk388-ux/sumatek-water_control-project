import { useState, useMemo } from 'react';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import { format, subHours, subMinutes } from 'date-fns';
import { tr } from 'date-fns/locale';

const RANGES = [
  { label: 'Son 24 Saat', hours: 24 },
  { label: 'Son 7 Gün',   hours: 168 },
  { label: 'Bu Ay',       hours: 720 },
];

const TOOLTIP = {
  contentStyle: { background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 },
  labelStyle:   { color: '#94a3b8' },
};

// ── Demo data generators ────────────────────────────────────────────────────
function genLevelData(hours) {
  const points = Math.min(hours * 2, 200);
  const result = [];
  let level = 70;
  const now = new Date();
  for (let i = points; i >= 0; i--) {
    const t = subMinutes(now, i * (hours * 60) / points);
    // Simulate fill/drain cycles
    if (level < 25) level += 35 + Math.random() * 10;
    else level -= 0.3 + Math.random() * 0.4;
    level = Math.max(5, Math.min(98, level));
    result.push({
      t: format(t, hours <= 24 ? 'HH:mm' : 'dd MMM HH:mm', { locale: tr }),
      v: parseFloat(level.toFixed(1)),
    });
  }
  return result;
}

function genFlowData(hours) {
  const points = Math.min(hours, 60);
  const result = [];
  const now = new Date();
  for (let i = points; i >= 0; i--) {
    const t = subHours(now, i);
    const v = Math.random() > 0.65 ? parseFloat((Math.random() * 5 + 1).toFixed(2)) : 0;
    result.push({ t: format(t, 'HH:mm', { locale: tr }), v });
  }
  return result;
}

function genMotorSessions(hours) {
  const count = Math.min(Math.floor(hours / 8), 18);
  return Array.from({ length: count }, (_, i) => {
    const runtime = 180 + Math.floor(Math.random() * 420);
    const anomaly = Math.random() > 0.75;
    return {
      t: format(subHours(new Date(), (count - i) * (hours / count)), 'dd MMM HH:mm', { locale: tr }),
      runtime,
      anomaly: anomaly ? 1 : 0,
      anomalyType: anomaly ? (Math.random() > 0.5 ? 'too_long' : 'too_short') : null,
    };
  });
}

function genVitaminData() {
  return [
    { name: 'D3', amount: 3.5, color: '#f59e0b' },
    { name: 'B12', amount: 2.0, color: '#8b5cf6' },
    { name: 'C', amount: 1.5, color: '#10b981' },
  ];
}

function genWaterQualityData(hours) {
  const points = Math.min(hours * 2, 120);
  const result = [];
  const now = new Date();
  let tds = 32, ph = 7.0;
  for (let i = points; i >= 0; i--) {
    const t = subMinutes(now, i * (hours * 60) / points);
    tds = Math.max(10, Math.min(80, tds + (Math.random() - 0.5) * 3));
    ph  = Math.max(6.2, Math.min(8.0, ph  + (Math.random() - 0.5) * 0.08));
    result.push({
      t:   format(t, hours <= 24 ? 'HH:mm' : 'dd MMM', { locale: tr }),
      tds: parseFloat(tds.toFixed(1)),
      ph:  parseFloat(ph.toFixed(2)),
    });
  }
  return result;
}

// ── Chart section wrapper ───────────────────────────────────────────────────
function ChartCard({ title, sub, children }) {
  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
      <div className="mb-4">
        <h2 className="text-slate-200 font-semibold">{title}</h2>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

// ── KPI mini cards ──────────────────────────────────────────────────────────
function MiniStat({ label, value, color = 'text-white' }) {
  return (
    <div className="bg-slate-700/50 rounded-xl p-3 text-center border border-slate-600/30">
      <p className={`text-xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

// ── Main Analytics page ─────────────────────────────────────────────────────
export function Analytics() {
  const [rangeIdx, setRangeIdx] = useState(0);
  const hours = RANGES[rangeIdx].hours;

  const levelData   = useMemo(() => genLevelData(hours), [hours]);
  const flowData    = useMemo(() => genFlowData(hours), [hours]);
  const motorData   = useMemo(() => genMotorSessions(hours), [hours]);
  const wqData      = useMemo(() => genWaterQualityData(hours), [hours]);
  const vitData     = genVitaminData();

  const avgLevel   = (levelData.reduce((a, b) => a + b.v, 0) / levelData.length).toFixed(1);
  const totalFlow  = flowData.reduce((a, b) => a + b.v, 0).toFixed(1);
  const motorCount = motorData.length;
  const anomalyCount = motorData.filter((m) => m.anomaly).length;

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Analitik</h1>
          <p className="text-sm text-slate-500 mt-0.5">Simüle demo verisi — ESP32 bağlandığında gerçek data görünecek</p>
        </div>
        <div className="flex gap-1.5">
          {RANGES.map((r, i) => (
            <button
              key={i}
              onClick={() => setRangeIdx(i)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                rangeIdx === i
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 border border-slate-700'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MiniStat label="Ort. Seviye"   value={`${avgLevel}%`}   color="text-blue-400" />
        <MiniStat label="Toplam Akış"   value={`${totalFlow} L`} color="text-cyan-400" />
        <MiniStat label="Motor Oturumu" value={motorCount}        color="text-green-400" />
        <MiniStat label="Anomali"       value={anomalyCount}      color={anomalyCount > 0 ? 'text-amber-400' : 'text-slate-400'} />
      </div>

      {/* Tank level chart */}
      <ChartCard title="Depo Seviyesi" sub="Arıtma motoru devreye girince seviye yükselir">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={levelData}>
            <defs>
              <linearGradient id="lvlGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}   />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis domain={[0, 100]} tick={{ fill: '#475569', fontSize: 10 }} unit="%" width={35} />
            <Tooltip {...TOOLTIP} formatter={(v) => [`${v}%`, 'Seviye']} />
            <Area type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2}
              fill="url(#lvlGrad)" dot={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Flow chart */}
      <ChartCard title="Akış Miktarı" sub="Selenoid valf açıkken geçen su hacmi (L)">
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={flowData.filter((d) => d.v > 0)} barSize={6}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} interval="preserveStartEnd" />
            <YAxis tick={{ fill: '#475569', fontSize: 10 }} unit=" L" width={40} />
            <Tooltip {...TOOLTIP} formatter={(v) => [`${v} L`, 'Akış']} />
            <Bar dataKey="v" fill="#22d3ee" radius={[3, 3, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* Motor sessions chart */}
      <ChartCard title="Motor Oturumları" sub="Arıtma motoru çalışma süreleri — sarı çubuklar anomali içerir">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={motorData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} />
            <YAxis tick={{ fill: '#475569', fontSize: 10 }} unit="s" width={40} />
            <Tooltip
              {...TOOLTIP}
              formatter={(v, _, props) => [
                `${v}s${props.payload.anomaly ? ` ⚠️ ${props.payload.anomalyType === 'too_long' ? 'Uzun çalışma' : 'Kısa çalışma'}` : ''}`,
                'Çalışma Süresi',
              ]}
            />
            <Bar dataKey="runtime" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {motorData.map((entry, i) => (
                <Cell key={i} fill={entry.anomaly ? '#f59e0b' : '#6366f1'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        {anomalyCount > 0 ? (
          <div className="mt-3 space-y-1.5">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wide">Tespit Edilen Anomaliler</p>
            <div className="flex flex-wrap gap-2">
              {motorData.filter((m) => m.anomaly).map((m, i) => (
                <span key={i} className="text-xs bg-amber-900/50 text-amber-300 border border-amber-800/40 px-2.5 py-1 rounded-full">
                  ⚠️ {m.anomalyType === 'too_long' ? 'Uzun çalışma' : 'Kısa çalışma'} · {m.t} · {m.runtime}s
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-green-500">✓ Bu dönemde anomali tespit edilmedi</p>
        )}
      </ChartCard>

      {/* Water quality chart */}
      <ChartCard title="Su Kalitesi Geçmişi" sub="TDS (ppm) ve pH değerleri — ideal: TDS &lt; 50, pH 6.5–7.5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-slate-500 mb-2">TDS (ppm) — Toplam Çözünmüş Katı</p>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={wqData}>
                <defs>
                  <linearGradient id="tdsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#06b6d4" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} tick={{ fill: '#475569', fontSize: 10 }} unit=" ppm" width={50} />
                <Tooltip {...TOOLTIP} formatter={(v) => [`${v} ppm`, 'TDS']} />
                <Area type="monotone" dataKey="tds" stroke="#06b6d4" strokeWidth={2}
                  fill="url(#tdsGrad)" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div>
            <p className="text-xs text-slate-500 mb-2">pH Değeri — nötr: 7.0</p>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={wqData}>
                <defs>
                  <linearGradient id="phGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} interval="preserveStartEnd" />
                <YAxis domain={[6, 8.5]} tick={{ fill: '#475569', fontSize: 10 }} width={35} />
                <Tooltip {...TOOLTIP} formatter={(v) => [v, 'pH']} />
                <Area type="monotone" dataKey="ph" stroke="#10b981" strokeWidth={2}
                  fill="url(#phGrad)" dot={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {[
            { label: 'TDS Ort.', value: `${(wqData.reduce((a, d) => a + d.tds, 0) / wqData.length).toFixed(0)} ppm`, ok: true },
            { label: 'pH Ort.',  value: (wqData.reduce((a, d) => a + d.ph,  0) / wqData.length).toFixed(2), ok: true },
            { label: 'Kalite',   value: 'Mükemmel', ok: true },
          ].map((s) => (
            <div key={s.label} className="bg-slate-700/50 rounded-xl p-3 text-center border border-slate-600/30">
              <p className={`text-lg font-bold ${s.ok ? 'text-green-400' : 'text-amber-400'}`}>{s.value}</p>
              <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      </ChartCard>

      {/* Vitamin dosage breakdown */}
      <ChartCard title="Vitamin Dozaj Geçmişi" sub="Periyodik vitamin katkısı — her 2 dakikada bir">
        <div className="grid grid-cols-3 gap-4">
          {vitData.map((v) => (
            <div key={v.name} className="bg-slate-700/50 rounded-xl p-4 text-center border border-slate-600/30">
              <div className="text-2xl mb-2">💊</div>
              <p className="font-bold text-white">{v.name}</p>
              <p className="text-sm font-mono mt-1" style={{ color: v.color }}>{v.amount} mL</p>
              <p className="text-xs text-slate-600 mt-0.5">günlük doz</p>
            </div>
          ))}
        </div>
      </ChartCard>
    </div>
  );
}
