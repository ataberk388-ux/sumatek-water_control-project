import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api/client';

// ── Helpers ───────────────────────────────────────────────────────────────
const LOC_TYPE = {
  depot:   { label: 'Depo',  color: 'text-blue-400',   bg: 'bg-blue-900/20',   border: 'border-blue-700/40',   icon: '🏭' },
  vehicle: { label: 'Araç',  color: 'text-amber-400',  bg: 'bg-amber-900/20',  border: 'border-amber-700/40',  icon: '🚚' },
  dealer:  { label: 'Bayi',  color: 'text-emerald-400',bg: 'bg-emerald-900/20',border: 'border-emerald-700/40',icon: '🏪' },
  field:   { label: 'Saha',  color: 'text-violet-400', bg: 'bg-violet-900/20', border: 'border-violet-700/40', icon: '📍' },
};

const STATUS_LABEL = { pending: 'Bekliyor', in_transit: 'Yolda', completed: 'Tamamlandı', cancelled: 'İptal' };
const STATUS_COLOR = {
  pending: 'bg-amber-900/40 text-amber-300 border-amber-700/40',
  in_transit: 'bg-blue-900/40 text-blue-300 border-blue-700/40',
  completed: 'bg-green-900/40 text-green-300 border-green-700/40',
  cancelled: 'bg-red-900/30 text-red-400 border-red-700/30',
};

function fmt(n) { return (n ?? 0).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 1 }); }

