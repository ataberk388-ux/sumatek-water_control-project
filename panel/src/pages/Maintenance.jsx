import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { differenceInDays, addDays, format, parseISO } from 'date-fns';
import { tr } from 'date-fns/locale';
import { useDeviceStore } from '../store/deviceStore';
import { useNavigate } from 'react-router-dom';

const TODAY = new Date();

const DEVICES = [
  { id: 'device_001', name: 'Cihaz 1 — Kadıköy' },
  { id: 'device_002', name: 'Cihaz 2 — Beşiktaş' },
  { id: 'device_003', name: 'Cihaz 3 — Üsküdar' },
  { id: 'device_004', name: 'Cihaz 4 — Şişli' },
  { id: 'device_005', name: 'Cihaz 5 — Ataşehir' },
  { id: 'device_006', name: 'Cihaz 6 — Maltepe' },
  { id: 'device_007', name: 'Cihaz 7 — Pendik' },
  { id: 'device_008', name: 'Cihaz 8 — Bağcılar' },
];

/*
  PROFILES — DEVICE_WQ_SEED ile uyumlu:
  device_003 → TDS ~55+ (orta yüksek)  → aktif karbon gecikmiş
  device_005 → TDS ~75+ + pH asidik    → aktif karbon + post karbon gecikmiş
  device_007 → TDS ~42-60 (hafif yüksek) → aktif karbon yaklaşıyor
  Diğerleri  → TDS normal               → tüm filtreler tamam/hafif uyarı
*/
const PROFILES = {
  device_001: {
    pre_filter: '2025-12-10', carbon: '2025-09-15',
    ro_membrane: '2025-06-01', post_carbon: '2025-09-15', uv_lamp: '2025-11-20',
  },
  device_002: {
    pre_filter: '2026-02-15', carbon: '2025-10-20',
    ro_membrane: '2025-04-10', post_carbon: '2025-10-20', uv_lamp: '2026-01-08',
  },
  // TDS ~55+ → aktif karbon gecikmiş (365 gün, son değişim Nisan 2025 = Nisan 2026 vadesi = gecikmiş)
  device_003: {
    pre_filter: '2026-01-05', carbon: '2025-04-12',
    ro_membrane: '2024-08-20', post_carbon: '2025-08-01', uv_lamp: '2025-10-30',
  },
  device_004: {
    pre_filter: '2026-03-01', carbon: '2025-11-25',
    ro_membrane: '2025-05-15', post_carbon: '2025-11-25', uv_lamp: '2026-02-14',
  },
  // TDS ~75+ + pH asidik → aktif karbon GECİKMİŞ + post karbon GECİKMİŞ
  device_005: {
    pre_filter: '2025-10-20', carbon: '2025-02-08',
    ro_membrane: '2024-07-01', post_carbon: '2025-03-15', uv_lamp: '2025-09-10',
  },
  device_006: {
    pre_filter: '2026-04-01', carbon: '2025-12-10',
    ro_membrane: '2025-06-20', post_carbon: '2025-12-10', uv_lamp: '2026-03-05',
  },
  // TDS ~42-60 → aktif karbon yaklaşıyor (değişim Haziran 2025 → vadesi Haziran 2026 = yaklaşıyor)
  device_007: {
    pre_filter: '2026-01-18', carbon: '2025-06-18',
    ro_membrane: '2025-02-28', post_carbon: '2025-07-10', uv_lamp: '2025-12-22',
  },
  device_008: {
    pre_filter: '2026-05-10', carbon: '2026-01-30',
    ro_membrane: '2025-08-15', post_carbon: '2026-01-30', uv_lamp: '2026-04-01',
  },
};

function buildItems(deviceId) {
  const p = PROFILES[deviceId] || PROFILES['device_001'];
  return [
    { id: 'pre_filter',  name: 'Ön Filtre',   icon: '🔵', intervalDays: 180, lastChanged: p.pre_filter,  description: 'Kaba kir, kum ve tortu tutar — tüm filtreleri korur',        warnDays: 14 },
    { id: 'carbon',      name: 'Aktif Karbon', icon: '⚫', intervalDays: 365, lastChanged: p.carbon,      description: 'Koku, tat ve kloru giderir — TDS değerini doğrudan etkiler', warnDays: 30 },
    { id: 'ro_membrane', name: 'RO Membran',   icon: '🟣', intervalDays: 730, lastChanged: p.ro_membrane, description: 'Ana arıtma filtresi — 0.0001 mikron gözenek boyutu',          warnDays: 60 },
    { id: 'post_carbon', name: 'Post Karbon',  icon: '🟤', intervalDays: 365, lastChanged: p.post_carbon, description: 'Son tatlandırma — pH dengesini ve tadı etkiler',             warnDays: 30 },
    { id: 'uv_lamp',     name: 'UV Lamba',     icon: '💜', intervalDays: 365, lastChanged: p.uv_lamp,     description: 'Bakteri ve virüs sterilizasyonu — 254 nm UV-C',              warnDays: 30 },
  ];
}

