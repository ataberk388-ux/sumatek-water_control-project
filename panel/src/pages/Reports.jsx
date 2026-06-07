import { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Cell,
} from 'recharts';

const TOOLTIP_STYLE = {
  contentStyle: { background: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 },
  labelStyle:   { color: '#94a3b8' },
};

const MONTHS = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];

const ALL_DEVICES = [
  { id: 'device_001', name: 'Cihaz 1', short: 'C1', location: 'Kadıköy',  seed: 1 },
  { id: 'device_002', name: 'Cihaz 2', short: 'C2', location: 'Beşiktaş', seed: 2 },
  { id: 'device_003', name: 'Cihaz 3', short: 'C3', location: 'Üsküdar',  seed: 3 },
  { id: 'device_004', name: 'Cihaz 4', short: 'C4', location: 'Şişli',    seed: 4 },
  { id: 'device_005', name: 'Cihaz 5', short: 'C5', location: 'Ataşehir', seed: 5 },
  { id: 'device_006', name: 'Cihaz 6', short: 'C6', location: 'Maltepe',  seed: 6 },
  { id: 'device_007', name: 'Cihaz 7', short: 'C7', location: 'Pendik',   seed: 7 },
  { id: 'device_008', name: 'Cihaz 8', short: 'C8', location: 'Bağcılar', seed: 8 },
];

// Deterministik sahte random (seed bazlı, sayfa yenilemede değişmez)
function seededRand(seed, i) {
  const x = Math.sin(seed * 9301 + i * 49297 + 233720) * 10000;
  return x - Math.floor(x);
}

function genDeviceMonthly(device, year, month) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const s = device.seed;
  // Her cihazın kendine özgü karakteri
  const baseActivity = 3 + s % 5;          // günlük ortalama damacana
  const anomalyRate  = (s % 4) * 0.04;     // 0%–12% anomali oranı
  const motorEfficiency = 0.7 + (s % 3) * 0.1; // %70–90 verimlilik

  const rows = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const r1 = seededRand(s, d * 3);
    const r2 = seededRand(s, d * 3 + 1);
    const r3 = seededRand(s, d * 3 + 2);
    const damacana = Math.max(1, Math.round(baseActivity + (r1 - 0.5) * 4));
    const bidon    = Math.max(0, Math.round(2 + (r2 - 0.5) * 3));
    const volume   = damacana * 19 + bidon * 5;
    const revenue  = parseFloat((volume * 1.0).toFixed(2));
    const hasAnomaly = r3 < anomalyRate;
    rows.push({ day: `${d}`, date: `${year}-${String(month).padStart(2,'0')}-${String(d).padStart(2,'0')}`, damacana, bidon, volume, revenue, anomaly: hasAnomaly ? 1 : 0 });
  }

  const totalVol  = rows.reduce((a, r) => a + r.volume, 0);
  const totalRev  = rows.reduce((a, r) => a + r.revenue, 0);
  const totalAnom = rows.reduce((a, r) => a + r.anomaly, 0);
  const anomRate  = parseFloat(((totalAnom / daysInMonth) * 100).toFixed(1));
  const efficiency = parseFloat((motorEfficiency * 100).toFixed(0));
  const avgDaily  = parseFloat((totalVol / daysInMonth).toFixed(1));

  return { rows, totalVol, totalRev: parseFloat(totalRev.toFixed(2)), totalAnom, anomRate, efficiency, avgDaily };
}

