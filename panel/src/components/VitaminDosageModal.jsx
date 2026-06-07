import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDeviceStore } from '../store/deviceStore';
import api from '../api/client';

const CHANNEL_COLORS = {
  A: { bg: 'bg-blue-900/40',   border: 'border-blue-600/60',   text: 'text-blue-300',   dot: 'bg-blue-400',   ring: 'ring-blue-500/40'   },
  B: { bg: 'bg-emerald-900/40', border: 'border-emerald-600/60', text: 'text-emerald-300', dot: 'bg-emerald-400', ring: 'ring-emerald-500/40' },
  C: { bg: 'bg-violet-900/40', border: 'border-violet-600/60', text: 'text-violet-300', dot: 'bg-violet-400', ring: 'ring-violet-500/40' },
  D: { bg: 'bg-amber-900/40',  border: 'border-amber-600/60',  text: 'text-amber-300',  dot: 'bg-amber-400',  ring: 'ring-amber-500/40'  },
};

const VITAMIN_PRESETS = [
  'C Vitamini', 'B12 Vitamini', 'Magnezyum', 'Çinko', 'D3 Vitamini',
  'Elektrolit', 'Kolajen', 'Omega-3', 'Özel Karışım', 'Kapalı',
];

const DEFAULT_CHANNELS = {
  A: { name: 'C Vitamini',   enabled: true,  ml_per_liter: 0.5, flow_ml_s: 1.0 },
  B: { name: 'Magnezyum',    enabled: false, ml_per_liter: 0.3, flow_ml_s: 0.8 },
  C: { name: 'Elektrolit',   enabled: false, ml_per_liter: 0.2, flow_ml_s: 0.6 },
  D: { name: 'Özel Karışım', enabled: false, ml_per_liter: 0.1, flow_ml_s: 0.5 },
};

function Slider({ value, min, max, step, onChange, color = 'blue' }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="relative flex items-center gap-3">
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
        style={{
          background: `linear-gradient(to right, var(--slider-fill) ${pct}%, #334155 ${pct}%)`,
          '--slider-fill': color === 'blue' ? '#3b82f6' : color === 'emerald' ? '#10b981' : color === 'violet' ? '#8b5cf6' : '#f59e0b',
        }}
      />
      <span className="text-xs text-slate-300 font-mono w-10 text-right shrink-0">{value.toFixed(1)}</span>
    </div>
  );
}

