import { useDeviceStore } from '../store/deviceStore';

export function FillProgressBar({ sessionId, deviceId, type, percent = 0, liters = 0, targetL }) {
  const removeFillSession = useDeviceStore((s) => s.removeFillSession);
  const pct = Math.max(0, Math.min(100, percent));

  const isLarge = type === '19L';
  const label   = isLarge ? 'Damacana (19 L)' : 'Bidon (5 L)';
  const emoji   = isLarge ? '🫙' : '🧴';

  return (
    <div
      className="rounded-2xl p-4 border space-y-3"
      style={{
        background: 'linear-gradient(135deg, rgba(29,78,216,0.15) 0%, rgba(15,23,42,0.8) 100%)',
        borderColor: 'rgba(59,130,246,0.4)',
        boxShadow: '0 0 20px rgba(59,130,246,0.15), inset 0 1px 0 rgba(255,255,255,0.05)',
      }}
    >
      <style>{`
        @keyframes fill-shimmer {
          0%   { transform: translateX(-120%); }
          100% { transform: translateX(220%); }
        }
        @keyframes fill-pulse-ring {
          0%   { transform: scale(0.95); opacity: 0.8; }
          50%  { transform: scale(1.1);  opacity: 0.3; }
          100% { transform: scale(0.95); opacity: 0.8; }
        }
        @keyframes drip {
          0%   { transform: translateY(0)   scaleY(1);   opacity: 1; }
          80%  { transform: translateY(6px) scaleY(1.2); opacity: 0.7; }
          100% { transform: translateY(8px) scaleY(0.6); opacity: 0; }
        }
      `}</style>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* Pulsing icon */}
          <div className="relative w-8 h-8 flex items-center justify-center">
            <span
              className="absolute inset-0 rounded-full bg-blue-500"
              style={{ animation: 'fill-pulse-ring 2s ease-in-out infinite', opacity: 0.3 }}
            />
            <span className="relative text-lg">{emoji}</span>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{label} Doluyor</p>
            <p className="text-xs font-mono" style={{ color: '#60a5fa' }}>
              {liters.toFixed(2)} L / {targetL} L
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="text-sm font-bold tabular-nums"
            style={{
              color: '#93c5fd',
              textShadow: '0 0 8px rgba(147,197,253,0.6)',
            }}
          >
            {pct.toFixed(0)}%
          </span>
          <button
            onClick={() => removeFillSession(sessionId)}
            className="text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded-lg hover:bg-red-900/30 transition border border-transparent hover:border-red-800/40"
          >
            İptal
          </button>
        </div>
      </div>

      {/* Progress track */}
      <div
        className="h-3 rounded-full overflow-hidden relative"
        style={{ background: 'rgba(15,23,42,0.8)', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.5)' }}
      >
        <div
          className="h-full rounded-full relative overflow-hidden"
          style={{
            width: `${pct}%`,
            transition: 'width 0.4s ease-out',
            background: 'linear-gradient(90deg, #1d4ed8, #2563eb, #3b82f6, #60a5fa)',
            boxShadow: '2px 0 12px rgba(59,130,246,0.7)',
          }}
        >
          {/* Shimmer sweep */}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.5) 50%, transparent 100%)',
              animation: 'fill-shimmer 1.4s ease-in-out infinite',
            }}
          />
        </div>

        {/* Glow dot at progress tip */}
        {pct > 2 && pct < 100 && (
          <div
            className="absolute top-1/2 rounded-full"
            style={{
              left: `calc(${pct}% - 6px)`,
              transform: 'translateY(-50%)',
              width: 12,
              height: 12,
              background: '#93c5fd',
              boxShadow: '0 0 8px 3px rgba(147,197,253,0.8)',
              animation: 'fill-pulse-ring 1s ease-in-out infinite',
            }}
          />
        )}
      </div>

      {/* Steps indicator */}
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>0 L</span>
        <span style={{ color: pct >= 50 ? '#60a5fa' : undefined }}>
          {(targetL / 2).toFixed(0)} L
        </span>
        <span style={{ color: pct >= 100 ? '#4ade80' : undefined }}>{targetL} L</span>
      </div>
    </div>
  );
}
