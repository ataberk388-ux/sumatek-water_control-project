import { useState, useMemo } from 'react';

const TIER_CFG = {
  gold:   { label: 'Altın',  icon: '🥇', bg: 'bg-yellow-900/30', text: 'text-yellow-300', border: 'border-yellow-700/40', nextAt: null,  nextLabel: '' },
  silver: { label: 'Gümüş', icon: '🥈', bg: 'bg-slate-700/40',  text: 'text-slate-300',  border: 'border-slate-500/40',  nextAt: 600,   nextLabel: 'Altın' },
  bronze: { label: 'Bronz', icon: '🥉', bg: 'bg-orange-900/20', text: 'text-orange-400', border: 'border-orange-700/30', nextAt: 250,   nextLabel: 'Gümüş' },
};

function calcTier(l) { return l >= 600 ? 'gold' : l >= 250 ? 'silver' : 'bronze'; }

const DEVICE_LOC = {
  device_001: 'Kadıköy', device_002: 'Beşiktaş', device_003: 'Üsküdar', device_004: 'Şişli',
  device_005: 'Ataşehir', device_006: 'Maltepe', device_007: 'Pendik', device_008: 'Bağcılar',
};

const RAW = [
  { id: 'C001', name: 'Ahmet Yılmaz',   phone: '0532 *** **71', deviceId: 'device_001', fills: 48, liters: 762,  credits: 35.5,  last: '2026-06-05' },
  { id: 'C002', name: 'Fatma Kaya',     phone: '0541 *** **23', deviceId: 'device_001', fills: 31, liters: 498,  credits: 12.0,  last: '2026-06-04' },
  { id: 'C003', name: 'Mehmet Demir',   phone: '0553 *** **45', deviceId: 'device_002', fills: 72, liters: 1254, credits: 87.5,  last: '2026-06-06' },
  { id: 'C004', name: 'Ayşe Çelik',    phone: '0505 *** **89', deviceId: 'device_003', fills: 19, liters: 302,  credits: 8.0,   last: '2026-05-29' },
  { id: 'C005', name: 'Ali Şahin',     phone: '0542 *** **17', deviceId: 'device_004', fills: 56, liters: 890,  credits: 62.0,  last: '2026-06-03' },
  { id: 'C006', name: 'Zeynep Arslan', phone: '0551 *** **62', deviceId: 'device_005', fills: 14, liters: 183,  credits: 5.0,   last: '2026-06-01' },
  { id: 'C007', name: 'Hasan Koç',     phone: '0532 *** **38', deviceId: 'device_006', fills: 41, liters: 668,  credits: 45.5,  last: '2026-06-05' },
  { id: 'C008', name: 'Elif Yıldız',  phone: '0546 *** **91', deviceId: 'device_007', fills: 27, liters: 435,  credits: 22.0,  last: '2026-05-31' },
  { id: 'C009', name: 'Murat Öztürk', phone: '0558 *** **04', deviceId: 'device_008', fills: 63, liters: 1012, credits: 100.0, last: '2026-06-06' },
  { id: 'C010', name: 'Selin Aydın',  phone: '0533 *** **55', deviceId: 'device_002', fills: 8,  liters: 132,  credits: 0.0,   last: '2026-05-20' },
  { id: 'C011', name: 'Kemal Çetin',  phone: '0543 *** **76', deviceId: 'device_003', fills: 35, liters: 564,  credits: 28.0,  last: '2026-06-02' },
  { id: 'C012', name: 'Nurcan Polat', phone: '0539 *** **33', deviceId: 'device_005', fills: 22, liters: 354,  credits: 15.5,  last: '2026-06-04' },
];

const CUSTOMERS = RAW.map((c) => ({ ...c, tier: calcTier(c.liters), points: c.liters }));

// Sahte dolum geçmişi (son 5 dolum)
function mockHistory(c) {
  const base = new Date('2026-06-06');
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(base);
    d.setDate(d.getDate() - Math.round((i + 1) * (30 / 5) * (0.8 + Math.random() * 0.4)));
    const is19L = i % 2 === 0;
    return {
      date: d.toISOString().slice(0, 10),
      type: is19L ? '19L Damacana' : '5L Bidon',
      amount: is19L ? 19 : 5,
      paid: is19L ? 19 : 5,
    };
  });
}