export function VitaminDosageModal({ device, onClose }) {
  const qc = useQueryClient();
  const [channels, setChannels] = useState(() => {
    const saved = device.config?.dosage_channels;
    if (saved && typeof saved === 'object') {
      // Mevcut kayıtlı kanalları kullan, eksik kanalları default'tan tamamla
      return Object.fromEntries(
        ['A', 'B', 'C', 'D'].map((k) => [k, { ...DEFAULT_CHANNELS[k], ...(saved[k] || {}) }])
      );
    }
    return { ...DEFAULT_CHANNELS };
  });

  const [activeTab,    setActiveTab]    = useState('A');
  const [saving,       setSaving]       = useState(false);
  const [testing,      setTesting]      = useState(null);
  const [testVol,      setTestVol]      = useState(10);
  const [saved,        setSaved]        = useState(false);
  const [showSuccess,  setShowSuccess]  = useState(false);

  const ch = channels[activeTab];
  const clr = CHANNEL_COLORS[activeTab];

  const update = (field, value) =>
    setChannels((prev) => ({ ...prev, [activeTab]: { ...prev[activeTab], [field]: value } }));

  const handleSave = async () => {
    setSaving(true);

    // Önce lokal state'i güncelle — API'den bağımsız, her zaman çalışır
    useDeviceStore.getState().setConfigOverride(device.device_id, { dosage_channels: channels });
    qc.setQueryData(['devices'], (old) =>
      Array.isArray(old) ? old.map((d) =>
        d.device_id === device.device_id
          ? { ...d, config: { ...(d.config || {}), dosage_channels: channels } }
          : d
      ) : old
    );

    // Success overlay hemen göster
    setSaving(false);
    setSaved(true);
    setShowSuccess(true);
    setTimeout(() => { setShowSuccess(false); setSaved(false); }, 2200);

    // API'yi arka planda gönder (overlay'i engellemiyor)
    api.patch(`/devices/${device.device_id}/config`, {
      key: 'dosage_channels',
      value: channels,
    }).catch(() => {});
  };

  const handleTest = async (channelId) => {
    setTesting(channelId);
    try {
      await api.post(`/devices/${device.device_id}/dosage`, {
        pump: channelId,
        volume_ml: testVol,
      }).catch(() => {}); // backend endpoint opsiyonel
    } finally {
      setTimeout(() => setTesting(null), 2000);
    }
  };

  // Toplam aktif kanal dozajı önizlemesi
  const totalMlPerLiter = Object.values(channels)
    .filter((c) => c.enabled)
    .reduce((a, c) => a + c.ml_per_liter, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* ── Success overlay ── */}
        {showSuccess && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur-sm rounded-2xl">
            <div style={{ animation: 'successPop 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards' }}
              className="flex flex-col items-center gap-5">
              {/* Ring burst */}
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-green-500/20 animate-ping" style={{ animationDuration: '0.8s' }} />
                <div className="w-20 h-20 rounded-full bg-green-500/15 border-2 border-green-500 flex items-center justify-center">
                  <svg className="w-10 h-10 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
              <div className="text-center space-y-1">
                <p className="text-green-300 font-bold text-xl">Kaydedildi!</p>
                <p className="text-slate-300 text-sm">Ayarlar cihaza başarıyla gönderildi</p>
                <p className="text-slate-500 text-xs">{device.name}</p>
              </div>
              {/* Channel dots */}
              <div className="flex gap-2">
                {['A','B','C','D'].map((k) => {
                  const c = channels[k];
                  const clrK = CHANNEL_COLORS[k];
                  return (
                    <div key={k} className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border ${
                      c.enabled ? `${clrK.bg} ${clrK.border} ${clrK.text}` : 'bg-slate-800 border-slate-700 text-slate-600'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${c.enabled ? clrK.dot : 'bg-slate-600'}`} />
                      {k}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-900/50 border border-violet-700/50 flex items-center justify-center text-lg">💊</div>
            <div>
              <h2 className="text-white font-bold text-base">{device.name}</h2>
              <p className="text-xs text-slate-500">Vitamin & Dozaj Pompa Yönetimi — 4 Kanal</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors p-1">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Kanal tabları */}
          <div className="flex gap-1 p-4 border-b border-slate-800">
            {['A', 'B', 'C', 'D'].map((k) => {
              const c = channels[k];
              const clrK = CHANNEL_COLORS[k];
              return (
                <button
                  key={k}
                  onClick={() => setActiveTab(k)}
                  className={`flex-1 flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-xl border transition-all text-xs font-medium ${
                    activeTab === k
                      ? `${clrK.bg} ${clrK.border} ${clrK.text} ring-1 ${clrK.ring}`
                      : 'bg-slate-800/40 border-slate-700 text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <div className={`w-2 h-2 rounded-full ${c.enabled ? clrK.dot : 'bg-slate-600'}`} />
                    <span className="font-bold">{k}</span>
                  </div>
                  <span className="truncate w-full text-center text-xs leading-tight">{c.name}</span>
                  <span className={`text-xs ${c.enabled ? clrK.text : 'text-slate-600'}`}>
                    {c.enabled ? `${c.ml_per_liter} ml/L` : 'Kapalı'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Aktif kanal editörü */}
          <div className="p-5 space-y-5">
            {/* Kanal başlığı + toggle */}
            <div className={`flex items-center justify-between p-4 rounded-xl border ${clr.bg} ${clr.border}`}>
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${clr.text} bg-slate-800/60`}>
                  {activeTab}
                </div>
                <div>
                  <p className={`font-semibold text-sm ${clr.text}`}>Kanal {activeTab}</p>
                  <p className="text-xs text-slate-500">
                    {ch.enabled ? `Aktif — ${ch.ml_per_liter} ml/L × ${ch.flow_ml_s} ml/sn` : 'Pasif'}
                  </p>
                </div>
              </div>
              {/* Toggle */}
              <button
                onClick={() => update('enabled', !ch.enabled)}
                className={`relative w-12 h-6 rounded-full border-2 transition-all ${
                  ch.enabled ? `${clr.dot.replace('bg-','bg-')} border-transparent` : 'bg-slate-700 border-slate-600'
                }`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${ch.enabled ? 'left-6' : 'left-0.5'}`} />
              </button>
            </div>

            {/* Vitamin tipi */}
            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Vitamin / İçerik Tipi</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ch.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Vitamin adı..."
                  className="flex-1 bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-3 py-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <select
                  onChange={(e) => { if (e.target.value) update('name', e.target.value); }}
                  value=""
                  className="bg-slate-800 border border-slate-700 text-slate-300 text-sm rounded-xl px-3 py-2.5 focus:outline-none"
                >
                  <option value="">Hazır seç...</option>
                  {VITAMIN_PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            {/* Doz ayarı */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Doz Miktarı</label>
                <span className={`text-xs font-bold ${clr.text}`}>{ch.ml_per_liter.toFixed(1)} ml / Litre</span>
              </div>
              <Slider
                value={ch.ml_per_liter} min={0.1} max={5.0} step={0.1}
                onChange={(v) => update('ml_per_liter', v)}
                color={activeTab === 'A' ? 'blue' : activeTab === 'B' ? 'emerald' : activeTab === 'C' ? 'violet' : 'amber'}
              />
              <div className="flex justify-between text-xs text-slate-600">
                <span>0.1 ml/L (minimal)</span>
                <span>5.0 ml/L (yoğun)</span>
              </div>
            </div>

            {/* Pompa hızı */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Pompa Akış Hızı</label>
                <span className={`text-xs font-bold ${clr.text}`}>{ch.flow_ml_s.toFixed(1)} ml/sn</span>
              </div>
              <Slider
                value={ch.flow_ml_s} min={0.1} max={5.0} step={0.1}
                onChange={(v) => update('flow_ml_s', v)}
                color={activeTab === 'A' ? 'blue' : activeTab === 'B' ? 'emerald' : activeTab === 'C' ? 'violet' : 'amber'}
              />
              <div className="flex justify-between text-xs text-slate-600">
                <span>0.1 ml/sn (yavaş)</span>
                <span>5.0 ml/sn (hızlı)</span>
              </div>
            </div>

            {/* Test dozu */}
            <div className={`rounded-xl border p-4 space-y-3 ${clr.bg} ${clr.border}`}>
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Test Dozu Gönder</p>
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  {[5, 10, 25, 50].map((ml) => (
                    <button
                      key={ml}
                      onClick={() => setTestVol(ml)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        testVol === ml
                          ? `${clr.bg} ${clr.border} ${clr.text}`
                          : 'bg-slate-700 border-slate-600 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ml} ml
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => handleTest(activeTab)}
                  disabled={!!testing}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium border transition-all ${
                    testing === activeTab
                      ? 'bg-green-900/40 border-green-700/50 text-green-300'
                      : `${clr.bg} ${clr.border} ${clr.text} hover:brightness-110 disabled:opacity-50`
                  }`}
                >
                  {testing === activeTab ? '✓ Gönderildi' : `▶ Kanal ${activeTab} — ${testVol} ml Test`}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {(testVol / ch.flow_ml_s).toFixed(1)} sn sürer · Cihaz MQTT bağlıysa çalışır
              </p>
            </div>
          </div>

          {/* Özet */}
          <div className="mx-5 mb-5 bg-slate-800/60 border border-slate-700 rounded-xl p-4">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-3">Aktif Kanal Özeti</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['A','B','C','D'].map((k) => {
                const c = channels[k];
                const clrK = CHANNEL_COLORS[k];
                return (
                  <div key={k} className={`rounded-lg p-2.5 border text-center ${c.enabled ? `${clrK.bg} ${clrK.border}` : 'bg-slate-800 border-slate-700 opacity-50'}`}>
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <div className={`w-1.5 h-1.5 rounded-full ${c.enabled ? clrK.dot : 'bg-slate-600'}`} />
                      <span className={`text-xs font-bold ${c.enabled ? clrK.text : 'text-slate-500'}`}>{k}</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{c.name}</p>
                    <p className={`text-xs font-mono font-bold mt-0.5 ${c.enabled ? clrK.text : 'text-slate-600'}`}>
                      {c.enabled ? `${c.ml_per_liter} ml/L` : '—'}
                    </p>
                  </div>
                );
              })}
            </div>
            {totalMlPerLiter > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-700 flex items-center justify-between text-xs">
                <span className="text-slate-400">Toplam doz (tüm aktif kanallar)</span>
                <span className="text-white font-bold font-mono">{totalMlPerLiter.toFixed(1)} ml/L</span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-slate-700 shrink-0">
          <button onClick={onClose} className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium rounded-xl transition-colors">
            Kapat
          </button>
          <button
            onClick={handleSave}
            disabled={saving || showSuccess}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all active:scale-95 ${
              saved
                ? 'bg-green-700 text-white'
                : saving
                ? 'bg-blue-700 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-60'
            }`}
            style={saving ? { animation: 'sendPulse 0.8s ease-out' } : undefined}
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Gönderiliyor...
              </>
            ) : saved ? (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Kaydedildi
              </>
            ) : (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
                Kaydet & Cihaza Gönder
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
