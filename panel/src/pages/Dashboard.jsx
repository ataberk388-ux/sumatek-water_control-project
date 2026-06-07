import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AreaChart, Area, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDeviceStore } from '../store/deviceStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { useDemoSimulator } from '../hooks/useDemoSimulator';
import { TankGauge } from '../components/TankGauge';
import { DeviceAuthModal } from '../components/DeviceAuthModal';
import { VitaminDosageModal } from '../components/VitaminDosageModal';
import { LeakAlertBanner } from '../components/LeakAlertBanner';
import { MotorStatusCard } from '../components/MotorStatusCard';
import { FillProgressBar } from '../components/FillProgressBar';
import api from '../api/client';
import { formatDistanceToNow, format } from 'date-fns';
import { tr } from 'date-fns/locale';

// ── Icons ──────────────────────────────────────────────────────────────────
function Icon({ path, className = 'w-5 h-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

const ICONS = {
  drop:    'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z',
  bolt:    'M13 10V3L4 14h7v7l9-11h-7z',
  bell:    'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  wave:    'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
  pill:    'M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18',
  clock:   'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  check:   'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  warning: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
};

// ── KPI stat card ──────────────────────────────────────────────────────────
function StatCard({ icon, label, value, sub, accent, glow }) {
  return (
    <div className={`relative bg-slate-800 rounded-2xl p-4 border border-slate-700 overflow-hidden group hover:border-slate-600 transition-colors`}>
      {glow && (
        <div className={`absolute inset-0 opacity-5 ${glow}`} />
      )}
      <div className="relative flex items-start gap-3">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accent}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xl font-bold text-white tabular-nums leading-tight">{value}</p>
          <p className="text-xs text-slate-500 leading-tight">{label}</p>
          {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
        </div>
      </div>
    </div>
  );
}

// ── Alert severity badge ───────────────────────────────────────────────────
function AlertDot({ severity }) {
  const cls = severity === 'critical' ? 'bg-red-400' : severity === 'warning' ? 'bg-amber-400' : 'bg-blue-400';
  return <span className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${cls}`} />;
}

// ── Activity mini-feed ─────────────────────────────────────────────────────
function ActivityFeed({ alerts }) {
  if (alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-6 text-slate-600">
        <Icon path={ICONS.check} className="w-8 h-8 mb-2" />
        <p className="text-xs">Aktivite yok</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {alerts.map((a) => (
        <div key={a.id} className="flex gap-2 items-start">
          <AlertDot severity={a.severity} />
          <div className="min-w-0">
            <p className="text-xs text-slate-300 leading-snug line-clamp-2">{a.message}</p>
            <p className="text-xs text-slate-600 mt-0.5">
              {formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: tr })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Water quality card ─────────────────────────────────────────────────────
function WaterQualityCard({ wq }) {
  if (!wq) return null;
  const tdsColor = wq.tds < 50 ? 'text-green-400' : wq.tds < 150 ? 'text-amber-400' : 'text-red-400';
  const phColor  = wq.ph >= 6.5 && wq.ph <= 7.5 ? 'text-green-400' : 'text-amber-400';
  const tdsLabel = wq.tds < 50 ? 'Mükemmel' : wq.tds < 150 ? 'İyi' : 'Yüksek';
  const phLabel  = wq.ph >= 6.5 && wq.ph <= 7.5 ? 'Nötr' : wq.ph < 6.5 ? 'Asidik' : 'Bazik';
  return (
    <div className="bg-slate-700/50 rounded-xl p-3 border border-slate-600/30">
      <div className="flex items-center gap-1.5 mb-2">
        <span className="text-base">💧</span>
        <p className="text-xs text-slate-400 font-medium">Su Kalitesi</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <p className="text-xs text-slate-500">TDS</p>
          <p className={`text-base font-bold font-mono leading-tight ${tdsColor}`}>{wq.tds.toFixed(0)}</p>
          <p className="text-xs text-slate-600">ppm · {tdsLabel}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">pH</p>
          <p className={`text-base font-bold font-mono leading-tight ${phColor}`}>{wq.ph.toFixed(1)}</p>
          <p className="text-xs text-slate-600">{phLabel}</p>
        </div>
        {wq.temp != null && (
          <div>
            <p className="text-xs text-slate-500">Sıcaklık</p>
            <p className="text-base font-bold font-mono leading-tight text-orange-400">{wq.temp.toFixed(1)}°C</p>
            <p className="text-xs text-slate-600">su sıcaklığı</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Vitamin pump status ────────────────────────────────────────────────────
const CHANNEL_COLORS_MINI = { A: 'bg-blue-400', B: 'bg-emerald-400', C: 'bg-violet-400', D: 'bg-amber-400' };

function VitaminCard({ vitamin, device, onEdit }) {
  const active   = vitamin?.active;
  const channels = device?.config?.dosage_channels || {};
  const activeChannels = Object.entries(channels).filter(([, c]) => c.enabled);

  return (
    <div
      onClick={onEdit}
      className={`bg-slate-700/50 rounded-xl p-3 flex items-center gap-3 border transition-all duration-300 cursor-pointer hover:brightness-110 ${
        active ? 'border-purple-500/40 shadow-sm shadow-purple-900/30' : 'border-slate-600/30'
      }`}
    >
      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-base transition-all ${
        active ? 'bg-purple-500/20 ring-1 ring-purple-400 animate-pulse' : 'bg-slate-600/50'
      }`}>
        💊
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-400 font-medium">Vitamin Pompası</p>
        {activeChannels.length > 0 ? (
          <div className="flex items-center gap-1.5 mt-0.5">
            {activeChannels.map(([k, c]) => (
              <span key={k} className="flex items-center gap-1 text-xs text-slate-300">
                <div className={`w-1.5 h-1.5 rounded-full ${CHANNEL_COLORS_MINI[k]}`} />
                {c.name}
              </span>
            ))}
          </div>
        ) : active ? (
          <p className="text-xs text-purple-400 font-semibold animate-pulse">Dozaj yapılıyor...</p>
        ) : (
          <p className="text-xs text-slate-500">Kanal yapılandırılmadı · Düzenle</p>
        )}
      </div>
      <svg className="w-3.5 h-3.5 text-slate-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
      </svg>
    </div>
  );
}