function TierBadge({ tier }) {
  const t = TIER_CFG[tier];
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${t.bg} ${t.text} ${t.border}`}>
      {t.icon} {t.label}
    </span>
  );
}

export function Customers() {
  const [search,  setSearch]  = useState('');
  const [device,  setDevice]  = useState('all');
  const [sort,    setSort]    = useState('liters');
  const [openId,  setOpenId]  = useState(null);

  const list = useMemo(() => {
    let r = CUSTOMERS;
    if (search) r = r.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
    if (device !== 'all') r = r.filter((c) => c.deviceId === device);
    const fn = { liters: (a, b) => b.liters - a.liters, fills: (a, b) => b.fills - a.fills, credits: (a, b) => b.credits - a.credits, points: (a, b) => b.points - a.points }[sort];
    return [...r].sort(fn);
  }, [search, device, sort]);

  const totCredits = CUSTOMERS.reduce((a, c) => a + c.credits, 0);
  const totLiters  = CUSTOMERS.reduce((a, c) => a + c.liters,  0);
  const totFills   = CUSTOMERS.reduce((a, c) => a + c.fills,   0);
  const tiers      = { gold: 0, silver: 0, bronze: 0 };
  CUSTOMERS.forEach((c) => tiers[c.tier]++);

  return (
    <div className="p-6 space-y-6 min-h-full">
      <div>
        <h1 className="text-2xl font-bold text-white">Müşteri Paneli</h1>
        <p className="text-sm text-slate-500 mt-0.5">Kredi geçmişi, dolum kayıtları ve sadakat puanları</p>
      </div>

      {/* Özet */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Toplam Müşteri',      value: CUSTOMERS.length,                 color: 'text-blue-400'   },
          { label: 'Toplam Kredi Bakiye', value: `${totCredits.toFixed(0)} L`,      color: 'text-green-400'  },
          { label: 'Toplam Dolum',        value: totFills,                          color: 'text-cyan-400'   },
          { label: 'Dağıtım Hacmi',       value: `${(totLiters/1000).toFixed(1)} kL`, color: 'text-violet-400' },
        ].map((s) => (
          <div key={s.label} className="bg-slate-800 rounded-2xl border border-slate-700 p-4 text-center">
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-slate-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Sadakat seviyeleri */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { k: 'gold',   icon: '🥇', label: 'Altın Üye',  range: '600 L+',     cls: 'border-yellow-700/40 bg-yellow-900/20' },
          { k: 'silver', icon: '🥈', label: 'Gümüş Üye', range: '250–600 L',  cls: 'border-slate-600/40  bg-slate-800/60'  },
          { k: 'bronze', icon: '🥉', label: 'Bronz Üye', range: '< 250 L',    cls: 'border-orange-700/30 bg-orange-900/10' },
        ].map((t) => (
          <div key={t.k} className={`rounded-xl border p-4 ${t.cls}`}>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">{t.icon}</span>
              <p className="text-sm font-semibold text-slate-200">{t.label}</p>
            </div>
            <p className="text-2xl font-bold text-white">{tiers[t.k]}</p>
            <p className="text-xs text-slate-500 mt-0.5">{t.range}</p>
          </div>
        ))}
      </div>

      {/* Filtreler */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text" placeholder="İsme göre ara..." value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-white text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-blue-500 w-52"
        />
        <select value={device} onChange={(e) => setDevice(e.target.value)}
          className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-xl px-3 py-2.5 focus:outline-none">
          <option value="all">Tüm Cihazlar</option>
          {Object.entries(DEVICE_LOC).map(([id, loc]) => <option key={id} value={id}>{loc}</option>)}
        </select>
        <div className="flex gap-1 bg-slate-800 rounded-xl p-1 border border-slate-700">
          {[['liters','Litre'],['fills','Dolum'],['credits','Kredi'],['points','Puan']].map(([k, l]) => (
            <button key={k} onClick={() => setSort(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${sort === k ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}>
              {l}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 ml-auto">{list.length} müşteri</span>
      </div>

      {/* Liste */}
      <div className="space-y-3">
        {list.map((c) => {
          const t = TIER_CFG[c.tier];
          const isOpen = openId === c.id;
          const history = mockHistory(c);
          return (
            <div key={c.id}
              className={`bg-slate-800 rounded-2xl border transition-all ${isOpen ? 'border-blue-500 shadow-lg shadow-blue-900/20' : 'border-slate-700 hover:border-slate-600'}`}>
              <div className="flex items-center gap-4 p-4 cursor-pointer" onClick={() => setOpenId(isOpen ? null : c.id)}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 ${t.bg} border ${t.border}`}>
                  {t.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-white font-semibold text-sm">{c.name}</p>
                    <TierBadge tier={c.tier} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{c.phone} · {DEVICE_LOC[c.deviceId]}</p>
                </div>
                <div className="hidden sm:flex items-center gap-5 shrink-0">
                  {[
                    { val: c.fills,           sub: 'Dolum',  color: 'text-blue-400'   },
                    { val: `${c.liters} L`,   sub: 'Toplam', color: 'text-cyan-400'   },
                    { val: `${c.credits} L`,  sub: 'Kredi',  color: c.credits > 0 ? 'text-green-400' : 'text-slate-500' },
                    { val: `${c.points} pt`,  sub: 'Puan',   color: 'text-violet-400' },
                  ].map((s) => (
                    <div key={s.sub} className="text-center">
                      <p className={`text-sm font-bold ${s.color}`}>{s.val}</p>
                      <p className="text-xs text-slate-600">{s.sub}</p>
                    </div>
                  ))}
                </div>
                <svg className={`w-4 h-4 text-slate-600 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>

              {isOpen && (
                <div className="px-4 pb-4 border-t border-slate-700 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Kredi & Sadakat */}
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Kredi & Sadakat</p>
                    <div className="bg-slate-700/50 rounded-xl p-3 space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-slate-400">Mevcut Kredi</span><span className={`font-bold ${c.credits > 0 ? 'text-green-400' : 'text-slate-500'}`}>{c.credits} L</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">Sadakat Puanı</span><span className="font-bold text-violet-400">{c.points} pt</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">Son Dolum</span><span className="text-slate-300">{c.last}</span></div>
                      {t.nextAt && (
                        <div className="pt-1">
                          <div className="flex justify-between text-xs text-slate-500 mb-1">
                            <span>{t.nextLabel}'a {t.nextAt - c.liters} L kaldı</span>
                            <span>{Math.round(c.liters / t.nextAt * 100)}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-600 rounded-full overflow-hidden">
                            <div className="h-full bg-violet-500 rounded-full" style={{ width: `${Math.min(100, c.liters / t.nextAt * 100)}%` }} />
                          </div>
                        </div>
                      )}
                      {!t.nextAt && <p className="text-xs text-yellow-400 font-medium">✓ Maksimum seviye</p>}
                    </div>
                  </div>

                  {/* İstatistikler */}
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Kullanım</p>
                    <div className="bg-slate-700/50 rounded-xl p-3 space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-slate-400">Toplam Dolum</span><span className="font-bold text-blue-400">{c.fills}</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">Toplam Hacim</span><span className="font-bold text-cyan-400">{c.liters.toLocaleString()} L</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">Ort. Dolum</span><span className="text-slate-300">{(c.liters / c.fills).toFixed(1)} L</span></div>
                      <div className="flex justify-between"><span className="text-slate-400">Cihaz</span><span className="text-slate-300">{DEVICE_LOC[c.deviceId]}</span></div>
                    </div>
                  </div>

                  {/* Son dolumlar */}
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Son Dolumlar</p>
                    <div className="bg-slate-700/50 rounded-xl p-3 space-y-2">
                      {history.map((h, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-mono">{h.date}</span>
                          <span className={`font-medium ${h.amount === 19 ? 'text-cyan-400' : 'text-violet-400'}`}>{h.type}</span>
                          <span className="text-green-400 font-semibold">{h.paid} TL</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="bg-slate-800/60 border border-slate-700 rounded-2xl p-4 text-xs text-slate-500">
        💡 Müşteri tanımlama QR kimlik veya telefon numarasıyla yapılır. Puan: 1 Litre = 1 Puan. Gümüş eşiği 250 L, Altın eşiği 600 L.
      </div>
    </div>
  );
}
