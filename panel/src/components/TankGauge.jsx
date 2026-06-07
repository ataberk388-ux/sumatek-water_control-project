import { useEffect, useRef, useState } from 'react';

export function TankGauge({ percent = 0, label = 'Depo' }) {
  const [displayed, setDisplayed] = useState(percent);
  const rafRef   = useRef(null);
  const startRef = useRef(null);
  const fromRef  = useRef(percent);

  useEffect(() => {
    const from = fromRef.current;
    const to   = Math.max(0, Math.min(100, percent));
    const dur  = 900;

    cancelAnimationFrame(rafRef.current);
    startRef.current = null;

    const animate = (ts) => {
      if (!startRef.current) startRef.current = ts;
      const p = Math.min((ts - startRef.current) / dur, 1);
      const e = 1 - Math.pow(1 - p, 3); // ease-out cubic
      setDisplayed(from + (to - from) * e);
      if (p < 1) rafRef.current = requestAnimationFrame(animate);
      else fromRef.current = to;
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, [percent]);

  const fill  = Math.max(0, Math.min(100, displayed));
  const W     = 64;
  const H     = 140;
  const INNER = { x: 10, y: 8, w: W - 4, h: H - 4 };
  const fillH = (fill / 100) * INNER.h;
  const fillY = INNER.y + INNER.h - fillH;

  const color =
    fill > 60 ? '#3b82f6' :
    fill > 30 ? '#f59e0b' :
                '#ef4444';

  const glowColor =
    fill > 60 ? 'rgba(59,130,246,0.25)' :
    fill > 30 ? 'rgba(245,158,11,0.25)' :
                'rgba(239,68,68,0.25)';

  const statusLabel =
    fill > 60 ? 'Dolu'   :
    fill > 30 ? 'Az'     :
                'Kritik';

  const statusColor =
    fill > 60 ? 'text-blue-400'  :
    fill > 30 ? 'text-amber-400' :
                'text-red-400';

  const svgW = W + 20;
  const svgH = H + 20;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg
        width={svgW}
        height={svgH}
        viewBox={`0 0 ${svgW} ${svgH}`}
        style={{ filter: `drop-shadow(0 0 10px ${glowColor})` }}
      >
        {/* Tank body */}
        <rect x="8" y="8" width={W} height={H} rx="8"
          fill="#0f172a" stroke="#1e293b" strokeWidth="2" />

        {/* Tick marks */}
        {[25, 50, 75].map((p) => {
          const ty = 8 + H - (p / 100) * H;
          return (
            <g key={p}>
              <line x1="8" y1={ty} x2="16" y2={ty} stroke="#334155" strokeWidth="1" />
              <text x="5" y={ty + 4} textAnchor="end" fill="#334155" fontSize="8" fontFamily="monospace">{p}</text>
            </g>
          );
        })}

        {/* Water fill */}
        <clipPath id={`clip-tank`}>
          <rect x={INNER.x} y={INNER.y} width={INNER.w} height={INNER.h} rx="6" />
        </clipPath>

        <rect
          x={INNER.x}
          y={fillY}
          width={INNER.w}
          height={Math.max(fillH, 0)}
          fill={color}
          opacity="0.80"
          clipPath="url(#clip-tank)"
          style={{ transition: 'y 0.9s cubic-bezier(0.4,0,0.2,1), height 0.9s cubic-bezier(0.4,0,0.2,1), fill 0.6s ease' }}
        />

        {/* Animated wave at water surface */}
        {fillH > 4 && (
          <>
            <style>{`
              @keyframes somatek-wave-1 {
                0%   { transform: translateX(0); }
                100% { transform: translateX(${Math.round(INNER.w / 2)}px); }
              }
              @keyframes somatek-wave-2 {
                0%   { transform: translateX(0); }
                100% { transform: translateX(-${Math.round(INNER.w / 2)}px); }
              }
            `}</style>
            <g clipPath="url(#clip-tank)">
              <path
                d={`M ${INNER.x - INNER.w / 2} ${fillY.toFixed(1)}
                    q ${INNER.w / 4} -4 ${INNER.w / 2} 0
                    t ${INNER.w / 2} 0 t ${INNER.w / 2} 0
                    v 4 h -${Math.round(INNER.w * 1.5)} z`}
                fill="white"
                opacity="0.18"
                style={{ animation: 'somatek-wave-1 2s linear infinite' }}
              />
              <path
                d={`M ${INNER.x - INNER.w} ${fillY.toFixed(1)}
                    q ${INNER.w / 4} 3 ${INNER.w / 2} 0
                    t ${INNER.w / 2} 0 t ${INNER.w / 2} 0
                    v -3 h -${Math.round(INNER.w * 1.5)} z`}
                fill="white"
                opacity="0.09"
                style={{ animation: 'somatek-wave-2 2.8s linear infinite' }}
              />
            </g>
          </>
        )}

        {/* Glass shine */}
        <rect x="12" y="10" width="10" height={H - 4} rx="4"
          fill="white" opacity="0.04" clipPath="url(#clip-tank)" />

        {/* Percentage label */}
        <text
          x={W / 2 + 8}
          y={H / 2 + 12}
          textAnchor="middle"
          fill="white"
          fontSize="15"
          fontWeight="bold"
          fontFamily="monospace"
          style={{ userSelect: 'none', textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
        >
          {fill.toFixed(0)}%
        </text>

        {/* Tank border overlay */}
        <rect x="8" y="8" width={W} height={H} rx="8"
          fill="none" stroke="#334155" strokeWidth="1.5" />
      </svg>

      <div className="text-center">
        <span className={`text-xs font-bold ${statusColor}`}>{statusLabel}</span>
        <p className="text-xs text-slate-600">{label}</p>
      </div>
    </div>
  );
}
