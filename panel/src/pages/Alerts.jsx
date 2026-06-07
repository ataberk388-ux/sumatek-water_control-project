import { useDeviceStore } from '../store/deviceStore';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';

const SEVERITY_CONFIG = {
  critical: {
    bg:     'bg-red-950/60',
    border: 'border-red-800/60',
    dot:    'bg-red-400',
    badge:  'bg-red-900/60 text-red-300',
    icon:   '🚨',
    label:  'KRİTİK',
    ring:   'ring-red-800/30',
  },
  warning: {
    bg:     'bg-amber-950/40',
    border: 'border-amber-800/40',
    dot:    'bg-amber-400',
    badge:  'bg-amber-900/50 text-amber-300',
    icon:   '⚠️',
    label:  'UYARI',
    ring:   'ring-amber-800/20',
  },
  info: {
    bg:     'bg-slate-800/60',
    border: 'border-slate-700/60',
    dot:    'bg-blue-400',
    badge:  'bg-blue-900/40 text-blue-300',
    icon:   'ℹ️',
    label:  'BİLGİ',
    ring:   'ring-slate-700/20',
  },
};

const TYPE_ICONS = {
  fill_complete:  '💧',
  motor_anomaly:  '⚙️',
  low_level:      '📉',
  vitamin_dosage: '💊',
  payment:        '💳',
  system:         '✅',
  water_entry:    '🚰',
  leak_detected:  '🚨',
  leak_resolved:  '✅',
  default:        '📋',
};

function AlertCard({ alert, onAck }) {
  const cfg = SEVERITY_CONFIG[alert.severity] || SEVERITY_CONFIG.info;
  const icon = TYPE_ICONS[alert.type] || TYPE_ICONS.default;
  const isAcked = !!alert.acknowledged_at;

  return (
    <div
      className={`relative rounded-2xl border transition-all duration-300 overflow-hidden ring-1 ${cfg.bg} ${cfg.border} ${cfg.ring} ${
        isAcked ? 'opacity-50' : ''
      }`}
    >
      {/* Left accent bar */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${cfg.dot}`} />

      <div className="flex items-start gap-4 px-5 py-4 pl-6">
        {/* Emoji icon */}
        <div className="text-xl shrink-0 mt-0.5">{icon}</div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full tracking-wider ${cfg.badge}`}>
              {cfg.label}
            </span>
            <span className="text-xs text-slate-500 font-medium uppercase tracking-wide">
              {alert.type?.replace(/_/g, ' ')}
            </span>
            <span className="text-xs text-slate-600 ml-auto">
              {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true, locale: tr })}
            </span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{alert.message}</p>
          <p className="text-xs text-slate-600 mt-1.5">
            Cihaz: <span className="text-slate-500">{alert.device_id}</span>
            {alert.acknowledged_at && (
              <span className="ml-3 text-green-600">
                · Onaylandı: {formatDistanceToNow(new Date(alert.acknowledged_at), { addSuffix: true, locale: tr })}
              </span>
            )}
          </p>
        </div>

        {/* Ack button */}
        {!isAcked && (
          <button
            onClick={() => onAck(alert.id)}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 transition-all hover:text-white"
          >
            Onayla
          </button>
        )}
      </div>
    </div>
  );
}

export function Alerts() {
  const alerts      = useDeviceStore((s) => s.alerts);
  const ackAlert    = useDeviceStore((s) => s.acknowledgeAlert);
  const ackAll      = useDeviceStore((s) => s.acknowledgeAll);

  const unacked = alerts.filter((a) => !a.acknowledged_at);
  const acked   = alerts.filter((a) => !!a.acknowledged_at);

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Uyarılar</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {unacked.length} aktif · {acked.length} onaylanmış
          </p>
        </div>
        {unacked.length > 0 && (
          <button
            onClick={ackAll}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm text-slate-300 font-medium transition-all"
          >
            Hepsini Onayla ({unacked.length})
          </button>
        )}
      </div>

      {/* Empty state */}
      {alerts.length === 0 && (
        <div className="bg-slate-800 rounded-2xl p-16 text-center border border-slate-700">
          <div className="text-5xl mb-4">✅</div>
          <p className="text-slate-300 font-semibold">Aktif uyarı yok</p>
          <p className="text-slate-600 text-sm mt-1">Sistem normal çalışıyor</p>
        </div>
      )}

      {/* Active alerts */}
      {unacked.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
            Aktif Uyarılar
          </h2>
          {unacked.map((a) => (
            <AlertCard key={a.id} alert={a} onAck={ackAlert} />
          ))}
        </div>
      )}

      {/* Acknowledged alerts */}
      {acked.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-slate-600 uppercase tracking-widest">
            Onaylananlar
          </h2>
          {acked.slice(0, 10).map((a) => (
            <AlertCard key={a.id} alert={a} onAck={ackAlert} />
          ))}
        </div>
      )}
    </div>
  );
}