// ── Tank diagnostic helpers ────────────────────────────────────────────────
function buildDiagnostics(liveData) {
  const level  = liveData.level ?? 50;
  const tds    = liveData.waterQuality?.tds;
  const ph     = liveData.waterQuality?.ph;
  const anomaly = liveData.motorAnomaly;
  const items  = [];

  // Level diagnostics
  if (level < 15) {
    items.push({
      icon: '🔴', toMaint: false,
      style: 'bg-red-900/20 border-red-700/40 text-red-300',
      title: 'Kritik depo seviyesi',
      body: `%${level.toFixed(0)} — Arıtma motoru devreye giriyor. Olası neden: yoğun dolum talebi veya şebeke kesilmesi.`,
    });
  } else if (level < 30) {
    items.push({
      icon: '🟡', toMaint: false,
      style: 'bg-amber-900/20 border-amber-700/40 text-amber-300',
      title: 'Düşük depo seviyesi',
      body: `%${level.toFixed(0)} — Motor yakında devreye girecek. Şebeke girişini kontrol edin.`,
    });
  }

  // Motor anomaly diagnostics
  if (anomaly === 'too_long') {
    items.push({
      icon: '⚠️', toMaint: true, filterId: 'ro_membrane',
      style: 'bg-amber-900/20 border-amber-700/40 text-amber-300',
      title: 'Motor anomalisi — Uzun çalışma',
      body: 'Arıtma motoru beklenen süreden uzun çalıştı. Olası neden: RO membran tıkalı veya su baskısı düşük (< 2.5 bar).',
    });
  } else if (anomaly === 'too_short') {
    items.push({
      icon: '⚠️', toMaint: false, filterId: null,
      style: 'bg-amber-900/20 border-amber-700/40 text-amber-300',
      title: 'Motor anomalisi — Erken duruş',
      body: 'Motor beklenmedik şekilde durdu. Olası neden: güç kesintisi, aşırı akım koruması veya röle arızası.',
    });
  }

  // TDS diagnostics
  if (tds != null) {
    if (tds > 100) {
      items.push({
        icon: '⚠️', toMaint: true, filterId: 'carbon',
        style: 'bg-amber-900/20 border-amber-700/40 text-amber-300',
        title: `TDS yüksek — ${tds.toFixed(0)} ppm`,
        body: 'Eşik: 50 ppm. Aktif karbon filtresi tıkalı olabilir. Filtre kontrolü önerilir.',
      });
    } else if (tds > 50) {
      items.push({
        icon: '🟡', toMaint: true, filterId: 'carbon',
        style: 'bg-yellow-900/10 border-yellow-700/30 text-yellow-300',
        title: `TDS izleniyor — ${tds.toFixed(0)} ppm`,
        body: 'Normal üst sınırında. Aktif karbon filtresinin kontrol edilmesi önerilir.',
      });
    }
  }

  // pH diagnostics
  if (ph != null && (ph < 6.5 || ph > 7.5)) {
    items.push({
      icon: '⚠️', toMaint: true, filterId: 'post_carbon',
      style: 'bg-amber-900/20 border-amber-700/40 text-amber-300',
      title: `pH ${ph < 6.5 ? 'asidik' : 'bazik'} — ${ph.toFixed(2)}`,
      body: ph < 6.5
        ? 'İdeal aralık dışında (6.5–7.5). Post karbon filtresi veya mineral katkısı gerekebilir.'
        : 'İdeal aralık dışında (6.5–7.5). Şebeke suyu kalitesi ve membran kontrolü önerilir.',
    });
  }

  // All OK
  if (items.length === 0) {
    items.push({
      icon: '✅', toMaint: false, filterId: null,
      style: 'bg-green-900/10 border-green-700/20 text-green-400',
      title: 'Sistem normal',
      body: tds != null
        ? `TDS ${tds.toFixed(0)} ppm, pH ${ph?.toFixed(1) ?? '?'} — tüm sensörler beklenen aralıkta.`
        : 'Tüm sensör değerleri beklenen aralıkta. Herhangi bir sorun tespit edilmedi.',
    });
  }

  return items;
}