function getStatus(item) {
  const dueDate  = addDays(parseISO(item.lastChanged), item.intervalDays);
  const daysLeft = differenceInDays(dueDate, TODAY);
  if (daysLeft <= 0)             return { key: 'overdue', label: 'Gecikmiş',    color: 'red' };
  if (daysLeft <= item.warnDays) return { key: 'warning', label: 'Yaklaşıyor', color: 'amber' };
  return                                { key: 'ok',      label: 'Tamam',       color: 'green' };
}

const COLOR = {
  red:   { badge: 'bg-red-900/60 text-red-300 border-red-700/50',       bar: 'bg-red-500',   ring: 'ring-red-500/40' },
  amber: { badge: 'bg-amber-900/60 text-amber-300 border-amber-700/50', bar: 'bg-amber-500', ring: 'ring-amber-500/40' },
  green: { badge: 'bg-green-900/60 text-green-300 border-green-700/50', bar: 'bg-green-500', ring: 'ring-green-500/20' },
};

function MaintenanceRow({ item, onMarkDone, highlighted }) {
  const dueDate  = addDays(parseISO(item.lastChanged), item.intervalDays);
  const daysLeft = differenceInDays(dueDate, TODAY);
  const progress = Math.max(0, Math.min(100, ((item.intervalDays - Math.max(0, daysLeft)) / item.intervalDays) * 100));
  const status   = getStatus(item);
  const c        = COLOR[status.color];

  return (
    <div className={`bg-slate-800 rounded-2xl border border-slate-700 p-5 transition-all duration-300
      ${status.key !== 'ok' ? `ring-1 ${c.ring}` : ''}
      ${highlighted ? 'ring-2 ring-blue-500 shadow-lg shadow-blue-900/30 scale-[1.01]' : ''}
    `}>
      {highlighted && (
        <div className="flex items-center gap-2 mb-3 text-xs text-blue-400 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping inline-block" />
          Dashboard'dan yönlendirildi — bu filtre kontrol edilmeli
        </div>
      )}
      <div className="flex items-start justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{item.icon}</span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-white font-semibold">{item.name}</h3>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${c.badge}`}>{status.label}</span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
          </div>
        </div>
        <button
          onClick={() => onMarkDone(item.id)}
          className="shrink-0 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-slate-600 transition-all"
        >
          Değiştirildi
        </button>
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-slate-500">
          <span>Son değişim: {format(parseISO(item.lastChanged), 'd MMM yyyy', { locale: tr })}</span>
          <span className={daysLeft <= 0 ? 'text-red-400 font-semibold' : daysLeft <= item.warnDays ? 'text-amber-400 font-semibold' : 'text-slate-400'}>
            {daysLeft <= 0 ? `${Math.abs(daysLeft)} gün geçti!` : `${daysLeft} gün kaldı`}
          </span>
        </div>
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-700 ${c.bar}`} style={{ width: `${progress}%` }} />
        </div>
        <div className="flex justify-between text-xs text-slate-600">
          <span>{item.intervalDays} günlük periyot</span>
          <span>Hedef: {format(dueDate, 'd MMM yyyy', { locale: tr })}</span>
        </div>
      </div>
    </div>
  );
}

// ── Tahmine Dayalı Bakım ─────────────────────────────────────────────────────
const TDS_THRESHOLDS = {
  device_003: 55, device_005: 75, device_007: 42,
};