// ── Transfer modal ────────────────────────────────────────────────────────
function TransferModal({ locations, products, stock, onClose, onCreated }) {
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc,   setToLoc]   = useState('');
  const [items,   setItems]   = useState([{ product_id: '', quantity: 1 }]);
  const [notes,   setNotes]   = useState('');
  const [saving,  setSaving]  = useState(false);
  const [error,   setError]   = useState('');

  const addItem    = () => setItems((p) => [...p, { product_id: '', quantity: 1 }]);
  const removeItem = (i) => setItems((p) => p.filter((_, j) => j !== i));
  const updateItem = (i, k, v) => setItems((p) => p.map((it, j) => j === i ? { ...it, [k]: v } : it));

  const availableQty = (productId) => {
    if (!fromLoc || !productId) return null;
    const s = stock.find((s) => s.product_id === productId && s.location_id === fromLoc);
    return s ? parseFloat(s.quantity) : 0;
  };

  const handleSubmit = async () => {
    if (!toLoc) { setError('Hedef lokasyon seçin'); return; }
    const filled = items.filter((it) => it.product_id && it.quantity > 0);
    if (!filled.length) { setError('En az bir ürün ekleyin'); return; }
    setSaving(true); setError('');
    try {
      await api.post('/inventory/transfers', {
        from_location_id: fromLoc || null,
        to_location_id:   toLoc,
        items: filled.map((it) => ({ product_id: it.product_id, quantity: parseFloat(it.quantity) })),
        notes,
        created_by: 'admin',
      });
      onCreated();
      onClose();
    } catch (e) {
      setError(e.response?.data?.error || 'Transfer oluşturulamadı');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white">Yeni Transfer Fişi</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* From / To */}
          <div className="grid grid-cols-2 gap-4">
            {[['fromLoc','Kaynak (boş = tedarikçi)', setFromLoc], ['toLoc','Hedef *', setToLoc]].map(([k, label, setter]) => (
              <div key={k}>
                <label className="block text-xs text-slate-400 font-medium mb-1">{label}</label>
                <select value={k === 'fromLoc' ? fromLoc : toLoc} onChange={(e) => setter(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500">
                  <option value="">— Seçin —</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{LOC_TYPE[l.type]?.icon} {l.name}</option>)}
                </select>
              </div>
            ))}
          </div>

          {/* Line items */}
          <div className="space-y-2">
            <label className="block text-xs text-slate-400 font-medium">Ürünler</label>
            {items.map((item, i) => {
              const prod = products.find((p) => p.id === item.product_id);
              const avail = availableQty(item.product_id);
              return (
                <div key={i} className="flex gap-2 items-start">
                  <select value={item.product_id} onChange={(e) => updateItem(i, 'product_id', e.target.value)}
                    className="flex-1 bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500">
                    <option value="">— Ürün seçin —</option>
                    {products.filter((p) => !p.is_serialized).map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>
                    ))}
                  </select>
                  <div className="w-24">
                    <input type="number" min={0.1} step={0.1} value={item.quantity}
                      onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                      className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
                    {avail != null && (
                      <p className={`text-xs mt-0.5 text-center ${avail < item.quantity ? 'text-red-400' : 'text-slate-500'}`}>
                        Mevcut: {avail} {prod?.unit || ''}
                      </p>
                    )}
                  </div>
                  {items.length > 1 && (
                    <button onClick={() => removeItem(i)} className="text-slate-600 hover:text-red-400 mt-2 transition-colors">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  )}
                </div>
              );
            })}
            <button onClick={addItem} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
              Ürün Ekle
            </button>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Notlar</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 resize-none"
              placeholder="İsteğe bağlı not..." />
          </div>

          {error && <p className="text-sm text-red-400 bg-red-900/20 border border-red-800/40 rounded-xl px-3 py-2">{error}</p>}
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-slate-800">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-sm font-medium hover:bg-slate-800 transition-colors">İptal</button>
          <button onClick={handleSubmit} disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-bold transition-all">
            {saving ? 'Oluşturuluyor...' : 'Fiş Oluştur'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Stock card ────────────────────────────────────────────────────────────
function StockCard({ item, allLocations }) {
  const qty      = parseFloat(item.quantity);
  const minLevel = parseInt(item.min_stock_level) || 0;
  const isLow    = minLevel > 0 && qty < minLevel;
  const pct      = minLevel > 0 ? Math.min(100, Math.round((qty / (minLevel * 3)) * 100)) : 50;

  return (
    <div className={`bg-slate-800/60 rounded-xl border p-4 transition-all ${isLow ? 'border-red-700/60 ring-1 ring-red-700/30' : 'border-slate-700 hover:border-slate-600'}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{item.product_name}</p>
          <p className="text-xs text-slate-500 font-mono">{item.sku}</p>
        </div>
        {isLow && (
          <span className="text-xs bg-red-900/50 text-red-300 border border-red-700/50 px-2 py-0.5 rounded-full shrink-0 animate-pulse">⚠ Düşük</span>
        )}
      </div>
      <div className="flex items-end justify-between mb-2">
        <p className={`text-2xl font-black font-mono ${isLow ? 'text-red-400' : 'text-white'}`}>
          {fmt(qty)} <span className="text-sm font-normal text-slate-400">{item.unit}</span>
        </p>
        {minLevel > 0 && (
          <p className="text-xs text-slate-600">Min: {minLevel} {item.unit}</p>
        )}
      </div>
      {minLevel > 0 && (
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-700 ${isLow ? 'bg-red-500' : pct < 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
            style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="text-xs text-slate-600 mt-1.5">{item.category}</p>
    </div>
  );
}

// ── Transfer row ──────────────────────────────────────────────────────────
function TransferRow({ transfer, onComplete, onCancel }) {
  const [acting, setActing] = useState(false);

  const doAction = async (status) => {
    setActing(true);
    try { await api.patch(`/inventory/transfers/${transfer.id}/status`, { status }); onComplete(); }
    catch (e) { alert(e.response?.data?.error || 'İşlem başarısız'); }
    finally { setActing(false); }
  };

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-white font-mono">{transfer.transfer_no}</p>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLOR[transfer.status]}`}>
                {STATUS_LABEL[transfer.status]}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {transfer.from_name ? `${LOC_TYPE[transfer.from_type]?.icon} ${transfer.from_name}` : '📦 Tedarikçi'}
              {' → '}
              {transfer.to_name ? `${LOC_TYPE[transfer.to_type]?.icon} ${transfer.to_name}` : '📍 Saha'}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">{new Date(transfer.created_at).toLocaleDateString('tr-TR')} · {transfer.created_by || 'admin'}</p>
          </div>
        </div>

        {/* Actions */}
        {transfer.status === 'pending' && (
          <div className="flex gap-2">
            <button disabled={acting} onClick={() => doAction('in_transit')}
              className="text-xs px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-600/40 text-blue-300 rounded-lg transition-all">
              Yola Çıkardı
            </button>
            <button disabled={acting} onClick={() => doAction('cancelled')}
              className="text-xs px-3 py-1.5 hover:bg-red-900/30 border border-slate-700 text-slate-500 hover:text-red-400 hover:border-red-700/40 rounded-lg transition-all">
              İptal
            </button>
          </div>
        )}
        {transfer.status === 'in_transit' && (
          <button disabled={acting} onClick={() => doAction('completed')}
            className="text-xs px-4 py-1.5 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-all">
            ✓ Teslim Alındı
          </button>
        )}
        {transfer.completed_at && (
          <p className="text-xs text-slate-600">{new Date(transfer.completed_at).toLocaleDateString('tr-TR')}</p>
        )}
      </div>

      {/* Items */}
      {transfer.items && (
        <div className="mt-3 flex gap-2 flex-wrap">
          {transfer.items.map((it, i) => (
            <div key={i} className="flex items-center gap-1.5 bg-slate-700/40 border border-slate-700 rounded-lg px-2.5 py-1">
              <span className="text-xs text-slate-300 font-medium">{it.product_name}</span>
              <span className="text-xs text-slate-500">×{fmt(it.quantity)} {it.unit}</span>
              {it.serial_number && <span className="text-xs text-violet-400 font-mono">{it.serial_number}</span>}
            </div>
          ))}
        </div>
      )}
      {transfer.notes && <p className="text-xs text-slate-500 mt-2 italic">"{transfer.notes}"</p>}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────
export function InventoryPage() {
  const qc = useQueryClient();

  const { data: locations  = [] } = useQuery({ queryKey: ['inv-locations'],  queryFn: () => api.get('/inventory/locations').then((r) => r.data),  staleTime: 60000 });
  const { data: products   = [] } = useQuery({ queryKey: ['inv-products'],   queryFn: () => api.get('/inventory/products').then((r) => r.data),   staleTime: 60000 });
  const { data: stock      = [] } = useQuery({ queryKey: ['inv-stock'],      queryFn: () => api.get('/inventory/stock').then((r) => r.data),      staleTime: 30000 });
  const { data: transfers  = [] } = useQuery({ queryKey: ['inv-transfers'],  queryFn: () => api.get('/inventory/transfers').then((r) => r.data),  staleTime: 15000 });

  const [activeLoc,      setActiveLoc]      = useState('all');
  const [activeTab,      setActiveTab]      = useState('stock');  // stock | transfers
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [statusFilter,   setStatusFilter]   = useState('');

  const refetch = () => { qc.invalidateQueries(['inv-stock']); qc.invalidateQueries(['inv-transfers']); };

  // Filtered stock
  const filteredStock = activeLoc === 'all'
    ? stock
    : stock.filter((s) => s.location_id === activeLoc);

  // Filtered transfers
  const filteredTransfers = statusFilter ? transfers.filter((t) => t.status === statusFilter) : transfers;

  // KPIs
  const lowStockCount   = stock.filter((s) => parseInt(s.min_stock_level) > 0 && parseFloat(s.quantity) < parseInt(s.min_stock_level)).length;
  const pendingTransfers = transfers.filter((t) => ['pending', 'in_transit'].includes(t.status)).length;
  const totalProductTypes = [...new Set(stock.map((s) => s.product_id))].length;
  const totalTransfers  = transfers.filter((t) => t.status === 'completed').length;

  return (
    <div className="p-6 space-y-6 min-h-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-blue-900/50 border border-blue-700/50 flex items-center justify-center text-xl">📦</div>
          <div>
            <h1 className="text-2xl font-black text-white">Envanter Yönetimi</h1>
            <p className="text-sm text-slate-500 mt-0.5">Depo · Araç · Bayi stokları ve transfer fişleri</p>
          </div>
        </div>
        <button onClick={() => setShowTransferModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl transition-all active:scale-95 shadow-lg shadow-blue-900/40">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
          Yeni Transfer Fişi
        </button>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: '📋', label: 'Ürün Türü', value: totalProductTypes,  sub: 'katalogda', color: 'text-blue-400' },
          { icon: '⚠️', label: 'Düşük Stok', value: lowStockCount,     sub: 'kalem uyarı', color: lowStockCount > 0 ? 'text-red-400' : 'text-slate-400', pulse: lowStockCount > 0 },
          { icon: '🔄', label: 'Aktif Transfer', value: pendingTransfers, sub: 'bekliyor/yolda', color: pendingTransfers > 0 ? 'text-amber-400' : 'text-slate-400' },
          { icon: '✅', label: 'Tamamlanan', value: totalTransfers,    sub: 'transfer fişi', color: 'text-emerald-400' },
        ].map((k) => (
          <div key={k.label} className="bg-slate-800 rounded-2xl border border-slate-700 p-4 flex items-center gap-4">
            <div className="text-3xl shrink-0">{k.icon}</div>
            <div>
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className={`text-2xl font-black ${k.color} ${k.pulse ? 'animate-pulse' : ''}`}>{k.value}</p>
              <p className="text-xs text-slate-600">{k.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Location tabs ── */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setActiveLoc('all')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium whitespace-nowrap transition-all ${
            activeLoc === 'all' ? 'bg-slate-700 border-slate-500 text-white' : 'border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600'
          }`}>
          🌐 Tüm Lokasyonlar
          <span className="bg-slate-600 text-slate-300 text-xs px-1.5 py-0.5 rounded-full">{locations.length}</span>
        </button>
        {locations.map((loc) => {
          const t = LOC_TYPE[loc.type] || LOC_TYPE.depot;
          const locStock = stock.filter((s) => s.location_id === loc.id);
          const locLow   = locStock.filter((s) => parseInt(s.min_stock_level) > 0 && parseFloat(s.quantity) < parseInt(s.min_stock_level)).length;
          return (
            <button key={loc.id} onClick={() => setActiveLoc(loc.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium whitespace-nowrap transition-all ${
                activeLoc === loc.id ? `${t.bg} ${t.border} ${t.color}` : 'border-slate-700 text-slate-400 hover:text-slate-200 hover:border-slate-600'
              }`}>
              {t.icon} {loc.name}
              {locLow > 0 && <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full animate-pulse">{locLow}</span>}
            </button>
          );
        })}
      </div>

      {/* ── Selected location info ── */}
      {activeLoc !== 'all' && (() => {
        const loc = locations.find((l) => l.id === activeLoc);
        if (!loc) return null;
        const t = LOC_TYPE[loc.type] || LOC_TYPE.depot;
        return (
          <div className={`rounded-xl border p-4 ${t.bg} ${t.border} flex items-center justify-between`}>
            <div className="flex items-center gap-3">
              <span className="text-2xl">{t.icon}</span>
              <div>
                <p className={`font-bold ${t.color}`}>{loc.name}</p>
                <p className="text-xs text-slate-500">{loc.address}</p>
              </div>
            </div>
            <div className="text-right">
              {loc.contact_name && <p className="text-xs text-slate-400">{loc.contact_name}</p>}
              {loc.contact_phone && <p className="text-xs text-slate-500 font-mono">{loc.contact_phone}</p>}
            </div>
          </div>
        );
      })()}

      {/* ── Tabs ── */}
      <div className="flex gap-1 border-b border-slate-800">
        {[['stock','📦 Stok Durumu'], ['transfers','🔄 Transfer Fişleri']].map(([id, label]) => (
          <button key={id} onClick={() => setActiveTab(id)}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === id ? 'border-blue-500 text-white' : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* ── Stock tab ── */}
      {activeTab === 'stock' && (
        <div>
          {filteredStock.length === 0 ? (
            <div className="py-16 text-center bg-slate-800/40 rounded-2xl border border-slate-700">
              <p className="text-4xl mb-3 opacity-30">📦</p>
              <p className="text-slate-400">Bu lokasyonda stok kaydı yok</p>
            </div>
          ) : (
            <>
              {/* Group by location when showing all */}
              {activeLoc === 'all' ? (
                locations.map((loc) => {
                  const locItems = filteredStock.filter((s) => s.location_id === loc.id);
                  if (!locItems.length) return null;
                  const t = LOC_TYPE[loc.type] || LOC_TYPE.depot;
                  return (
                    <div key={loc.id} className="mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-lg">{t.icon}</span>
                        <h3 className={`text-sm font-bold ${t.color}`}>{loc.name}</h3>
                        <span className="text-xs text-slate-600">({locItems.length} ürün türü)</span>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {locItems.map((s) => <StockCard key={s.id} item={s} allLocations={locations} />)}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {filteredStock.map((s) => <StockCard key={s.id} item={s} allLocations={locations} />)}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Transfers tab ── */}
      {activeTab === 'transfers' && (
        <div className="space-y-4">
          {/* Filter pills */}
          <div className="flex gap-2 flex-wrap">
            {[['', 'Tümü'], ['pending','Bekliyor'], ['in_transit','Yolda'], ['completed','Tamamlandı'], ['cancelled','İptal']].map(([val, label]) => (
              <button key={val} onClick={() => setStatusFilter(val)}
                className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-all ${
                  statusFilter === val ? 'bg-slate-700 border-slate-500 text-white' : 'border-slate-700 text-slate-500 hover:text-slate-300'
                }`}>
                {label}
                {val === '' && <span className="ml-1 text-slate-600">({transfers.length})</span>}
                {val !== '' && <span className="ml-1 text-slate-600">({transfers.filter((t) => t.status === val).length})</span>}
              </button>
            ))}
          </div>

          {filteredTransfers.length === 0 ? (
            <div className="py-16 text-center bg-slate-800/40 rounded-2xl border border-slate-700">
              <p className="text-4xl mb-3 opacity-30">🔄</p>
              <p className="text-slate-400">Transfer fişi bulunamadı</p>
              <button onClick={() => setShowTransferModal(true)} className="mt-3 text-sm text-blue-400 hover:text-blue-300">+ Yeni Transfer Fişi Oluştur</button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTransfers.map((t) => (
                <TransferRow key={t.id} transfer={t} onComplete={refetch} onCancel={refetch} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Transfer modal ── */}
      {showTransferModal && (
        <TransferModal
          locations={locations}
          products={products}
          stock={stock}
          onClose={() => setShowTransferModal(false)}
          onCreated={refetch}
        />
      )}
    </div>
  );
}
