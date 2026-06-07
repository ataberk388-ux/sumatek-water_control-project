import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import api from '../api/client';

const QUICK_AMOUNTS = [10, 25, 50, 100];
const QUICK_LITERS  = [10, 25, 50, 100, 200, 500];

export function Payments() {
  const qc = useQueryClient();
  const [selectedDevice, setSelectedDevice] = useState('');
  const [amount, setAmount] = useState('');
  const [tab, setTab] = useState('qr'); // 'qr' | 'manual'
  const [manualLiters, setManualLiters] = useState('');
  const [manualNote,   setManualNote]   = useState('');
  const [manualDone,   setManualDone]   = useState(null);
  const [qrData, setQrData] = useState(null);
  const [confirmed, setConfirmed] = useState(false);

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
  });

  // Poll payment status until paid
  useQuery({
    queryKey: ['payment-status', qrData?.payment_id],
    queryFn: () => api.get(`/payments/${qrData.payment_id}`).then((r) => r.data),
    enabled: !!qrData?.payment_id && !confirmed,
    refetchInterval: 3000,
    onSuccess: (data) => {
      if (data.status === 'paid') {
        setConfirmed(true);
        refetchCredits();
        setTimeout(() => { setQrData(null); setConfirmed(false); }, 3000);
      }
    },
  });

  const generateQr = useMutation({
    mutationFn: () => api.post('/payments/qr', { device_id: selectedDevice, amount_tl: parseFloat(amount) }),
    onSuccess: (res) => { setQrData(res.data); setConfirmed(false); },
  });

  const confirmDemo = useMutation({
    mutationFn: () => api.post(`/payments/${qrData.payment_id}/confirm`),
    onSuccess: () => {
      setConfirmed(true);
      refetchCredits();
      setTimeout(() => { setQrData(null); setConfirmed(false); }, 3000);
    },
  });

  const manualTopup = useMutation({
    mutationFn: () => api.post(`/devices/${selectedDevice}/credits/topup`, {
      liters: parseFloat(manualLiters),
      note: manualNote || undefined,
    }),
    onSuccess: (res) => {
      setManualDone(res.data);
      setManualLiters('');
      setManualNote('');
      refetchCredits();
      qc.invalidateQueries({ queryKey: ['credits', selectedDevice] });
      setTimeout(() => setManualDone(null), 4000);
    },
  });

  const balance = parseFloat(credits?.balance_liters ?? 0);

  return (
    <div className="p-6 min-h-full">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Ödeme & Kredi</h1>
        <p className="text-sm text-slate-500 mt-0.5">Cihaza uzaktan kredi yükleyin veya QR ödeme oluşturun</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-slate-800 rounded-xl p-1 w-fit border border-slate-700 mb-6">
        {[
          { key: 'manual', label: '⚡ Manuel Yükleme', desc: 'Anında kredi ekle' },
          { key: 'qr',     label: '📱 QR Ödeme',       desc: 'Müşteri self-servis' },
        ].map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.key ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">

        {/* ── Left: Payment form ── */}
        <div className="space-y-5">

          {/* Device selector */}
          <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700 space-y-3">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Cihaz</h2>
            <div className="grid grid-cols-1 gap-2">
              {devices.map((d) => (
                <button
                  key={d.device_id}
                  onClick={() => setSelectedDevice(d.device_id)}
                  className={`text-left px-4 py-3 rounded-xl border-2 transition-all ${
                    selectedDevice === d.device_id
                      ? 'border-blue-500 bg-blue-900/20 text-white'
                      : 'border-slate-700 bg-slate-700/30 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <span className="font-medium text-sm">{d.name}</span>
                  <span className="text-slate-500 text-xs ml-2">{d.location}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Current balance */}
          {selectedDevice && credits && (
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
              <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Mevcut Bakiye</p>
              <p className="text-4xl font-bold text-blue-400 tabular-nums">
                {balance.toFixed(1)} <span className="text-xl text-slate-500">L</span>
              </p>
              <p className="text-xs text-slate-600 mt-1">1 TL = 1 Litre</p>
            </div>
          )}

          {/* ── Manuel Yükleme ── */}
          {tab === 'manual' && (
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700 space-y-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Manuel Kredi Yükle</h2>
              <p className="text-xs text-slate-500">Seçili cihaza anında litre kredi ekler. Ödeme gateway'i atlar — sadece admin kullanımı.</p>

              {manualDone && (
                <div className="bg-green-900/30 border border-green-700/50 rounded-xl p-4 flex items-center gap-3">
                  <span className="text-xl">✅</span>
                  <div>
                    <p className="text-green-300 font-semibold text-sm">Kredi Yüklendi</p>
                    <p className="text-xs text-green-500">{manualDone.added_liters} L eklendi · Yeni bakiye: <strong>{parseFloat(manualDone.new_balance).toFixed(1)} L</strong></p>
                  </div>
                </div>
              )}

              {/* Hızlı litre seçimi */}
              <div>
                <label className="block text-xs text-slate-500 mb-2">Hızlı Seçim (Litre)</label>
                <div className="grid grid-cols-3 gap-2">
                  {QUICK_LITERS.map((l) => (
                    <button key={l} onClick={() => setManualLiters(String(l))}
                      className={`py-2 rounded-xl text-sm font-bold border-2 transition-all ${
                        manualLiters === String(l)
                          ? 'border-green-500 bg-green-900/30 text-green-300'
                          : 'border-slate-700 bg-slate-700/40 text-slate-400 hover:border-slate-600'
                      }`}>
                      {l} L
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1.5">Özel Miktar (Litre)</label>
                <input type="number" value={manualLiters} onChange={(e) => setManualLiters(e.target.value)}
                  min="1" step="1" placeholder="Örn: 150"
                  className="w-full bg-slate-700 text-white rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 border border-slate-600 text-sm" />
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1.5">Not (opsiyonel)</label>
                <input type="text" value={manualNote} onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Örn: Nakit tahsilat, promosyon..."
                  className="w-full bg-slate-700 text-white rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-green-500 border border-slate-600 text-sm" />
              </div>

              {manualLiters && parseFloat(manualLiters) > 0 && (
                <div className="bg-slate-700/50 rounded-xl p-3 text-xs text-slate-400 space-y-1">
                  <div className="flex justify-between"><span>Yüklenecek kredi</span><span className="text-white font-bold">{manualLiters} L</span></div>
                  <div className="flex justify-between"><span>TL karşılığı</span><span className="text-green-400 font-bold">{parseFloat(manualLiters).toFixed(0)} TL</span></div>
                  <div className="flex justify-between"><span>Yeni bakiye</span><span className="text-blue-400 font-bold">{(balance + parseFloat(manualLiters)).toFixed(1)} L</span></div>
                </div>
              )}

              <button
                disabled={!selectedDevice || !manualLiters || parseFloat(manualLiters) <= 0 || manualTopup.isPending}
                onClick={() => manualTopup.mutate()}
                className="w-full py-3 rounded-xl bg-green-700 hover:bg-green-600 disabled:opacity-40 text-white text-sm font-bold transition-all flex items-center justify-center gap-2"
              >
                {manualTopup.isPending ? (
                  <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Yükleniyor...</>
                ) : '⚡ Anında Kredi Yükle'}
              </button>
            </div>
          )}

          {/* Payment form or QR display */}
          {tab === 'qr' && (!qrData ? (
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700 space-y-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Tutar Seçin</h2>

              {/* Quick amounts */}
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((a) => (
                  <button
                    key={a}
                    onClick={() => setAmount(String(a))}
                    className={`py-2.5 rounded-xl text-sm font-bold transition-all border-2 ${
                      amount === String(a)
                        ? 'border-blue-500 bg-blue-900/30 text-blue-300'
                        : 'border-slate-700 bg-slate-700/40 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    {a} TL
                  </button>
                ))}
              </div>

              {/* Custom amount */}
              <div>
                <label className="block text-xs text-slate-500 mb-1.5">Özel Tutar (TL)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  min="1"
                  step="1"
                  placeholder="Miktar girin..."
                  className="w-full bg-slate-700 text-white rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500 border border-slate-600 text-sm"
                />
              </div>

              {amount && parseFloat(amount) > 0 && (
                <div className="bg-blue-950/40 border border-blue-800/30 rounded-xl p-3 text-sm">
                  <span className="text-slate-400">{amount} TL → </span>
                  <span className="text-blue-300 font-bold">{amount} L kredi</span>
                  <span className="text-slate-500"> yüklenecek</span>
                </div>
              )}

              <button
                onClick={() => generateQr.mutate()}
                disabled={!selectedDevice || !amount || parseFloat(amount) <= 0 || generateQr.isPending}
                className="w-full py-4 rounded-2xl font-bold text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all"
              >
                {generateQr.isPending ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    QR Oluşturuluyor...
                  </span>
                ) : (
                  'QR Kod Oluştur'
                )}
              </button>

              {generateQr.isError && (
                <p className="text-red-400 text-xs">
                  {generateQr.error?.response?.data?.error || 'QR oluşturulamadı.'}
                </p>
              )}
            </div>
          ) : (
            /* QR Display */
            <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
              {confirmed ? (
                <div className="flex flex-col items-center py-8 gap-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                    <svg className="w-8 h-8 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-green-400 font-bold text-lg">Ödeme Onaylandı!</p>
                    <p className="text-slate-400 text-sm mt-1">{qrData.amount_tl} TL kredi yüklendi</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-5">
                  <div>
                    <p className="text-center text-sm text-slate-300 mb-1 font-medium">QR Kodu Okutun</p>
                    <p className="text-center text-xs text-slate-500">
                      {qrData.amount_tl} TL → {qrData.credits_liters} L kredi
                    </p>
                  </div>

                  <div className="bg-white p-4 rounded-2xl shadow-xl">
                    <QRCodeSVG value={qrData.payment_url || 'https://somatek.local/pay'} size={180} />
                  </div>

                  <p className="text-yellow-400 text-xs animate-pulse flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-yellow-400 animate-ping" />
                    Ödeme bekleniyor...
                  </p>

                  {/* Demo confirm button */}
                  <div className="w-full bg-slate-700/40 border border-slate-600/40 rounded-xl p-4 text-center">
                    <p className="text-xs text-slate-500 mb-3">
                      🧪 <strong className="text-slate-400">Demo Modu</strong> — Gerçek PayTR entegrasyonu olmadan test etmek için:
                    </p>
                    <button
                      onClick={() => confirmDemo.mutate()}
                      disabled={confirmDemo.isPending}
                      className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-bold transition-all"
                    >
                      {confirmDemo.isPending ? (
                        <span className="flex items-center justify-center gap-2">
                          <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          İşleniyor...
                        </span>
                      ) : (
                        '✓ Demo: Ödemeyi Onayla & Kredi Yükle'
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => setQrData(null)}
                    className="text-slate-500 hover:text-slate-300 text-xs transition-colors"
                  >
                    İptal
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── Right: Info panel ── */}
        <div className="space-y-4">
          <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-4">Nasıl Çalışır?</h2>
            <div className="space-y-4">
              {[
                { step: '1', icon: '📱', title: 'QR Kod Oluşturun', desc: 'Cihaz ve tutarı seçin, QR kod üretin.' },
                { step: '2', icon: '💳', title: 'Ödeme Yapın', desc: 'QR kodu okutarak ödemeyi tamamlayın.' },
                { step: '3', icon: '⚡', title: 'Kredi Yüklendi', desc: 'Ödeme onaylanır, litre kredi anında yüklenir.' },
                { step: '4', icon: '💧', title: 'Dolum Başlatın', desc: 'Dolum Kontrolü sayfasından dolumu başlatın.' },
              ].map((s) => (
                <div key={s.step} className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-400 shrink-0">
                    {s.step}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">
                      {s.icon} {s.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-blue-950/30 border border-blue-800/30 rounded-2xl p-4">
            <p className="text-xs text-blue-400 font-semibold mb-1">💡 Demo Modu</p>
            <p className="text-xs text-slate-400">
              Gerçek ödeme olmadan test için QR oluşturduktan sonra{' '}
              <strong className="text-emerald-400">"Demo: Ödemeyi Onayla"</strong> butonuna basın.
              Kredi anında yüklenir.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