// Alert banner: tankın üstünde su kalitesi/anomali uyarısı
function TankAlertBanner({ liveData, deviceId }) {
  const navigate = useNavigate();
  const wq       = liveData.waterQuality;
  const anomaly  = liveData.motorAnomaly;

  const tdsHigh = wq?.tds != null && wq.tds > 50;
  const phBad   = wq?.ph != null && (wq.ph < 6.5 || wq.ph > 7.5);
  const hasIssue = tdsHigh || phBad || anomaly === 'too_long';

  if (!hasIssue) return null;

  let label, detail, filterId;
  if (anomaly === 'too_long') {
    label = 'Motor anomalisi'; filterId = 'ro_membrane';
    detail = 'RO membran tıkalı olabilir — bakım önerilir';
  } else if (tdsHigh && phBad) {
    label = 'Su kalitesi kritik'; filterId = 'carbon';
    detail = `TDS ${wq.tds.toFixed(0)} ppm, pH ${wq.ph.toFixed(1)} — filtre kontrolü gerekli`;
  } else if (tdsHigh) {
    label = `TDS yüksek — ${wq.tds.toFixed(0)} ppm`; filterId = 'carbon';
    detail = 'Aktif karbon filtresi kontrol edilmeli';
  } else {
    label = `pH dengesi bozuk — ${wq.ph.toFixed(1)}`; filterId = 'post_carbon';
    detail = 'Post karbon filtresi kontrol edilmeli';
  }

  return (
    <button
      onClick={() => navigate(`/maintenance?device=${deviceId}&filter=${filterId}`)}
      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl
        bg-amber-900/30 border border-amber-600/50 text-amber-300
        hover:bg-amber-900/50 active:scale-95 transition-all text-left group"
    >
      <span className="text-base shrink-0 animate-pulse">⚠️</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold leading-tight">{label}</p>
        <p className="text-xs opacity-70 leading-tight truncate">{detail}</p>
      </div>
      <span className="text-xs opacity-50 shrink-0 group-hover:opacity-80 transition-opacity">Bakım →</span>
    </button>
  );
}

