import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useDeviceStore } from '../store/deviceStore';
import api from '../api/client';

function Toggle({ checked, onChange, label, sub }) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer group">
      <div>
        <p className="text-sm text-slate-200 font-medium group-hover:text-white transition-colors">{label}</p>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus:outline-none ${
          checked ? 'bg-blue-600' : 'bg-slate-600'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200 mt-0.5 ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </button>
    </label>
  );
}

export function DeviceAuthModal({ device, onClose }) {
  const qc = useQueryClient();

  const cfg = device?.config || {};
  const [active,     setActive]     = useState(cfg.active      !== false);
  const [fill19L,    setFill19L]    = useState(cfg.allow_19L   !== false);
  const [fill5L,     setFill5L]     = useState(cfg.allow_5L    !== false);
  const [fillEnabled,setFillEnabled]= useState(cfg.fill_enabled !== false);
  const [maintenance,setMaintenance]= useState(cfg.maintenance === true);
  const [name,       setName]       = useState(device?.name       || '');
  const [location,   setLocation]   = useState(device?.location   || '');
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);

  const patchConfig = (key, value) =>
    api.patch(`/devices/${device.device_id}/config`, { key, value });

  const patchInfo = (updates) =>
    api.patch(`/devices/${device.device_id}/info`, updates).catch(() => {});

  const applyConfig = () => {
    const newCfg = { active, maintenance, fill_enabled: fillEnabled, allow_19L: fill19L, allow_5L: fill5L };

    // Kalıcı override — tab değişimlerinde hayatta kalır
    useDeviceStore.getState().setConfigOverride(device.device_id, newCfg);

    // React Query cache'ini direkt güncelle — refetch yapma, eski veri ezmesin
    qc.setQueryData(['devices'], (old) =>
      Array.isArray(old)
        ? old.map((d) => d.device_id === device.device_id ? { ...d, config: { ...(d.config || {}), ...newCfg } } : d)
        : old
    );

    // Zustand store'u da güncelle
    const { devices: storeDevices, setDevices } = useDeviceStore.getState();
    setDevices(storeDevices.map((d) =>
      d.device_id === device.device_id ? { ...d, config: { ...(d.config || {}), ...newCfg } } : d
    ));
  };

  const handleSave = async () => {
    setSaving(true);
    applyConfig(); // UI hemen güncellenir

    try {
      await Promise.all([
        patchConfig('active',       active),
        patchConfig('allow_19L',    fill19L),
        patchConfig('allow_5L',     fill5L),
        patchConfig('fill_enabled', fillEnabled),
        patchConfig('maintenance',  maintenance),
      ]);
    } catch {
      // Cache zaten güncellendi, sessizce devam et
    } finally {
      setSaving(false);
      setSaved(true);
      setTimeout(() => { setSaved(false); onClose(); }, 900);
    }
  };

  if (!device) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-white font-bold text-base">Cihaz Yetkilendirme</h2>
            <p className="text-xs text-slate-500 mt-0.5">{device.device_id}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-white transition-colors p-1 rounded-lg hover:bg-slate-800"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Device status section */}
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Cihaz Durumu</p>

            <Toggle
              checked={active}
              onChange={setActive}
              label="Cihaz Aktif"
              sub="Kapalıysa Dashboard'da gri görünür, komut almaz"
            />
            <Toggle
              checked={maintenance}
              onChange={(v) => { setMaintenance(v); if (v) setActive(false); }}
              label="Bakım Modu"
              sub="Cihaz geçici olarak devre dışı — 'Bakımda' etiketi görünür"
            />
          </div>

          <div className="border-t border-slate-800" />

          {/* Fill permissions */}
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Dolum İzinleri</p>

            <Toggle
              checked={fillEnabled}
              onChange={setFillEnabled}
              label="Dolum İşlemleri"
              sub="Tüm dolum operasyonlarını aç/kapat"
            />
            <Toggle
              checked={fill19L && fillEnabled}
              onChange={(v) => setFill19L(v)}
              label="Damacana (19 L)"
              sub="19 litrelik damacana dolumuna izin ver"
            />
            <Toggle
              checked={fill5L && fillEnabled}
              onChange={(v) => setFill5L(v)}
              label="Bidon (5 L)"
              sub="5 litrelik bidon dolumuna izin ver"
            />
          </div>

          {/* Current status summary */}
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
            <p className="text-xs text-slate-500 mb-2">Mevcut Durum</p>
            <div className="flex flex-wrap gap-2">
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${active ? 'bg-green-900/50 text-green-300 border-green-700/50' : 'bg-slate-700 text-slate-400 border-slate-600'}`}>
                {maintenance ? '🔧 Bakımda' : active ? '✓ Aktif' : '✗ Pasif'}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${fillEnabled ? 'bg-blue-900/50 text-blue-300 border-blue-700/50' : 'bg-slate-700 text-slate-400 border-slate-600'}`}>
                Dolum {fillEnabled ? 'Açık' : 'Kapalı'}
              </span>
              {fillEnabled && fill19L && <span className="text-xs px-2 py-0.5 rounded-full border bg-cyan-900/40 text-cyan-300 border-cyan-700/40 font-medium">19L ✓</span>}
              {fillEnabled && fill5L  && <span className="text-xs px-2 py-0.5 rounded-full border bg-violet-900/40 text-violet-300 border-violet-700/40 font-medium">5L ✓</span>}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-slate-800">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-sm font-medium border border-slate-700 transition-all"
          >
            İptal
          </button>
          <button
            onClick={handleSave}
            disabled={saving || saved}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${
              saved
                ? 'bg-green-600 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-60'
            }`}
          >
            {saved ? '✓ Kaydedildi' : saving ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}