function PredictivePanel({ urlDevice, storeItems }) {
  const liveData = useDeviceStore((s) => s.liveData);
  const navigate = useNavigate();

  // Önümüzdeki 30 gün içinde dolacak filtreler (tüm cihazlar)
  const upcoming = [];
  DEVICES.forEach((dev) => {
    const overrides = storeItems[dev.id] || {};
    const items = buildItems(dev.id).map((it) =>
      overrides[it.id] ? { ...it, lastChanged: overrides[it.id] } : it
    );
    items.forEach((item) => {
      const dueDate  = addDays(parseISO(item.lastChanged), item.intervalDays);
      const daysLeft = differenceInDays(dueDate, TODAY);
      if (daysLeft <= 30 && daysLeft >= 0) {
        upcoming.push({ dev, item, daysLeft });
      } else if (daysLeft < 0) {
        upcoming.push({ dev, item, daysLeft });
      }
    });
  });

  upcoming.sort((a, b) => a.daysLeft - b.daysLeft);

  // TDS bazlı RO membran tahminleri
  const tdsPredictions = DEVICES.map((dev) => {
    const tds = liveData[dev.id]?.waterQuality?.tds;
    const threshold = TDS_THRESHOLDS[dev.id];
    if (!tds || !threshold || tds < threshold) return null;
    const excess = tds - threshold;
    const urgency = excess > 40 ? 'critical' : excess > 15 ? 'warning' : 'info';
    return { dev, tds, urgency, excess };
  }).filter(Boolean);

  if (upcoming.length === 0 && tdsPredictions.length === 0) return null;

  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-base">🔮</span>
        <h2 className="text-slate-200 font-semibold">Tahmine Dayalı Bakım</h2>
        <span className="text-xs text-slate-500 ml-1">— otomatik hesaplanan öngörüler</span>
      </div>

      {/* Yaklaşan / gecikmiş filtreler */}
      {upcoming.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-2">Önümüzdeki 30 Gün / Gecikmiş</p>
          <div className="space-y-2">
            {upcoming.slice(0, 6).map(({ dev, item, daysLeft }) => {
              const isOverdue = daysLeft < 0;
              const isUrgent  = daysLeft <= 7 && daysLeft >= 0;
              return (
                <div key={`${dev.id}-${item.id}`}
                  className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border cursor-pointer hover:opacity-90 transition-opacity ${
                    isOverdue ? 'bg-red-900/20 border-red-700/40' :
                    isUrgent  ? 'bg-amber-900/20 border-amber-700/40' :
                                'bg-slate-700/40 border-slate-600/40'
                  }`}
                  onClick={() => navigate(`/maintenance?device=${dev.id}&filter=${item.id}`)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-200 truncate">{dev.name} — {item.name}</p>
                      <p className="text-xs text-slate-500 truncate">{dev.location}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`text-xs font-bold ${isOverdue ? 'text-red-400' : isUrgent ? 'text-amber-400' : 'text-slate-300'}`}>
                      {isOverdue ? `${Math.abs(daysLeft)} gün geçti!` : `${daysLeft} gün kaldı`}
                    </p>
                    <p className="text-xs text-blue-400">→ Bakım</p>
                  </div>
                </div>
              );
            })}
            {upcoming.length > 6 && (
              <p className="text-xs text-slate-600 text-center">+{upcoming.length - 6} daha</p>
            )}
          </div>
        </div>
      )}

      {/* TDS bazlı tahminler */}
      {tdsPredictions.length > 0 && (
        <div>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-2">TDS Trend Analizi — RO Membran</p>
          <div className="space-y-2">
            {tdsPredictions.map(({ dev, tds, urgency, excess }) => (
              <div key={dev.id}
                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border ${
                  urgency === 'critical' ? 'bg-red-900/20 border-red-700/40' :
                  urgency === 'warning'  ? 'bg-amber-900/20 border-amber-700/40' :
                                           'bg-blue-900/10 border-blue-700/30'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-slate-200">{dev.name} — RO Membran</p>
                  <p className="text-xs text-slate-500">TDS: <span className={urgency === 'critical' ? 'text-red-400' : 'text-amber-400'}>{tds.toFixed(0)} ppm</span> (eşiğin {excess.toFixed(0)} ppm üstü)</p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`text-xs font-bold ${urgency === 'critical' ? 'text-red-400' : urgency === 'warning' ? 'text-amber-400' : 'text-blue-400'}`}>
                    {urgency === 'critical' ? '⚠️ Acil' : urgency === 'warning' ? '⚠️ Kontrol' : 'İzle'}
                  </p>
                  <p className="text-xs text-slate-500">Sipariş önerisi</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

let _alertId = 800;

export function Maintenance() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlDevice = searchParams.get('device') || 'device_001';
  const urlFilter = searchParams.get('filter') || null;
  const deviceInfo = DEVICES.find((d) => d.id === urlDevice) || DEVICES[0];

  const [itemsByDevice, setItemsByDevice] = useState({});
  const highlightRef = useRef(null);

  // Store'dan kalıcı tarih overrides'ları oku
  const storeItems = useDeviceStore((s) => s.maintenanceItems);

  const getItems = (devId) => {
    const base = itemsByDevice[devId] || buildItems(devId);
    const overrides = storeItems[devId] || {};
    if (Object.keys(overrides).length === 0) return base;
    return base.map((it) => overrides[it.id] ? { ...it, lastChanged: overrides[it.id] } : it);
  };
  const items = getItems(urlDevice);

  // Vurgulanan filtreye scroll et
  useEffect(() => {
    if (urlFilter && highlightRef.current) {
      const timeout = setTimeout(() => {
        highlightRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 200);
      return () => clearTimeout(timeout);
    }
  }, [urlFilter, urlDevice]);

  const markDone = (id) => {
    const item = items.find((i) => i.id === id);
    const today = format(TODAY, 'yyyy-MM-dd');

    // Kalıcı override — tab değişimlerinde hayatta kalır
    useDeviceStore.getState().setMaintenanceItem(urlDevice, id, today);

    setItemsByDevice((prev) => ({
      ...prev,
      [urlDevice]: (prev[urlDevice] || buildItems(urlDevice)).map(
        (it) => it.id === id ? { ...it, lastChanged: today } : it
      ),
    }));
    if (item) {
      useDeviceStore.getState().handleWsMessage({
        type: 'alert',
        payload: {
          id: ++_alertId,
          device_id: urlDevice,
          created_at: new Date().toISOString(),
          acknowledged_at: null,
          type: 'maintenance_done',
          severity: 'info',
          message: `${deviceInfo.name}: ${item.name} değiştirildi — sistem normal çalışmaya hazır.`,
        },
      });
    }
  };

  const overdueCount = items.filter((i) => getStatus(i).key === 'overdue').length;
  const warningCount = items.filter((i) => getStatus(i).key === 'warning').length;
  const okCount      = items.filter((i) => getStatus(i).key === 'ok').length;

  const sorted = [...items].sort((a, b) => {
    const order = { overdue: 0, warning: 1, ok: 2 };
    // Vurgulanan filtre her zaman en üste
    if (urlFilter) {
      if (a.id === urlFilter) return -1;
      if (b.id === urlFilter) return 1;
    }
    return order[getStatus(a).key] - order[getStatus(b).key];
  });

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Bakım Takvimi</h1>
          <p className="text-sm text-slate-500 mt-0.5">Filtre ve bileşen değişim tarihleri</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {overdueCount > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-red-900/40 border border-red-700/50 text-red-300 text-xs font-medium px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
              {overdueCount} gecikmiş
            </span>
          )}
          {warningCount > 0 && (
            <span className="inline-flex items-center gap-1.5 bg-amber-900/40 border border-amber-700/50 text-amber-300 text-xs font-medium px-3 py-1.5 rounded-full">
              ⚠️ {warningCount} yaklaşıyor
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 bg-green-900/40 border border-green-700/50 text-green-300 text-xs font-medium px-3 py-1.5 rounded-full">
            ✓ {okCount} tamam
          </span>
        </div>
      </div>

      {/* Tahmine Dayalı Bakım */}
      <PredictivePanel urlDevice={urlDevice} storeItems={storeItems} />

      {/* Cihaz seçici */}
      <div className="flex flex-wrap gap-2">
        {DEVICES.map((d) => (
          <button key={d.id}
            onClick={() => setSearchParams({ device: d.id })}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all border ${
              d.id === urlDevice
                ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-900/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700 hover:text-slate-200'
            }`}
          >
            {d.name}
          </button>
        ))}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-slate-800 rounded-2xl border border-red-700/30 p-4 text-center">
          <p className="text-3xl font-bold text-red-400">{overdueCount}</p>
          <p className="text-xs text-slate-500 mt-1">Gecikmiş</p>
        </div>
        <div className="bg-slate-800 rounded-2xl border border-amber-700/30 p-4 text-center">
          <p className="text-3xl font-bold text-amber-400">{warningCount}</p>
          <p className="text-xs text-slate-500 mt-1">Yaklaşıyor</p>
        </div>
        <div className="bg-slate-800 rounded-2xl border border-green-700/30 p-4 text-center">
          <p className="text-3xl font-bold text-green-400">{okCount}</p>
          <p className="text-xs text-slate-500 mt-1">Tamam</p>
        </div>
      </div>

      {/* Items */}
      <div className="space-y-4">
        {sorted.map((item) => {
          const isHighlighted = item.id === urlFilter;
          return (
            <div key={item.id} ref={isHighlighted ? highlightRef : null}>
              <MaintenanceRow item={item} onMarkDone={markDone} highlighted={isHighlighted} />
            </div>
          );
        })}
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-4 text-sm text-slate-500">
        💡 <strong className="text-slate-400">Not:</strong> "Değiştirildi" butonuna basmak değişim tarihini bugüne günceller. Gerçek entegrasyonda bu tarih otomatik kaydedilir.
      </div>
    </div>
  );
}
