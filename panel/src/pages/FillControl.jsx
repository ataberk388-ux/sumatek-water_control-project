import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { formatDistanceToNow, format } from 'date-fns';
import { tr } from 'date-fns/locale';
import api from '../api/client';
import { useDeviceStore } from '../store/deviceStore';
import { FillProgressBar } from '../components/FillProgressBar';

// ── Status badge ───────────────────────────────────────────────────────────
const STATUS_STYLE = {
  complete:  'bg-green-900/60 text-green-300 border-green-800/50',
  running:   'bg-blue-900/60 text-blue-300 border-blue-800/50',
  cancelled: 'bg-slate-700 text-slate-400 border-slate-600',
  failed:    'bg-red-900/60 text-red-300 border-red-800/50',
};
const STATUS_LABEL = {
  complete: 'Tamamlandı', running: 'Çalışıyor', cancelled: 'İptal', failed: 'Hata',
};

function StatusBadge({ status }) {
  const cls = STATUS_STYLE[status] || STATUS_STYLE.cancelled;
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cls}`}>
      {STATUS_LABEL[status] || status}
    </span>
  );
}

// ── Device selection card ──────────────────────────────────────────────────
function DeviceCard({ device, selected, onClick, liveData }) {
  const isOnline = liveData?.lastUpdate && Date.now() - liveData.lastUpdate < 15000;
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-4 rounded-2xl border-2 transition-all duration-200 ${
        selected
          ? 'border-blue-500 bg-blue-900/20 shadow-lg shadow-blue-900/20'
          : 'border-slate-700 bg-slate-800/60 hover:border-slate-600 hover:bg-slate-800'
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className={`text-sm font-bold ${selected ? 'text-white' : 'text-slate-300'}`}>
          {device.name}
        </span>
        <span className="relative flex h-2 w-2">
          {isOnline && (
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
          )}
          <span className={`relative inline-flex rounded-full h-2 w-2 ${isOnline ? 'bg-green-400' : 'bg-slate-600'}`} />
        </span>
      </div>
      <p className="text-xs text-slate-500 leading-snug">{device.location}</p>
      {selected && (
        <div className="mt-2 text-xs text-blue-400 font-medium flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block" />
          Seçili
        </div>
      )}
    </button>
  );
}

// ── Credit meter ───────────────────────────────────────────────────────────
function CreditMeter({ balance, maxL = 200 }) {
  const pct = Math.min(100, (balance / maxL) * 100);
  const color = pct > 40 ? 'bg-blue-500' : pct > 15 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-slate-400 font-medium">Kredi Bakiyesi</span>
        <Link to="/payments" className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
          Kredi Yükle
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      </div>
      <div className="flex items-end gap-3 mb-3">
        <span className="text-4xl font-bold text-white tabular-nums">{balance.toFixed(0)}</span>
        <span className="text-lg text-slate-500 mb-1">/ {maxL} L</span>
      </div>
      <div className="h-2.5 bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {balance < 19 && (
        <p className="text-xs text-amber-400 mt-2 flex items-center gap-1">
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          Damacana dolumu için yetersiz kredi
        </p>
      )}
    </div>
  );
}

// ── Container type selector ────────────────────────────────────────────────
const CONTAINERS = [
  {
    id:       '19L',
    emoji:    '🫙',
    label:    'Damacana',
    sublabel: '19 Litre',
    detail:   '~18 dakika · ISR akış sayımı',
    reqL:     19,
  },
  {
    id:       '5L',
    emoji:    '🧴',
    label:    'Bidon',
    sublabel: '5 Litre',
    detail:   '~5 dakika · ISR akış sayımı',
    reqL:     5,
  },
];

function ContainerCard({ container, selected, onClick, hasCredits }) {
  return (
    <button
      onClick={onClick}
      disabled={!hasCredits}
      className={`relative w-full p-5 rounded-2xl border-2 text-left transition-all duration-200 ${
        !hasCredits
          ? 'opacity-40 cursor-not-allowed border-slate-700 bg-slate-800/40'
          : selected
          ? 'border-blue-500 bg-blue-900/20 shadow-lg shadow-blue-900/20'
          : 'border-slate-700 bg-slate-800/60 hover:border-slate-600 hover:bg-slate-800'
      }`}
    >
      {selected && hasCredits && (
        <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center">
          <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
      )}
      <div className="text-3xl mb-3">{container.emoji}</div>
      <p className="font-bold text-white">{container.label}</p>
      <p className="text-blue-400 font-semibold text-sm">{container.sublabel}</p>
      <p className="text-xs text-slate-500 mt-1">{container.detail}</p>
    </button>
  );
}

// ── Fill history item ──────────────────────────────────────────────────────
function HistoryItem({ fill }) {
  const started = fill.started_at ? new Date(fill.started_at) : null;
  return (
    <div className="flex items-center justify-between py-3 border-b border-slate-700/50 last:border-0">
      <div className="flex items-center gap-3">
        <span className="text-xl">{fill.container_type === '19L' ? '🫙' : '🧴'}</span>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-white font-medium">{fill.container_type}</span>
            <StatusBadge status={fill.status} />
          </div>
          {started && (
            <p className="text-xs text-slate-500 mt-0.5">
              {format(started, 'dd MMM HH:mm', { locale: tr })} ·{' '}
              {formatDistanceToNow(started, { addSuffix: true, locale: tr })}
            </p>
          )}
        </div>
      </div>
      <div className="text-right">
        <p className="text-sm font-mono text-slate-300">
          {fill.dispensed_liters ? `${parseFloat(fill.dispensed_liters).toFixed(2)} L` : '—'}
        </p>
      </div>
    </div>
  );
}

// ── Main FillControl ───────────────────────────────────────────────────────
export function FillControl() {
  const [selectedDevice, setSelectedDevice] = useState('');
  const [containerType, setContainerType] = useState('19L');
  const qc = useQueryClient();

  const fillProgress    = useDeviceStore((s) => s.fillProgress);
  const addFillSession  = useDeviceStore((s) => s.addFillSession);
  const removeFillSession = useDeviceStore((s) => s.removeFillSession);
  const addDemoFill     = useDeviceStore((s) => s.addDemoFill);
  const handleWsMessage = useDeviceStore((s) => s.handleWsMessage);
  const liveDataMap     = useDeviceStore((s) => s.liveData);

  const EXCLUDED = ['device_010', 'device_011', 'device_012'];
  const { data: rawDevices = [] } = useQuery({
    queryKey: ['devices'],
    queryFn: () => api.get('/devices').then((r) => r.data),
    staleTime: 300000,
  });
  const devices = rawDevices.filter((d) => !EXCLUDED.includes(d.device_id));

  useEffect(() => {
    if (devices.length && !selectedDevice) setSelectedDevice(devices[0].device_id);
  }, [devices]);

  const { data: credits, refetch: refetchCredits } = useQuery({
    queryKey: ['credits', selectedDevice],
    queryFn: () => api.get(`/devices/${selectedDevice}/credits`).then((r) => r.data),
    enabled: !!selectedDevice,
    refetchInterval: 15000,
  });

  const { data: fillHistory = [], refetch: refetchHistory } = useQuery({
    queryKey: ['fills', selectedDevice],
    queryFn: () => api.get(`/devices/${selectedDevice}/fills`).then((r) => r.data),
    enabled: !!selectedDevice,
    refetchInterval: 10000,
  });

  const fillMutation = useMutation({
    mutationFn: () => api.post(`/devices/${selectedDevice}/fill`, { type: containerType }),
    onSuccess: (res) => {
      const targetL   = containerType === '19L' ? 19 : 5;
      const sessionId = res.data.session_id;
      addFillSession(sessionId, selectedDevice, containerType, targetL);
      addDemoFill(targetL);
      refetchCredits();
      refetchHistory();

      // Gerçek ESP32 olmadığında ilerleme + seviye düşüşünü simüle et.
      // Gerçek cihaz bağlıysa MQTT güncellemeleri bu değerlerin üzerine yazar.
      const totalTicks       = containerType === '19L' ? 22 : 7;
      const levelDropPerTick = (targetL / totalTicks) / 200 * 100; // 200L tank kapasitesi
      const deviceId         = selectedDevice;
      let ticks = 0;
      const iv = setInterval(() => {
        ticks++;
        const pct    = Math.min(100, (ticks / totalTicks) * 100);
        const liters = parseFloat(((pct / 100) * targetL).toFixed(2));

        // Dolum ilerleme
        handleWsMessage({
          type: 'fill_update',
          payload: { session_id: sessionId, percent: pct, liters_dispensed: liters },
        });

        // Depo seviyesi düşüşü (su tanktan çıkıyor)
        const curLevel = useDeviceStore.getState().liveData[deviceId]?.level ?? 60;
        const newLevel = Math.max(0, curLevel - levelDropPerTick);
        handleWsMessage({
          type: 'telemetry',
          device_id: deviceId,
          topic: `somatek/${deviceId}/level`,
          payload: { percent: parseFloat(newLevel.toFixed(1)), cm: Math.round((1 - newLevel / 100) * 100) },
        });

        if (ticks >= totalTicks) {
          clearInterval(iv);
          setTimeout(() => removeFillSession(sessionId), 3500);
        }
      }, 2000);
    },
  });

  const balance      = parseFloat(credits?.balance_liters ?? 0);
  const reqL         = containerType === '19L' ? 19 : 5;
  const hasCredits   = balance >= reqL;
  const activeFills  = Object.entries(fillProgress).filter(([, v]) => v.deviceId === selectedDevice);
  const hasActiveFill = activeFills.length > 0;

  return (
    <div className="p-6 min-h-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Dolum Kontrolü</h1>
        <p className="text-sm text-slate-500 mt-0.5">Cihaz seçin, kap tipini belirleyin ve dolumu başlatın</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── Left: Controls ── */}
        <div className="space-y-5">

          {/* Device selector */}
          <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
            <h2 className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Cihaz Seçimi</h2>
            <div className="grid grid-cols-2 gap-3">
              {devices.map((d) => (
                <DeviceCard
                  key={d.device_id}
                  device={d}
                  selected={selectedDevice === d.device_id}
                  liveData={liveDataMap[d.device_id]}
                  onClick={() => setSelectedDevice(d.device_id)}
                />
              ))}
              {devices.length === 0 && (
                <p className="col-span-2 text-slate-500 text-sm text-center py-4">
                  Cihaz yükleniyor...
                </p>
              )}
            </div>
          </div>

          {/* Credit meter */}
          {selectedDevice && (
            <CreditMeter balance={balance} />
          )}

          {/* Active fills */}
          {activeFills.map(([sessionId, fill]) => (
            <FillProgressBar
              key={sessionId}
              sessionId={sessionId}
              deviceId={selectedDevice}
              type={fill.type}
              percent={fill.percent}
              liters={fill.liters}
              targetL={fill.targetL}
            />
          ))}

          {/* Container selector + start button */}
          {selectedDevice && !hasActiveFill && (
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700 space-y-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Kap Tipi</h2>
              <div className="grid grid-cols-2 gap-3">
                {CONTAINERS.map((c) => (
                  <ContainerCard
                    key={c.id}
                    container={c}
                    selected={containerType === c.id}
                    hasCredits={balance >= c.reqL}
                    onClick={() => setContainerType(c.id)}
                  />
                ))}
              </div>

              {/* Start button */}
              <button
                onClick={() => fillMutation.mutate()}
                disabled={!hasCredits || fillMutation.isPending}
                className={`w-full py-4 rounded-2xl font-bold text-sm transition-all duration-200 ${
                  hasCredits && !fillMutation.isPending
                    ? 'bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-900/30 hover:shadow-green-900/50'
                    : 'bg-slate-700 text-slate-500 cursor-not-allowed'
                }`}
              >
                {fillMutation.isPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Başlatılıyor...
                  </span>
                ) : hasCredits ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="text-lg">{containerType === '19L' ? '🫙' : '🧴'}</span>
                    {containerType === '19L' ? 'Damacana' : 'Bidon'} Dolumunu Başlat
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    Yetersiz Kredi — Kredi Yükle
                  </span>
                )}
              </button>

              {fillMutation.isError && (
                <div className="bg-red-950/40 border border-red-800/40 rounded-xl p-3 text-sm text-red-300">
                  {fillMutation.error?.response?.data?.error || 'Bir hata oluştu. Tekrar deneyin.'}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Right: History ── */}
        <div className="space-y-5">
          <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
                Dolum Geçmişi
              </h2>
              {selectedDevice && (
                <span className="text-xs text-slate-600">{fillHistory.length} kayıt</span>
              )}
            </div>

            {!selectedDevice ? (
              <div className="text-center py-12 text-slate-600">
                <div className="text-4xl mb-3">🫙</div>
                <p className="text-sm">Geçmiş için cihaz seçin</p>
              </div>
            ) : fillHistory.length === 0 ? (
              <div className="text-center py-12 text-slate-600">
                <div className="text-4xl mb-3">📋</div>
                <p className="text-sm">Henüz dolum geçmişi yok</p>
                <p className="text-xs mt-1">İlk dolumu başlatın</p>
              </div>
            ) : (
              <div>
                {fillHistory.slice(0, 15).map((f) => (
                  <HistoryItem key={f.id} fill={f} />
                ))}
              </div>
            )}
          </div>

          {/* Quick stats */}
          {fillHistory.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: 'Toplam',
                  value: fillHistory.length,
                  sub: 'dolum',
                },
                {
                  label: 'Tamamlanan',
                  value: fillHistory.filter((f) => f.status === 'complete').length,
                  sub: 'başarılı',
                },
                {
                  label: 'Toplam Hacim',
                  value: `${fillHistory
                    .filter((f) => f.status === 'complete')
                    .reduce((a, f) => a + parseFloat(f.dispensed_liters || 0), 0)
                    .toFixed(0)} L`,
                  sub: 'dağıtıldı',
                },
              ].map((s) => (
                <div key={s.label} className="bg-slate-800 rounded-xl p-3 border border-slate-700 text-center">
                  <p className="text-lg font-bold text-white">{s.value}</p>
                  <p className="text-xs text-slate-500">{s.label}</p>
                  <p className="text-xs text-slate-600">{s.sub}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