function TankDiagnostics({ liveData, deviceId }) {
  const navigate   = useNavigate();
  const CAPACITY_L = 200;
  const level      = liveData.level ?? 0;
  const filledL    = Math.round((level / 100) * CAPACITY_L);
  const emptyL     = CAPACITY_L - filledL;
  const diagnostics = buildDiagnostics(liveData);

  return (
    <div className="space-y-1.5 w-full">
      {/* Technical specs */}
      <div className="bg-slate-700/30 rounded-xl p-3 border border-slate-600/20">
        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-2">Depo Teknik</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          <div>
            <p className="text-xs text-slate-600">Kapasite</p>
            <p className="text-xs font-semibold text-slate-300">{CAPACITY_L} L</p>
          </div>
          <div>
            <p className="text-xs text-slate-600">HC-SR04 mesafe</p>
            <p className="text-xs font-semibold font-mono text-slate-300">{liveData.levelCm ?? '—'} cm</p>
          </div>
          <div>
            <p className="text-xs text-slate-600">Dolu hacim</p>
            <p className="text-xs font-semibold text-blue-400">{filledL} L</p>
          </div>
          <div>
            <p className="text-xs text-slate-600">Boş hacim</p>
            <p className="text-xs font-semibold text-slate-400">{emptyL} L</p>
          </div>
        </div>
      </div>

      {/* Diagnostic items */}
      <div className="space-y-1.5">
        {diagnostics.map((d, i) => (
          <div key={i}
            onClick={() => d.toMaint && navigate(`/maintenance?device=${deviceId}${d.filterId ? `&filter=${d.filterId}` : ''}`)}
            title={d.toMaint ? 'Bakım sekmesine git' : undefined}
            className={`rounded-xl px-3 py-2 border transition-all select-none ${d.style} ${
              d.toMaint ? 'cursor-pointer hover:brightness-110 active:scale-95' : 'cursor-default'
            }`}>
            <div className="flex items-start gap-2">
              <span className="shrink-0 text-sm mt-0.5">{d.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-xs leading-tight">{d.title}</p>
                <p className="text-xs opacity-70 mt-0.5 leading-snug">{d.body}</p>
                {d.toMaint && <p className="text-xs opacity-40 mt-0.5">Bakım sekmesine git →</p>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main device card ───────────────────────────────────────────────────────
function DeviceCard({ device, onAuth, onVitamin, highlighted }) {
  const qc             = useQueryClient();
  const liveData       = useDeviceStore((s) => s.liveData[device.device_id] || {});
  const levelHistory   = useDeviceStore((s) => s.levelHistory[device.device_id] || []);
  const fillProgress   = useDeviceStore((s) => s.fillProgress);
  const cfgOverride    = useDeviceStore((s) => s.configOverrides[device.device_id] || {});
  const recentAlerts   = useDeviceStore((s) =>
    s.alerts
      .filter((a) =>
        a.severity === 'warning' || a.severity === 'critical' ||
        a.type === 'fill_complete' || a.type === 'low_level' || a.type === 'maintenance_done'
      )
      .slice(0, 6)
  );

  // Store override, API config'in önüne geçer — tab değişiminde kaybolmaz
  const cfg         = { ...(device.config || {}), ...cfgOverride };
  const isActive    = cfg.active !== false;
  const inMaint     = cfg.maintenance === true;
  const fillEnabled = cfg.fill_enabled !== false;

  const activeFills = Object.entries(fillProgress).filter(([, v]) => v.deviceId === device.device_id);
  const isOnline    = isActive && !inMaint && liveData.lastUpdate && Date.now() - liveData.lastUpdate < 15000;
  const hasLeak     = liveData.leak;

  const { data: waterEntries } = useQuery({
    queryKey: ['water-entries', device.device_id],
    queryFn: () => api.get(`/devices/${device.device_id}/water-entries`).then((r) => r.data),
    refetchInterval: 60000,
  });
  const lastEntry = waterEntries?.[0];

  return (
    <div id={device.device_id} className={`relative bg-slate-800 rounded-2xl border transition-all duration-500 overflow-hidden ${
      highlighted
        ? 'border-blue-500 shadow-lg shadow-blue-900/40 ring-1 ring-blue-500/50'
        : hasLeak
        ? 'border-red-500 shadow-lg shadow-red-900/30 animate-pulse'
        : inMaint
        ? 'border-orange-700/40 opacity-80'
        : isOnline
        ? 'border-slate-700 shadow-lg shadow-black/20'
        : !isActive
        ? 'border-slate-700/30 opacity-60'
        : 'border-slate-700/50'
    }`}>
      {/* Device header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
            isOnline ? 'bg-green-500/15' : 'bg-slate-700'
          }`}>
            <Icon path={ICONS.drop} className={`w-4 h-4 ${isOnline ? 'text-green-400' : 'text-slate-500'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white">{device.name || device.device_id}</h2>
              <span className="relative flex h-2 w-2">
                {isOnline && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
                )}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isOnline ? 'bg-green-400' : 'bg-slate-600'}`} />
              </span>
            </div>
            {device.location && <p className="text-xs text-slate-500">{device.location}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {liveData.lastUpdate && isOnline && (
            <span className="text-xs text-slate-600 hidden sm:block">
              {formatDistanceToNow(liveData.lastUpdate, { addSuffix: true, locale: tr })}
            </span>
          )}
          {inMaint && (
            <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-orange-900/50 text-orange-400 border border-orange-800/40">
              🔧 Bakımda
            </span>
          )}
          {!inMaint && !isActive && (
            <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-slate-700 text-slate-500">
              Pasif
            </span>
          )}
          {!inMaint && isActive && (
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
              isOnline ? 'bg-green-900/50 text-green-400' : 'bg-slate-700 text-slate-500'
            }`}>
              {isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
            </span>
          )}
          {!fillEnabled && isActive && (
            <span className="text-xs px-2.5 py-1 rounded-full font-medium bg-red-900/40 text-red-400 border border-red-800/40">
              Dolum Kapalı
            </span>
          )}
          {/* Auth gear button */}
          <button
            onClick={() => onAuth(device)}
            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-300 hover:bg-slate-700 transition-all"
            title="Yetkilendirme Ayarları"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Maintenance overlay — tüm işlemleri görsel olarak durdurur */}
      {inMaint && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-900/75 backdrop-blur-[2px]">
          <div className="text-center">
            <div className="text-5xl mb-3 opacity-90">🔧</div>
            <p className="text-white font-bold text-lg">Bakım Modu</p>
            <p className="text-slate-400 text-sm mt-1">Tüm işlemler durduruldu</p>
            <p className="text-slate-500 text-xs mt-1 mb-4">{device.name}</p>
            <button
              onClick={() => {
                const patch = { maintenance: false, active: true };
                useDeviceStore.getState().setConfigOverride(device.device_id, patch);
                qc.setQueryData(['devices'], (old) =>
                  Array.isArray(old)
                    ? old.map((d) => d.device_id === device.device_id ? { ...d, config: { ...(d.config || {}), ...patch } } : d)
                    : old
                );
                api.patch(`/devices/${device.device_id}/config`, { key: 'maintenance', value: false }).catch(() => {});
                api.patch(`/devices/${device.device_id}/config`, { key: 'active',      value: true  }).catch(() => {});
              }}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 hover:border-white/40
                text-white text-sm font-medium rounded-xl transition-all active:scale-95"
            >
              Bakımdan Çıkar
            </button>
          </div>
        </div>
      )}

      {/* Leak banner */}
      {hasLeak && !inMaint && (
        <div className="mx-5 mt-4">
          <LeakAlertBanner deviceId={device.device_id} />
        </div>
      )}

      {/* Active fill progress bars — bakımdaysa gösterme */}
      {!inMaint && activeFills.map(([sessionId, fill]) => (
        <div key={sessionId} className="mx-5 mt-4">
          <FillProgressBar
            sessionId={sessionId}
            deviceId={device.device_id}
            type={fill.type}
            percent={fill.percent}
            liters={fill.liters}
            targetL={fill.targetL}
          />
        </div>
      ))}

      {/* Main 3-col content */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-700/50 p-5 gap-y-5">

        {/* Column 1: Tank gauge + diagnostics */}
        <div className="flex flex-col items-center gap-3 pb-5 md:pb-0 md:pr-5">
          {/* Alert banner — tankın hemen üstünde */}
          <TankAlertBanner liveData={liveData} deviceId={device.device_id} />
          <TankGauge percent={liveData.level ?? 0} />
          <TankDiagnostics liveData={liveData} deviceId={device.device_id} />
        </div>

        {/* Column 2: Metrics */}
        <div className="flex flex-col gap-3 md:px-5">
          {/* Motor */}
          <MotorStatusCard
            state={liveData.motor || 'idle'}
            runtimeS={liveData.runtimeS || 0}
            anomaly={liveData.motorAnomaly || null}
          />

          {/* Flow + Water entry row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-slate-700/50 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-1">Son Akış</p>
              <p className="text-lg font-bold font-mono text-cyan-400">
                {liveData.lastFlow != null ? liveData.lastFlow.toFixed(2) : '—'}
              </p>
              <p className="text-xs text-slate-600">litre</p>
            </div>
            <div className="bg-slate-700/50 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-1">Su Girişi</p>
              {lastEntry ? (
                <>
                  <p className="text-lg font-bold text-white">
                    {format(new Date(lastEntry.started_at), 'HH:mm', { locale: tr })}
                  </p>
                  <p className="text-xs text-slate-600">
                    {format(new Date(lastEntry.started_at), 'dd MMM', { locale: tr })}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-lg font-bold text-white">08:30</p>
                  <p className="text-xs text-slate-600">demo verisi</p>
                </>
              )}
            </div>
          </div>

          {/* Vitamin pump */}
          <VitaminCard vitamin={liveData.vitamin} device={{ ...device, config: cfg }} onEdit={() => onVitamin(device)} />

          {/* Water quality */}
          <WaterQualityCard wq={liveData.waterQuality} />
        </div>

        {/* Column 3: Activity feed + sparkline */}
        <div className="flex flex-col gap-3 md:pl-5">
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Son Aktivite</p>
          <ActivityFeed alerts={recentAlerts} />

          {/* Sparkline at bottom */}
          {levelHistory.length > 2 && (
            <div className="mt-auto pt-3 border-t border-slate-700/50">
              <p className="text-xs text-slate-600 mb-1">Seviye geçmişi</p>
              <div className="h-14">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={levelHistory} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id={`g-${device.device_id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#3b82f6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}    />
                      </linearGradient>
                    </defs>
                    <YAxis domain={[0, 100]} hide />
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 6, fontSize: 10 }}
                      formatter={(v) => [`${v.toFixed(1)}%`, 'Seviye']}
                      labelFormatter={() => ''}
                    />
                    <Area
                      type="monotone"
                      dataKey="v"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fill={`url(#g-${device.device_id})`}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hızlı Aksiyonlar — card altı */}
      <QuickActions device={device} liveData={liveData} onAuth={onAuth} />
    </div>
  );
}

// ── Quick action bar ───────────────────────────────────────────────────────
function QuickActions({ device, liveData, onAuth }) {
  const navigate = useNavigate();
  const hasIssue = liveData.motorAnomaly || (liveData.waterQuality?.tds > 50) || (liveData.waterQuality?.ph < 6.5) || (liveData.waterQuality?.ph > 7.5);

  return (
    <div className="flex items-center gap-2 px-5 py-3 border-t border-slate-700/40 bg-slate-800/40">
      <button
        onClick={() => navigate('/reports')}
        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-700 transition-all"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        Rapor
      </button>
      <button
        onClick={() => navigate('/analytics')}
        className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-slate-700 transition-all"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
        </svg>
        Analitik
      </button>
      <button
        onClick={() => navigate(`/maintenance?device=${device.device_id}`)}
        className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg transition-all ${
          hasIssue
            ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-900/30 font-medium'
            : 'text-slate-400 hover:text-white hover:bg-slate-700'
        }`}
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        Bakım{hasIssue && ' ⚠️'}
      </button>
      <div className="ml-auto">
        <button
          onClick={() => onAuth(device)}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 px-3 py-1.5 rounded-lg hover:bg-slate-700 transition-all"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          Yetkilendirme
        </button>
      </div>
    </div>
  );
}

// ── Dashboard root ─────────────────────────────────────────────────────────
export function Dashboard() {
  const { devices, setDevices, handleWsMessage } = useDeviceStore();
  const alertCount  = useDeviceStore((s) => s.alerts.filter((a) => !a.acknowledged_at).length);
  const demoStats   = useDeviceStore((s) => s.demoStats);
  const liveDataMap = useDeviceStore((s) => s.liveData);
  const [authDevice,    setAuthDevice]    = useState(null);
  const [vitaminDevice, setVitaminDevice] = useState(null);
  const [searchParams] = useSearchParams();
  const targetDevice   = searchParams.get('device');

  const { data } = useQuery({
    queryKey: ['devices'],
    queryFn: () => api.get('/devices').then((r) => r.data),
    refetchInterval: 300000,  // 5 dakika — sık refetch eski config'i ezmesin
    staleTime: 300000,
  });

  useEffect(() => { if (data) setDevices(data); }, [data]);

  const deviceList = (data || devices).filter(
    (d) => !['device_010', 'device_011', 'device_012'].includes(d.device_id)
  );

  // Haritadan yönlendirme: hedef cihaza scroll yap + kısa süre vurgula
  useEffect(() => {
    if (!targetDevice || deviceList.length === 0) return;
    const el = document.getElementById(targetDevice);
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
  }, [targetDevice, deviceList.length]);

  // Pick first device for KPI summary
  const firstDeviceId = deviceList[0]?.device_id;
  const live = firstDeviceId ? (liveDataMap[firstDeviceId] || {}) : {};
  const motorRunning = live.motor === 'running';

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Demo mode banner */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Sistem izleme ve kontrol paneli</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 bg-blue-900/40 border border-blue-700/50 text-blue-300 text-xs font-medium px-3 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            Demo Modu — Simüle Verisi
          </span>
          <span className="inline-flex items-center gap-1.5 bg-green-900/40 border border-green-700/50 text-green-300 text-xs font-medium px-3 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping" />
            Canlı
          </span>
        </div>
      </div>

      {/* KPI stat row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={<Icon path={ICONS.drop} className="w-4 h-4 text-blue-400" />}
          accent="bg-blue-500/15"
          glow="bg-blue-500"
          label="Bugünkü Dolum"
          value={demoStats.fillsToday}
          sub="dolum işlemi"
        />
        <StatCard
          icon={<Icon path={ICONS.bolt} className="w-4 h-4 text-green-400" />}
          accent={motorRunning ? 'bg-green-500/20' : 'bg-slate-700'}
          glow={motorRunning ? 'bg-green-500' : undefined}
          label="Motor Durumu"
          value={motorRunning ? 'Çalışıyor' : 'Beklemede'}
          sub={motorRunning ? `${Math.round(live.runtimeS ?? 0)}s` : 'hazır'}
        />
        <StatCard
          icon={<Icon path={ICONS.bell} className="w-4 h-4 text-amber-400" />}
          accent="bg-amber-500/15"
          glow="bg-amber-500"
          label="Aktif Uyarı"
          value={alertCount}
          sub="onaylanmamış"
        />
        <StatCard
          icon={<Icon path={ICONS.wave} className="w-4 h-4 text-cyan-400" />}
          accent="bg-cyan-500/15"
          glow="bg-cyan-500"
          label="Bugünkü Hacim"
          value={`${demoStats.volumeToday} L`}
          sub="toplam dağıtılan"
        />
      </div>

      {/* Device cards */}
      {deviceList.length === 0 ? (
        <div className="bg-slate-800 rounded-2xl p-16 text-center border border-slate-700">
          <Icon path={ICONS.drop} className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 font-medium">Henüz kayıtlı cihaz yok</p>
          <p className="text-slate-600 text-sm mt-1">İlk ESP32 cihazını bağladığınızda buraya görünecek</p>
        </div>
      ) : (
        deviceList.map((device) => (
          <DeviceCard key={device.device_id} device={device} onAuth={setAuthDevice} onVitamin={setVitaminDevice} highlighted={targetDevice === device.device_id} />
        ))
      )}

      {/* Vitamin dosage modal */}
      {vitaminDevice && (
        <VitaminDosageModal device={vitaminDevice} onClose={() => setVitaminDevice(null)} />
      )}

      {/* Authorization modal */}
      {authDevice && (
        <DeviceAuthModal
          device={authDevice}
          onClose={() => setAuthDevice(null)}
        />
      )}
    </div>
  );
}