function toCSV(device, rows) {
  const header = 'Tarih,Cihaz,Lokasyon,Damacana (19L),Bidon (5L),Hacim (L),Gelir (TL),Anomali';
  const lines = rows.map((r) =>
    `${r.date},${device.name},${device.location},${r.damacana},${r.bidon},${r.volume},${r.revenue},${r.anomaly}`
  );
  return [header, ...lines].join('\n');
}
function downloadCSV(content, filename) {
  const blob = new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ── Insight motoru ──────────────────────────────────────────────────────────
function generateInsights(device, stats, allStats) {
  const insights = [];
  const rank = [...allStats].sort((a, b) => b.totalVol - a.totalVol).findIndex((x) => x.id === device.id) + 1;
  const anomRank = [...allStats].sort((a, b) => b.anomRate - a.anomRate).findIndex((x) => x.id === device.id) + 1;

  if (rank === 1) insights.push({ type: 'success', icon: '🏆', title: 'En Yüksek Verimli Cihaz', body: `Bu dönemde en fazla dolum hacmine ulaşıldı (${stats.totalVol} L). Yoğun kullanım bölgesi — kredi takibi sık yapılmalı.` });
  else if (rank <= 3) insights.push({ type: 'info', icon: '📈', title: `Hacim Sıralaması: #${rank}`, body: `Aylık ${stats.totalVol} L ile tüm cihazlar arasında ${rank}. sıradadır.` });

  if (stats.anomRate === 0) {
    insights.push({ type: 'success', icon: '✅', title: 'Sıfır Anomali', body: 'Bu dönemde hiçbir motor anomalisi tespit edilmedi. Bakım periyoduna uyuluyor.' });
  } else if (anomRank === 1) {
    insights.push({ type: 'critical', icon: '🚨', title: `En Yüksek Anomali Oranı: %${stats.anomRate}`, body: `${stats.totalAnom} anomali tespit edildi. RO membran veya ön filtre kontrolü acilen önerilir. Filtre değişim tarihi kontrol edilmeli.` });
  } else if (stats.anomRate > 5) {
    insights.push({ type: 'warning', icon: '⚠️', title: `Yüksek Anomali Oranı: %${stats.anomRate}`, body: `${stats.totalAnom} motor anomalisi saptandı. Olası neden: Filtre tıkalı, düşük su baskısı veya röle aşınması. Önümüzdeki 2 haftada servis planlanmalı.` });
  }

  if (stats.efficiency >= 90) {
    insights.push({ type: 'success', icon: '⚡', title: `Motor Verimliliği: %${stats.efficiency}`, body: 'Motor beklenen sürelerde çalışıyor. Enerji tüketimi optimal.' });
  } else if (stats.efficiency < 75) {
    insights.push({ type: 'warning', icon: '🔧', title: `Düşük Motor Verimliliği: %${stats.efficiency}`, body: 'Motor normalden uzun süre çalışıyor. Su baskısı düşük olabilir (< 2.5 bar) ya da RO membran kirlenmiş. Basınç ölçümü önerilir.' });
  }

  if (stats.avgDaily > 200) {
    insights.push({ type: 'info', icon: '💧', title: 'Yoğun Kullanım Tespiti', body: `Günlük ortalama ${stats.avgDaily} L — standart kapasiteni üstünde. Ek kapasite veya ikinci cihaz değerlendirilebilir.` });
  } else if (stats.avgDaily < 50) {
    insights.push({ type: 'info', icon: '📉', title: 'Düşük Kullanım', body: `Günlük ortalama ${stats.avgDaily} L. Bu bölgedeki talep artırmak için promosyon veya fiyat revizyonu değerlendirilebilir.` });
  }

  const totalRevPerL = parseFloat((stats.totalRev / stats.totalVol).toFixed(2));
  insights.push({ type: 'info', icon: '💰', title: `Litre Başı Gelir: ${totalRevPerL} TL/L`, body: `Aylık toplam ${stats.totalRev} TL gelir, ${stats.totalVol} L dağıtım. Mevcut tarife: 1.00 TL/L.` });

  return insights;
}

// ── UI Bileşenleri ──────────────────────────────────────────────────────────
function InsightCard({ insight }) {
  const styles = {
    success:  { border: 'border-green-700/40',  bg: 'bg-green-900/20',  text: 'text-green-300',  sub: 'text-green-600' },
    warning:  { border: 'border-amber-700/40',  bg: 'bg-amber-900/20',  text: 'text-amber-300',  sub: 'text-amber-600' },
    critical: { border: 'border-red-700/40',    bg: 'bg-red-900/20',    text: 'text-red-300',    sub: 'text-red-600' },
    info:     { border: 'border-blue-700/30',   bg: 'bg-blue-900/10',   text: 'text-blue-300',   sub: 'text-blue-600' },
  }[insight.type] ?? { border: 'border-slate-700', bg: '', text: 'text-slate-300', sub: 'text-slate-500' };
  return (
    <div className={`rounded-xl border p-4 ${styles.border} ${styles.bg}`}>
      <div className="flex items-start gap-3">
        <span className="text-xl shrink-0 mt-0.5">{insight.icon}</span>
        <div>
          <p className={`text-sm font-semibold ${styles.text}`}>{insight.title}</p>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{insight.body}</p>
        </div>
      </div>
    </div>
  );
}

function StatBadge({ label, value, color = 'text-white' }) {
  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-3 text-center">
      <p className={`text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-xs text-slate-500 mt-0.5">{label}</p>
    </div>
  );
}

function FillTable({ rows }) {
  const [page, setPage] = useState(0);
  const perPage = 8;
  const slice = rows.slice(page * perPage, (page + 1) * perPage);
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-800/80">
              {['Tarih','Damacana','Bidon','Hacim (L)','Gelir (TL)','Durum'].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {slice.map((r) => (
              <tr key={r.date} className={`hover:bg-slate-800/40 transition-colors ${r.anomaly ? 'bg-amber-900/5' : ''}`}>
                <td className="px-4 py-2.5 text-slate-400 font-mono text-xs">{r.date}</td>
                <td className="px-4 py-2.5 text-cyan-400 font-semibold">{r.damacana}</td>
                <td className="px-4 py-2.5 text-violet-400 font-semibold">{r.bidon}</td>
                <td className="px-4 py-2.5 text-white font-bold">{r.volume} L</td>
                <td className="px-4 py-2.5 text-green-400 font-semibold">{r.revenue} TL</td>
                <td className="px-4 py-2.5">
                  {r.anomaly
                    ? <span className="text-xs bg-amber-900/60 text-amber-300 border border-amber-700/50 px-2 py-0.5 rounded-full">⚠️ Anomali</span>
                    : <span className="text-xs text-green-600">✓ Normal</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > perPage && (
        <div className="flex items-center justify-between mt-3 text-xs text-slate-500">
          <span>{page * perPage + 1}–{Math.min((page+1)*perPage, rows.length)} / {rows.length} gün</span>
          <div className="flex gap-2">
            <button disabled={page===0} onClick={() => setPage(p=>p-1)} className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg disabled:opacity-40 hover:bg-slate-700">← Önceki</button>
            <button disabled={(page+1)*perPage>=rows.length} onClick={() => setPage(p=>p+1)} className="px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg disabled:opacity-40 hover:bg-slate-700">Sonraki →</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Dönem karşılaştırma yardımcıları ────────────────────────────────────────
function delta(cur, prev) {
  if (!prev) return null;
  const pct = ((cur - prev) / prev * 100);
  return { pct: parseFloat(pct.toFixed(1)), up: pct >= 0 };
}

function DeltaBadge({ d }) {
  if (!d) return null;
  return (
    <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${d.up ? 'bg-green-900/40 text-green-400' : 'bg-red-900/40 text-red-400'}`}>
      {d.up ? '▲' : '▼'} {Math.abs(d.pct)}%
    </span>
  );
}

