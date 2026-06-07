import { useEffect, useRef, useState } from 'react';

function fmt(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function MotorStatusCard({ state = 'idle', runtimeS = 0, anomaly = null }) {
  const [liveRuntime, setLiveRuntime] = useState(0);
  const [lastSession, setLastSession] = useState(0); // son oturum süresi
  const intervalRef = useRef(null);
  const prevState = useRef(state);

  useEffect(() => {
    clearInterval(intervalRef.current);

    if (state === 'running') {
      // Motor yeni başladı — sayacı sıfırla
      if (prevState.current !== 'running') setLiveRuntime(0);
      intervalRef.current = setInterval(() => setLiveRuntime((p) => p + 1), 1000);
    } else {
      // Motor durdu — son oturumu kaydet
      if (prevState.current === 'running' || runtimeS > 0) {
        setLastSession(runtimeS || liveRuntime);
      }
      setLiveRuntime(0);
    }

    prevState.current = state;
    return () => clearInterval(intervalRef.current);
  }, [state, runtimeS]); // eslint-disable-line

  const isRunning = state === 'running';

  const anomalyLabel = {
    too_short: 'Kısa çalışma',
    too_long:  'Uzun çalışma',
    no_fill:   'Dolum yok',
    slow_fill: 'Yavaş dolum',
  }[anomaly] ?? anomaly;

  return (
    <div className={`bg-slate-700 rounded-lg p-4 flex flex-col gap-3 transition-all ${
      anomaly ? 'ring-1 ring-yellow-500/70' : ''
    }`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-slate-400 text-sm font-medium">Arıtma Motoru</span>
        {anomaly && (
          <span className="flex items-center gap-1 text-xs bg-yellow-900/60 text-yellow-300 border border-yellow-700/40 px-2 py-0.5 rounded-full font-medium">
            ⚠️ {anomalyLabel}
          </span>
        )}
        {isRunning && !anomaly && (
          <span className="flex items-center gap-1 text-xs bg-green-900/60 text-green-300 border border-green-700/40 px-2 py-0.5 rounded-full font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-ping inline-block" />
            Aktif
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex items-center gap-3">
        <svg
          className={`w-8 h-8 shrink-0 transition-colors ${
            isRunning ? 'animate-spin text-green-400' : anomaly ? 'text-yellow-500' : 'text-slate-600'
          }`}
          style={{ animationDuration: '3s' }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
        >
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M10.343 3.94c.09-.542.56-.94 1.11-.94h1.093c.55 0 1.02.398 1.11.94l.149.894c.07.424.384.764.78.93.398.164.855.142 1.205-.108l.737-.527a1.125 1.125 0 0 1 1.45.12l.773.774c.39.389.44 1.002.12 1.45l-.527.737c-.25.35-.272.806-.107 1.204.165.397.505.71.93.78l.893.15c.543.09.94.559.94 1.109v1.094c0 .55-.397 1.02-.94 1.11l-.894.149c-.424.07-.764.383-.929.78-.165.398-.143.854.107 1.204l.527.738c.32.447.269 1.06-.12 1.45l-.774.773a1.125 1.125 0 0 1-1.449.12l-.738-.527c-.35-.25-.806-.272-1.203-.107-.398.165-.71.505-.781.929l-.149.894c-.09.542-.56.94-1.11.94h-1.094c-.55 0-1.019-.398-1.11-.94l-.148-.894c-.071-.424-.384-.764-.781-.93-.398-.164-.854-.142-1.204.108l-.738.527c-.447.32-1.06.269-1.45-.12l-.773-.774a1.125 1.125 0 0 1-.12-1.45l.527-.737c.25-.35.272-.806.108-1.204-.165-.397-.506-.71-.93-.78l-.894-.15c-.542-.09-.94-.56-.94-1.109v-1.094c0-.55.398-1.02.94-1.11l.894-.149c.424-.07.765-.383.93-.78.165-.398.143-.854-.108-1.204l-.526-.738a1.125 1.125 0 0 1 .12-1.45l.773-.773a1.125 1.125 0 0 1 1.45-.12l.737.527c.35.25.807.272 1.204.107.397-.165.71-.505.78-.929l.15-.894Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        </svg>

        <div className="flex-1 min-w-0">
          {isRunning ? (
            <>
              <p className="text-xl font-bold font-mono text-green-400 leading-tight">{fmt(liveRuntime)}</p>
              <p className="text-xs text-green-600 mt-0.5">Çalışıyor</p>
            </>
          ) : (
            <>
              <p className="text-xl font-bold font-mono text-slate-600 leading-tight">—</p>
              <p className="text-xs text-slate-600 mt-0.5">
                {lastSession > 0
                  ? `Son oturum: ${fmt(lastSession)}`
                  : 'Beklemede'}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Running progress bar */}
      {isRunning && (
        <div className="h-1 bg-slate-600 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 rounded-full"
            style={{ width: `${Math.min((liveRuntime / 900) * 100, 100)}%`, transition: 'width 1s linear' }}
          />
        </div>
      )}

      {/* Anomaly detail row */}
      {anomaly && !isRunning && lastSession > 0 && (
        <div className="bg-yellow-900/20 border border-yellow-700/30 rounded-lg px-3 py-2">
          <p className="text-xs text-yellow-300">
            {anomaly === 'too_short'
              ? `Beklenen süreden kısa tamamlandı (${fmt(lastSession)}). Devre kesintisi veya sensör hatası olabilir.`
              : anomaly === 'too_long'
              ? `Motor aşırı uzun çalıştı (${fmt(lastSession)}). Filtre tıkalı veya su baskısı düşük olabilir.`
              : `Anomali tespit edildi (${fmt(lastSession)})`}
          </p>
        </div>
      )}
    </div>
  );
}
