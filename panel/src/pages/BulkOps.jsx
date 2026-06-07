import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeviceStore } from '../store/deviceStore';
import api from '../api/client';

const DEVICE_ORDER = [
  'device_001','device_002','device_003','device_004',
  'device_005','device_006','device_007','device_008',
];

export function BulkOps() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState(new Set());
  const [toast, setToast] = useState(null);

  const { data: rawDevices = [] } = useQuery({
    queryKey: ['devices'],
    queryFn: () => api.get('/devices').then((r) => r.data),
    staleTime: 300000,
  });

  const configOverrides = useDeviceStore((s) => s.configOverrides);

  const devices = DEVICE_ORDER
    .map((id) => rawDevices.find((d) => d.device_id === id))
    .filter(Boolean)
    .map((d) => ({
      ...d,
      config: { ...(d.config || {}), ...(configOverrides[d.device_id] || {}) },
    }));

  const toggle = (id) =>
    setSelected((prev) => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const applyBulk = (patch) => {
    const ids = [...selected];
    if (!ids.length) return;
    ids.forEach((id) => {
      useDeviceStore.getState().setConfigOverride(id, patch);
      qc.setQueryData(['devices'], (old) =>
        Array.isArray(old) ? old.map((d) => d.device_id === id ? { ...d, config: { ...(d.config || {}), ...patch } } : d) : old
      );
      Object.entries(patch).forEach(([key, value]) =>
        api.patch(`/devices/${id}/config`, { key, value }).catch(() => {})
      );
    });
    showToast(`${ids.length} cihaza uygulandı`);
  };

  const selCount = selected.size;
  const allSelected = devices.length > 0 && devices.every((d) => selected.has(d.device_id));

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(devices.map((d) => d.device_id)));
  };

  return (
    <div className="p-6 space-y-6 min-h-full">
      <div>
        <h1 className="text-2xl font-bold text-white">Toplu İşlemler</h1>
        <p className="text-sm text-slate-500 mt-0.5">Birden fazla cihazı aynı anda yönetin</p>
      </div>

      {toast && (
        <div className="bg-green-900/40 border border-green-700/50 rounded-xl px-4 py-3 flex items-center gap-2 text-green-300 text-sm font-medium">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

        {/* ── Cihaz listesi ── */}
        <div className="xl:col-span-2 space-y-3">
          {/* Tümünü seç */}
          <div className="flex items-center gap-3 px-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <div
                onClick={toggleAll}
                className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all cursor-pointer ${
                  allSelected ? 'bg-blue-600 border-blue-500' : 'border-slate-600 bg-slate-700 hover:border-slate-500'
                }`}
              >
                {allSelected && (
                  <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className="text-sm text-slate-400">{allSelected ? 'Seçimi Temizle' : 'Tümünü Seç'}</span>
            </label>
            {selCount > 0 && (
              <span className="text-xs text-blue-400 font-medium ml-auto">{selCount} / {devices.length} seçili</span>
            )}
          </div>

          {devices.map((d) => {
            const cfg = d.config || {};
            const isMaint  = cfg.maintenance === true;
            const isActive = cfg.active !== false && !isMaint;
            const isSel    = selected.has(d.device_id);

            return (
              <div
                key={d.device_id}
                onClick={() => toggle(d.device_id)}
                className={`bg-slate-800 rounded-2xl border-2 p-4 cursor-pointer transition-all ${
                  isSel ? 'border-blue-500 bg-blue-900/10 shadow-md shadow-blue-900/20' : 'border-slate-700 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center gap-4">
                  {/* Checkbox */}
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                    isSel ? 'bg-blue-600 border-blue-500' : 'border-slate-600 bg-slate-700'
                  }`}>
                    {isSel && (
                      <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>

                  {/* Status dot */}
                  <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    isMaint ? 'bg-amber-400' : isActive ? 'bg-green-400 animate-pulse' : 'bg-slate-500'
                  }`} />

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm">{d.name}</p>
                    <p className="text-xs text-slate-500">{d.location}</p>
                  </div>

                  {/* Badges */}
                  <div className="hidden sm:flex items-center gap-2 shrink-0">
                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${
                      isMaint  ? 'bg-amber-900/50 text-amber-300 border-amber-700/50' :
                      isActive ? 'bg-green-900/50 text-green-300 border-green-700/50' :
                                 'bg-slate-700 text-slate-400 border-slate-600'
                    }`}>
                      {isMaint ? '🔧 Bakımda' : isActive ? '✓ Aktif' : '✗ Pasif'}
                    </span>
                    {cfg.fill_enabled !== false && !isMaint && (
                      <span className="text-xs px-2 py-0.5 rounded-full border bg-blue-900/40 text-blue-300 border-blue-700/40 font-medium">Dolum Açık</span>
                    )}
                    <span className="text-xs text-slate-600">{d.device_id}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── İşlem paneli ── */}
        <div className="space-y-4 sticky top-6">
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Toplu İşlem</h2>

            {selCount === 0 ? (
              <div className="text-center py-6">
                <div className="w-10 h-10 rounded-xl bg-slate-700/60 flex items-center justify-center mx-auto mb-3">
                  <svg className="w-5 h-5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <p className="text-xs text-slate-500">Soldaki listeden cihaz seçin</p>
              </div>
            ) : (
              <>
                <div className="bg-blue-900/20 border border-blue-800/30 rounded-xl px-3 py-2 text-xs text-blue-300 font-medium">
                  {selCount} cihaz seçili — aşağıdaki işlemler hepsine uygulanır
                </div>

                {/* Durum */}
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Cihaz Durumu</p>
                  <button onClick={() => applyBulk({ active: true, maintenance: false })}
                    className="w-full py-2.5 rounded-xl bg-green-700 hover:bg-green-600 text-white text-sm font-medium transition-all">
                    ✓ Aktif Yap
                  </button>
                  <button onClick={() => applyBulk({ active: false })}
                    className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium border border-slate-600 transition-all">
                    ✗ Pasif Yap
                  </button>
                  <button onClick={() => applyBulk({ maintenance: true, active: false })}
                    className="w-full py-2.5 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-sm font-medium transition-all">
                    🔧 Bakıma Al
                  </button>
                </div>

                <div className="border-t border-slate-700" />

                {/* Dolum */}
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Dolum İzinleri</p>
                  <button onClick={() => applyBulk({ fill_enabled: true, allow_19L: true, allow_5L: true })}
                    className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-sm font-medium transition-all">
                    Tüm Dolumları Aç
                  </button>
                  <button onClick={() => applyBulk({ fill_enabled: false })}
                    className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 text-sm font-medium border border-slate-600 transition-all">
                    Dolumları Kapat
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => applyBulk({ allow_19L: true })}
                      className="py-2 rounded-xl bg-cyan-900/40 hover:bg-cyan-900/60 text-cyan-300 text-xs font-medium border border-cyan-700/30 transition-all">
                      19L Aç
                    </button>
                    <button onClick={() => applyBulk({ allow_5L: true })}
                      className="py-2 rounded-xl bg-violet-900/40 hover:bg-violet-900/60 text-violet-300 text-xs font-medium border border-violet-700/30 transition-all">
                      5L Aç
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="bg-blue-950/30 border border-blue-800/30 rounded-2xl p-4">
            <p className="text-xs text-blue-400 font-semibold mb-1">💡 Kullanım</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sol panelden cihaz seçin ya da "Tümünü Seç"e tıklayın. İşlem butonları seçili tüm cihazlara anında uygulanır.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