// Haftalık anomali skoru (0-100, yüksek = kötü)
function weeklyAnomalyScore(device, year, month) {
  const full = genDeviceMonthly(device, year, month);
  const days = full.rows.length;
  const halfIdx = Math.floor(days / 2);
  const thisWeekRows = full.rows.slice(halfIdx);
  const lastWeekRows = full.rows.slice(0, halfIdx);
  const thisAnomRate = thisWeekRows.filter((r) => r.anomaly).length / thisWeekRows.length * 100;
  const lastAnomRate = lastWeekRows.filter((r) => r.anomaly).length / lastWeekRows.length * 100;
  return { this: parseFloat(thisAnomRate.toFixed(1)), last: parseFloat(lastAnomRate.toFixed(1)) };
}

// ── Ana Sayfa ───────────────────────────────────────────────────────────────
export function Reports() {
  const [year,      setYear]      = useState(2026);
  const [month,     setMonth]     = useState(6);
  const [tab,       setTab]       = useState('overview'); // 'overview' | 'device' | 'compare'
  const [deviceIdx, setDeviceIdx] = useState(0);

  const selectedDevice = ALL_DEVICES[deviceIdx];

  // Tüm cihazların istatistikleri
  const allStats = useMemo(() =>
    ALL_DEVICES.map((d) => {
      const s = genDeviceMonthly(d, year, month);
      return { id: d.id, name: d.name, short: d.short, location: d.location, ...s };
    }),
  [year, month]);

  const selStats = allStats[deviceIdx];
  const insights = useMemo(() => generateInsights(selectedDevice, selStats, allStats), [deviceIdx, selStats, allStats]);

  const handleExport = () => {
    const { rows } = genDeviceMonthly(selectedDevice, year, month);
    downloadCSV(toCSV(selectedDevice, rows), `somatek-${selectedDevice.id}-${year}-${String(month).padStart(2,'0')}.csv`);
  };

  const sortedByVol = [...allStats].sort((a,b) => b.totalVol - a.totalVol);

  // Geçen ay istatistikleri
  const prevYear  = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevStats = useMemo(() =>
    ALL_DEVICES.map((d) => {
      const s = genDeviceMonthly(d, prevYear, prevMonth);
      return { id: d.id, ...s };
    }),
  [prevYear, prevMonth]);

  const curTotalVol  = allStats.reduce((a, s) => a + s.totalVol,  0);
  const prevTotalVol = prevStats.reduce((a, s) => a + s.totalVol, 0);
  const curTotalRev  = allStats.reduce((a, s) => a + s.totalRev,  0);
  const prevTotalRev = prevStats.reduce((a, s) => a + s.totalRev, 0);
  const curTotalAnom = allStats.reduce((a, s) => a + s.totalAnom, 0);
  const prevTotalAnom= prevStats.reduce((a, s) => a + s.totalAnom,0);

  const TARGET_GROWTH = 1.10;
  const targetVol = Math.round(prevTotalVol * TARGET_GROWTH);
  const targetRev = parseFloat((prevTotalRev * TARGET_GROWTH).toFixed(2));

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Raporlar</h1>
          <p className="text-sm text-slate-500 mt-0.5">Cihaz bazlı analiz, anomali tespiti ve verimlilik değerlendirmesi</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500">
            {MONTHS.map((m,i) => <option key={i+1} value={i+1}>{m}</option>)}
          </select>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-blue-500">
            {[2025,2026].map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {tab === 'device' && (
            <button onClick={handleExport}
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              CSV İndir
            </button>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 bg-slate-800 rounded-xl p-1 w-fit border border-slate-700">
        {[
          { key: 'overview', label: '📊 Genel Bakış' },
          { key: 'device',   label: '🔍 Cihaz Detayı' },
          { key: 'compare',  label: '⚖️ Karşılaştırma' },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.key ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── TAB: Genel Bakış ─────────────────────────────────────── */}
      {tab === 'overview' && (
        <>
          {/* Özet sayılar — dönem karşılaştırmalı */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Toplam Hacim',   cur: `${curTotalVol.toLocaleString()} L`, dlt: delta(curTotalVol, prevTotalVol),  target: `Hedef: ${targetVol.toLocaleString()} L`, color: 'text-blue-400',  pct: Math.round(curTotalVol / targetVol * 100) },
              { label: 'Toplam Gelir',   cur: `${curTotalRev.toFixed(0)} TL`,       dlt: delta(curTotalRev, prevTotalRev),  target: `Hedef: ${targetRev.toFixed(0)} TL`,       color: 'text-green-400', pct: Math.round(curTotalRev / targetRev * 100) },
              { label: 'Toplam Anomali', cur: curTotalAnom,                          dlt: delta(curTotalAnom, prevTotalAnom, true), target: `Geçen ay: ${prevTotalAnom}`,   color: 'text-amber-400', pct: null },
              { label: 'Aktif Cihaz',    cur: ALL_DEVICES.length,                   dlt: null,                               target: null,                                      color: 'text-cyan-400',  pct: null },
            ].map((s) => (
              <div key={s.label} className="bg-slate-800 rounded-xl border border-slate-700 p-4 text-center">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.cur}</p>
                  {s.dlt && <DeltaBadge d={s.dlt} />}
                </div>
                <p className="text-xs text-slate-500">{s.label}</p>
                {s.target && <p className="text-xs text-slate-600 mt-0.5">{s.target}</p>}
                {s.pct !== null && (
                  <div className="mt-2 h-1 bg-slate-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${s.pct >= 100 ? 'bg-green-500' : s.pct >= 80 ? 'bg-amber-500' : 'bg-blue-500'}`}
                      style={{ width: `${Math.min(100, s.pct)}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Haftalık Anomali Skoru */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">Haftalık Anomali Skoru</h2>
            <p className="text-xs text-slate-500 mb-4">Bu dönemin ikinci yarısı vs. ilk yarısı — yüksek = kötü</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {allStats.map((s) => {
                const ws = weeklyAnomalyScore(ALL_DEVICES.find(d=>d.id===s.id), year, month);
                const wDelta = delta(ws.this, ws.last);
                const color = ws.this === 0 ? 'text-green-400' : ws.this < 5 ? 'text-amber-400' : 'text-red-400';
                const borderColor = ws.this === 0 ? 'border-green-700/30' : ws.this < 5 ? 'border-amber-700/30' : 'border-red-700/30';
                return (
                  <div key={s.id} className={`bg-slate-700/40 rounded-xl border p-3 ${borderColor}`}>
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs font-semibold text-slate-300">{s.short}</p>
                      {wDelta && <DeltaBadge d={{ ...wDelta, up: !wDelta.up }} />}
                    </div>
                    <p className={`text-xl font-bold ${color}`}>%{ws.this}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Önceki: %{ws.last}</p>
                    <p className="text-xs text-slate-600">{s.location}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cihaz sıralama tablosu */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">Cihaz Sıralaması — {MONTHS[month-1]} {year}</h2>
            <p className="text-xs text-slate-500 mb-4">Hacme göre sıralanmış, tüm cihazlar</p>
            <div className="overflow-x-auto rounded-xl border border-slate-700/50">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-700 bg-slate-800/60">
                    {['#','Cihaz','Lokasyon','Hacim (L)','Gelir (TL)','Ort. Günlük','Anomali Oranı','Verimlilik'].map((h) => (
                      <th key={h} className="text-left px-3 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {sortedByVol.map((s, i) => (
                    <tr key={s.id}
                      className="hover:bg-slate-700/30 transition-colors cursor-pointer"
                      onClick={() => { setDeviceIdx(ALL_DEVICES.findIndex(d=>d.id===s.id)); setTab('device'); }}>
                      <td className="px-3 py-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          i===0 ? 'bg-yellow-500/20 text-yellow-400' : i===1 ? 'bg-slate-600/50 text-slate-300' : i===2 ? 'bg-orange-800/30 text-orange-400' : 'text-slate-600'
                        }`}>{i+1}</span>
                      </td>
                      <td className="px-3 py-3 text-white font-semibold">{s.name}</td>
                      <td className="px-3 py-3 text-slate-400 text-xs">{s.location}</td>
                      <td className="px-3 py-3 text-blue-400 font-bold">{s.totalVol.toLocaleString()} L</td>
                      <td className="px-3 py-3 text-green-400 font-semibold">{s.totalRev} TL</td>
                      <td className="px-3 py-3 text-slate-300">{s.avgDaily} L/gün</td>
                      <td className="px-3 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          s.anomRate === 0 ? 'bg-green-900/50 text-green-400'
                          : s.anomRate > 5 ? 'bg-red-900/50 text-red-400'
                          : 'bg-amber-900/50 text-amber-400'
                        }`}>
                          %{s.anomRate} ({s.totalAnom})
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-700 rounded-full overflow-hidden w-16">
                            <div className={`h-full rounded-full ${s.efficiency>=85?'bg-green-500':s.efficiency>=75?'bg-amber-500':'bg-red-500'}`}
                              style={{ width: `${s.efficiency}%` }} />
                          </div>
                          <span className="text-xs text-slate-400">%{s.efficiency}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-600 mt-3">💡 Satıra tıklayarak o cihazın detay raporuna geçebilirsiniz.</p>
          </div>
        </>
      )}

      {/* ── TAB: Cihaz Detayı ────────────────────────────────────── */}
      {tab === 'device' && (
        <>
          {/* Cihaz seçici */}
          <div className="flex flex-wrap gap-2">
            {ALL_DEVICES.map((d, i) => (
              <button key={d.id} onClick={() => setDeviceIdx(i)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all border ${
                  i === deviceIdx
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-900/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200'
                }`}>
                {d.short} — {d.location}
              </button>
            ))}
          </div>

          {/* Cihaz başlık */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-white font-bold text-lg">{selectedDevice.name} — {selectedDevice.location}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{selectedDevice.id} · {MONTHS[month-1]} {year} raporu</p>
              </div>
              <div className="flex gap-3">
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-400">{selStats.totalVol.toLocaleString()} L</p>
                  <p className="text-xs text-slate-500">toplam hacim</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-400">{selStats.totalRev} TL</p>
                  <p className="text-xs text-slate-500">toplam gelir</p>
                </div>
                <div className="text-center">
                  <p className={`text-2xl font-bold ${selStats.anomRate>5?'text-red-400':selStats.anomRate>0?'text-amber-400':'text-green-400'}`}>%{selStats.anomRate}</p>
                  <p className="text-xs text-slate-500">anomali oranı</p>
                </div>
                <div className="text-center">
                  <p className={`text-2xl font-bold ${selStats.efficiency>=85?'text-green-400':selStats.efficiency>=75?'text-amber-400':'text-red-400'}`}>%{selStats.efficiency}</p>
                  <p className="text-xs text-slate-500">motor verimliliği</p>
                </div>
              </div>
            </div>
          </div>

          {/* Insights */}
          <div>
            <h3 className="text-slate-300 font-semibold mb-3 flex items-center gap-2">
              <span>🧠</span> Otomatik Analiz & Öneriler
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {insights.map((ins, i) => <InsightCard key={i} insight={ins} />)}
            </div>
          </div>

          {/* Günlük hacim grafiği */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h3 className="text-slate-200 font-semibold mb-1">Günlük Dolum — {selectedDevice.name}</h3>
            <p className="text-xs text-slate-500 mb-4">Damacana + Bidon dağılımı</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={selStats.rows} barSize={8}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="day" tick={{ fill: '#475569', fontSize: 10 }} interval={4} />
                <YAxis tick={{ fill: '#475569', fontSize: 10 }} unit=" L" width={45} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v, name) => [`${v} L`, name === 'damacana' ? 'Damacana (19L)' : 'Bidon (5L)']} />
                <Legend formatter={(v) => v === 'damacana' ? 'Damacana (19L)' : 'Bidon (5L)'} wrapperStyle={{ fontSize: 12, color: '#94a3b8' }} />
                <Bar dataKey="damacana" fill="#22d3ee" radius={[3,3,0,0]} isAnimationActive={false} stackId="a" />
                <Bar dataKey="bidon"    fill="#8b5cf6" radius={[3,3,0,0]} isAnimationActive={false} stackId="a" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Günlük detay tablo */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h3 className="text-slate-200 font-semibold mb-4">Günlük Detay</h3>
            <FillTable rows={selStats.rows} />
          </div>
        </>
      )}

      {/* ── TAB: Karşılaştırma ───────────────────────────────────── */}
      {tab === 'compare' && (
        <>
          {/* Dönem karşılaştırması — bu ay vs geçen ay vs hedef */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">
              Dönemsel Karşılaştırma — {MONTHS[month-1]} {year}
              <span className="text-slate-500 font-normal text-sm ml-2">vs {MONTHS[prevMonth-1]} {prevYear}</span>
            </h2>
            <p className="text-xs text-slate-500 mb-4">Hedef: Geçen ayın %10 üstü · Tıklayarak cihaz detayına gidin</p>
            <div className="overflow-x-auto rounded-xl border border-slate-700/50">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-700 bg-slate-800/60">
                    {['Cihaz','Bu Ay','Geçen Ay','Δ%','Hedef','Durum'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {allStats.map((s) => {
                    const pStat = prevStats.find((p) => p.id === s.id);
                    const d = delta(s.totalVol, pStat?.totalVol);
                    const target = Math.round((pStat?.totalVol || s.totalVol) * TARGET_GROWTH);
                    const reached = s.totalVol >= target;
                    const pctOfTarget = Math.round(s.totalVol / target * 100);
                    return (
                      <tr key={s.id}
                        className="hover:bg-slate-700/30 transition-colors cursor-pointer"
                        onClick={() => { setDeviceIdx(ALL_DEVICES.findIndex(dd=>dd.id===s.id)); setTab('device'); }}>
                        <td className="px-4 py-3">
                          <p className="text-white font-semibold text-sm">{s.name}</p>
                          <p className="text-xs text-slate-500">{s.location}</p>
                        </td>
                        <td className="px-4 py-3 text-blue-400 font-bold">{s.totalVol.toLocaleString()} L</td>
                        <td className="px-4 py-3 text-slate-400">{pStat?.totalVol.toLocaleString()} L</td>
                        <td className="px-4 py-3">
                          {d && <DeltaBadge d={d} />}
                        </td>
                        <td className="px-4 py-3 text-slate-400">{target.toLocaleString()} L</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${reached ? 'bg-green-500' : pctOfTarget >= 80 ? 'bg-amber-500' : 'bg-red-500'}`}
                                style={{ width: `${Math.min(100, pctOfTarget)}%` }} />
                            </div>
                            <span className={`text-xs font-semibold ${reached ? 'text-green-400' : 'text-slate-400'}`}>
                              {reached ? '✓' : `%${pctOfTarget}`}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-700 bg-slate-800/40">
                    <td className="px-4 py-3 text-slate-400 font-semibold text-xs">TOPLAM</td>
                    <td className="px-4 py-3 text-blue-400 font-bold">{curTotalVol.toLocaleString()} L</td>
                    <td className="px-4 py-3 text-slate-400">{prevTotalVol.toLocaleString()} L</td>
                    <td className="px-4 py-3"><DeltaBadge d={delta(curTotalVol, prevTotalVol)} /></td>
                    <td className="px-4 py-3 text-slate-400">{targetVol.toLocaleString()} L</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-bold ${curTotalVol >= targetVol ? 'text-green-400' : 'text-amber-400'}`}>
                        {curTotalVol >= targetVol ? '✓ Hedefe Ulaşıldı' : `%${Math.round(curTotalVol/targetVol*100)} Tamamlandı`}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Hacim karşılaştırma */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">Cihaz Bazlı Hacim Karşılaştırması</h2>
            <p className="text-xs text-slate-500 mb-4">{MONTHS[month-1]} {year} — tüm cihazlar</p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={allStats} layout="vertical" barSize={14} margin={{ left: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" tick={{ fill: '#475569', fontSize: 10 }} unit=" L" />
                <YAxis dataKey="short" type="category" tick={{ fill: '#94a3b8', fontSize: 11 }} width={40} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`${v} L`, 'Hacim']} />
                <Bar dataKey="totalVol" fill="#3b82f6" radius={[0,4,4,0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Anomali karşılaştırma */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">Anomali Oranı Karşılaştırması</h2>
            <p className="text-xs text-slate-500 mb-4">Yüksek oran = bakım gereksinimi ↑</p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={[...allStats].sort((a,b)=>b.anomRate-a.anomRate)} layout="vertical" barSize={14} margin={{ left: 60 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" tick={{ fill: '#475569', fontSize: 10 }} unit="%" />
                <YAxis dataKey="short" type="category" tick={{ fill: '#94a3b8', fontSize: 11 }} width={40} />
                <Tooltip {...TOOLTIP_STYLE} formatter={(v) => [`%${v}`, 'Anomali Oranı']} />
                <Bar dataKey="anomRate" radius={[0,4,4,0]} isAnimationActive={false}>
                  {[...allStats].sort((a,b)=>b.anomRate-a.anomRate).map((s, i) => (
                    <Cell key={i} fill={s.anomRate > 5 ? '#ef4444' : s.anomRate > 0 ? '#f59e0b' : '#22c55e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Verimlilik radar */}
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5">
            <h2 className="text-slate-200 font-semibold mb-1">Verimlilik Skoru</h2>
            <p className="text-xs text-slate-500 mb-4">Hacim × motor verimliliği × anomalisizlik bileşik skoru</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {allStats.map((s) => {
                const score = Math.round((s.efficiency * 0.4) + ((100 - s.anomRate * 5) * 0.4) + (Math.min(s.avgDaily / 3, 20) * 0.2));
                const color = score >= 80 ? 'text-green-400' : score >= 60 ? 'text-amber-400' : 'text-red-400';
                const bg    = score >= 80 ? 'border-green-700/30' : score >= 60 ? 'border-amber-700/30' : 'border-red-700/30';
                return (
                  <div key={s.id} className={`bg-slate-700/50 rounded-xl border p-3 text-center cursor-pointer hover:bg-slate-700 transition-colors ${bg}`}
                    onClick={() => { setDeviceIdx(ALL_DEVICES.findIndex(d=>d.id===s.id)); setTab('device'); }}>
                    <p className={`text-2xl font-bold ${color}`}>{score}</p>
                    <p className="text-xs text-slate-400 font-medium mt-0.5">{s.name}</p>
                    <p className="text-xs text-slate-600">{s.location}</p>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-slate-600 mt-3">💡 Skora tıklayarak cihaz detayına gidin.</p>
          </div>
        </>
      )}
    </div>
  );
}
