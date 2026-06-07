import { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { differenceInDays, format, parseISO, addDays } from 'date-fns';
import { tr } from 'date-fns/locale';
import api from '../api/client';

// ── Helpers ───────────────────────────────────────────────────────────────
const STATUS_LABEL = { in_stock: 'Depoda', deployed: 'Sahada', maintenance: 'Bakımda', retired: 'Emekli' };
const STATUS_STYLES = {
  in_stock:    'bg-blue-900/40 text-blue-300 border-blue-700/40',
  deployed:    'bg-green-900/40 text-green-300 border-green-700/40',
  maintenance: 'bg-amber-900/40 text-amber-300 border-amber-700/40',
  retired:     'bg-slate-700/40 text-slate-400 border-slate-600/40',
};

function warrantyStatus(warranty_end) {
  if (!warranty_end) return { label: 'Garanti yok', color: 'text-slate-500', days: null, icon: '—' };
  const days = differenceInDays(parseISO(warranty_end), new Date());
  if (days < 0)   return { label: `${Math.abs(days)} gün önce bitti`,   color: 'text-red-400',   days, icon: '✗' };
  if (days <= 30) return { label: `${days} gün kaldı`,                  color: 'text-amber-400', days, icon: '⚠' };
  if (days <= 90) return { label: `${days} gün kaldı`,                  color: 'text-yellow-400',days, icon: '!' };
  return { label: `${Math.round(days/30)} ay kaldı`,                    color: 'text-emerald-400',days, icon: '✓' };
}

function maintenanceBadge(scheduledAt) {
  if (!scheduledAt) return null;
  const days = differenceInDays(parseISO(scheduledAt), new Date());
  if (days < 0)   return { label: `${Math.abs(days)} gün gecikti`, color: 'bg-red-900/50 text-red-300 border-red-700/50', urgent: true };
  if (days <= 7)  return { label: `${days} gün sonra`,             color: 'bg-amber-900/50 text-amber-300 border-amber-700/50', urgent: true };
  if (days <= 30) return { label: `${days} gün sonra`,             color: 'bg-yellow-900/40 text-yellow-300 border-yellow-700/40', urgent: false };
  return { label: format(parseISO(scheduledAt), 'd MMM', { locale: tr }), color: 'bg-slate-700/40 text-slate-400 border-slate-600/40', urgent: false };
}

// ── Maintenance modal ─────────────────────────────────────────────────────
function MaintenanceModal({ item, onClose, onSaved }) {
  const [type,       setType]       = useState('filter_change');
  const [scheduled,  setScheduled]  = useState(new Date().toISOString().split('T')[0]);
  const [technician, setTechnician] = useState('');
  const [notes,      setNotes]      = useState('');
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState('');

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      await api.post('/inventory/maintenance', {
        inventory_item_id: item.id,
        type,
        scheduled_at: scheduled,
        technician_name: technician,
        notes,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(e.response?.data?.error || 'Kaydedilemedi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-white">Bakım Planla</h2>
            <p className="text-xs text-slate-500 mt-0.5">{item.serial_number} · {item.customer_name}</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Bakım Türü</label>
            <select value={type} onChange={(e) => setType(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500">
              <option value="filter_change">Filtre Değişimi</option>
              <option value="scheduled">Periyodik Bakım</option>
              <option value="unplanned">Plansız / Arıza</option>
              <option value="installation">Kurulum</option>
              <option value="removal">Söküm</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Planlanan Tarih *</label>
            <input type="date" value={scheduled} onChange={(e) => setScheduled(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Teknisyen</label>
            <input type="text" value={technician} onChange={(e) => setTechnician(e.target.value)}
              placeholder="Teknisyen adı"
              className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Notlar</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-800 border border-slate-600 text-slate-200 text-sm rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 resize-none"
              placeholder="Yapılacak işler..." />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-slate-800">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-slate-700 text-slate-300 text-sm hover:bg-slate-800 transition-colors">İptal</button>
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-sm font-bold transition-all">
            {saving ? 'Kaydediliyor...' : 'Bakım Planla'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Device card ───────────────────────────────────────────────────────────
function DeviceCard({ item, maintenance, onPlanMaintenance, onSelect, selected }) {
  const w     = warrantyStatus(item.warranty_end);
  const nextM = maintenance.find((m) => m.inventory_item_id === item.id && m.status === 'scheduled');
  const mb    = nextM ? maintenanceBadge(nextM?.scheduled_at) : null;

  return (
    <div onClick={() => onSelect(item)}
      className={`bg-slate-800 rounded-2xl border p-5 cursor-pointer transition-all duration-200 space-y-4 ${
        selected ? 'border-orange-500 ring-1 ring-orange-500/30 shadow-lg shadow-orange-900/20'
        : mb?.urgent ? 'border-amber-700/60 hover:border-amber-600'
        : 'border-slate-700 hover:border-slate-500'
      }`}>

      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-slate-500 font-mono mb-0.5">{item.serial_number}</p>
          <p className="font-bold text-white text-sm truncate">{item.product_name}</p>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${STATUS_STYLES[item.status]}`}>
          {STATUS_LABEL[item.status]}
        </span>
      </div>

      {/* Customer info */}
      {item.customer_name && (
        <div className="bg-slate-700/30 rounded-xl p-3">
          <p className="text-xs text-slate-400 font-medium">{item.customer_name}</p>
          {item.customer_address && <p className="text-xs text-slate-600 mt-0.5">{item.customer_address}</p>}
          {item.installed_at && (
            <p className="text-xs text-slate-600 mt-1">
              Kurulum: {format(new Date(item.installed_at), 'd MMM yyyy', { locale: tr })}
            </p>
          )}
        </div>
      )}

      {/* Warranty */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={`text-sm font-bold ${w.color}`}>{w.icon}</span>
          <div>
            <p className="text-xs text-slate-500">Garanti</p>
            <p className={`text-xs font-semibold ${w.color}`}>{w.label}</p>
          </div>
        </div>
        {item.warranty_end && (
          <p className="text-xs text-slate-600 font-mono">{format(parseISO(item.warranty_end), 'dd.MM.yyyy')}</p>
        )}
      </div>

      {/* Next maintenance */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">Sonraki Bakım</p>
        {mb ? (
          <span className={`text-xs px-2 py-0.5 rounded-full border font-semibold ${mb.color} ${mb.urgent ? 'animate-pulse' : ''}`}>
            {mb.label}
          </span>
        ) : (
          <span className="text-xs text-slate-600">Planlanmadı</span>
        )}
      </div>

      {/* IoT link */}
      {item.device_id && (
        <div className="flex items-center gap-1.5 text-xs text-blue-400">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          <span className="font-mono">{item.device_id}</span>
          <span className="text-slate-600">IoT bağlı</span>
        </div>
      )}

      {/* Actions */}
      <button type="button" onClick={(e) => { e.stopPropagation(); onPlanMaintenance(item); }}
        className="w-full py-2 text-xs font-semibold text-orange-400 border border-orange-700/40 bg-orange-900/20 hover:bg-orange-900/40 rounded-xl transition-all active:scale-95">
        🔧 Bakım Planla
      </button>
    </div>
  );
}

// ── Calendar sidebar ──────────────────────────────────────────────────────
function MaintenanceCalendar({ maintenance, items, onComplete }) {
  const [completing, setCompleting] = useState(null);

  const scheduled = maintenance
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
    .slice(0, 20);

  const handleComplete = async (m) => {
    setCompleting(m.id);
    try {
      await api.patch(`/inventory/maintenance/${m.id}`, { status: 'completed', completed_at: new Date().toISOString() });
      onComplete();
    } catch (e) { alert('İşlem başarısız'); }
    finally { setCompleting(null); }
  };

  const TYPE_LABEL = { filter_change: 'Filtre', scheduled: 'Periyodik', unplanned: 'Arıza', installation: 'Kurulum', removal: 'Söküm' };

  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          📅 Bakım Takvimi
        </h3>
        <span className="text-xs text-slate-500 bg-slate-700 px-2 py-0.5 rounded-full">{scheduled.length} kayıt</span>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-slate-700/50">
        {scheduled.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-3xl mb-2 opacity-20">📅</p>
            <p className="text-xs text-slate-500">Planlı bakım yok</p>
          </div>
        ) : scheduled.map((m) => {
          const days = differenceInDays(parseISO(m.scheduled_at), new Date());
          const overdue = days < 0;
          const urgent  = days <= 7;
          return (
            <div key={m.id} className={`px-4 py-3 space-y-1.5 ${overdue ? 'bg-red-950/20' : urgent ? 'bg-amber-950/20' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${overdue ? 'bg-red-400 animate-pulse' : urgent ? 'bg-amber-400' : 'bg-slate-500'}`} />
                  <p className="text-xs font-mono text-slate-400 shrink-0">{m.serial_number}</p>
                  <span className="text-xs bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded shrink-0">
                    {TYPE_LABEL[m.type] || m.type}
                  </span>
                </div>
                <p className={`text-xs font-bold shrink-0 ${overdue ? 'text-red-400' : urgent ? 'text-amber-400' : 'text-slate-400'}`}>
                  {overdue ? `${Math.abs(days)}g gecikti` : days === 0 ? 'Bugün' : `${days}g sonra`}
                </p>
              </div>
              <p className="text-xs text-slate-300 truncate">{m.customer_name}</p>
              {m.technician_name && <p className="text-xs text-slate-600">Teknisyen: {m.technician_name}</p>}
              {m.notes && <p className="text-xs text-slate-500 italic truncate">"{m.notes}"</p>}
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-700 font-mono">{format(parseISO(m.scheduled_at), 'dd.MM.yyyy')}</p>
                <button disabled={completing === m.id} onClick={() => handleComplete(m)}
                  className="text-xs px-2.5 py-1 bg-green-900/40 hover:bg-green-900/70 border border-green-700/40 text-green-400 rounded-lg transition-all disabled:opacity-50">
                  {completing === m.id ? '...' : '✓ Tamamlandı'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────
export function DeviceRegistry() {
  const qc = useQueryClient();

  const { data: items       = [] } = useQuery({ queryKey: ['inv-items'],       queryFn: () => api.get('/inventory/items').then((r) => r.data),       staleTime: 30000 });
  const { data: maintenance = [] } = useQuery({ queryKey: ['inv-maintenance'], queryFn: () => api.get('/inventory/maintenance').then((r) => r.data), staleTime: 15000 });

  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [planItem,     setPlanItem]     = useState(null);

  const refetch = () => { qc.invalidateQueries(['inv-items']); qc.invalidateQueries(['inv-maintenance']); };

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (statusFilter && it.status !== statusFilter) return false;
      if (search) {
        const q = search.toLowerCase();
        return (it.serial_number || '').toLowerCase().includes(q) ||
               (it.customer_name || '').toLowerCase().includes(q) ||
               (it.product_name  || '').toLowerCase().includes(q) ||
               (it.device_id     || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [items, search, statusFilter]);

  // KPIs
  const overdueCount  = maintenance.filter((m) => m.status === 'scheduled' && differenceInDays(parseISO(m.scheduled_at), new Date()) < 0).length;
  const urgentCount   = maintenance.filter((m) => m.status === 'scheduled' && differenceInDays(parseISO(m.scheduled_at), new Date()) <= 7 && differenceInDays(parseISO(m.scheduled_at), new Date()) >= 0).length;
  const expiredWarranty = items.filter((it) => it.warranty_end && differenceInDays(parseISO(it.warranty_end), new Date()) < 0).length;
  const expiringWarranty = items.filter((it) => it.warranty_end && differenceInDays(parseISO(it.warranty_end), new Date()) >= 0 && differenceInDays(parseISO(it.warranty_end), new Date()) <= 90).length;

  return (
    <div className="p-6 space-y-6 min-h-full">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-2xl bg-orange-900/50 border border-orange-700/50 flex items-center justify-center text-xl">🔧</div>
          <div>
            <h1 className="text-2xl font-black text-white">Cihaz Envanteri</h1>
            <p className="text-sm text-slate-500 mt-0.5">Seri no · Garanti · Bakım takvimi · Müşteri sahaları</p>
          </div>
        </div>
        <button onClick={() => {/* TODO: new device drawer */}}
          className="flex items-center gap-2 px-4 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold rounded-xl transition-all active:scale-95">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
          Cihaz Kayıt Et
        </button>
      </div>

      {/* ── KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: '📟', label: 'Toplam Cihaz', value: items.length, sub: 'kayıtlı birim', color: 'text-blue-400' },
          { icon: '⏰', label: 'Gecikmiş Bakım', value: overdueCount, sub: `+${urgentCount} acil`, color: overdueCount > 0 ? 'text-red-400' : 'text-slate-400', pulse: overdueCount > 0 },
          { icon: '🛡️', label: 'Garanti Bitti', value: expiredWarranty, sub: `${expiringWarranty} bitiyor`, color: expiredWarranty > 0 ? 'text-amber-400' : 'text-slate-400' },
          { icon: '✅', label: 'Aktif Sahada', value: items.filter((i) => i.status === 'deployed').length, sub: 'konuşlandırılmış', color: 'text-emerald-400' },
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

      {/* ── Search + Filters ── */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-52">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Seri no, müşteri, cihaz ID..."
            className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:border-blue-500 placeholder-slate-600" />
        </div>
        {['', 'in_stock', 'deployed', 'maintenance', 'retired'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)}
            className={`px-4 py-2 text-sm font-medium rounded-xl border transition-all whitespace-nowrap ${
              statusFilter === s ? 'bg-slate-700 border-slate-500 text-white' : 'border-slate-700 text-slate-400 hover:text-slate-200'
            }`}>
            {s === '' ? `Tümü (${items.length})` : `${STATUS_LABEL[s]} (${items.filter((i) => i.status === s).length})`}
          </button>
        ))}
      </div>

      {/* ── Main grid + sidebar ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Device cards */}
        <div className="lg:col-span-2">
          {filtered.length === 0 ? (
            <div className="py-16 text-center bg-slate-800/40 rounded-2xl border border-slate-700">
              <p className="text-4xl mb-3 opacity-30">🔧</p>
              <p className="text-slate-400">{search ? 'Eşleşen cihaz bulunamadı' : 'Kayıtlı cihaz yok'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((item) => (
                <DeviceCard
                  key={item.id}
                  item={item}
                  maintenance={maintenance}
                  selected={selectedItem?.id === item.id}
                  onSelect={setSelectedItem}
                  onPlanMaintenance={setPlanItem}
                />
              ))}
            </div>
          )}
        </div>

        {/* Calendar sidebar */}
        <div className="h-[600px]">
          <MaintenanceCalendar maintenance={maintenance} items={items} onComplete={refetch} />
        </div>
      </div>

      {/* ── Detail panel ── */}
      {selectedItem && (() => {
        const allM = maintenance.filter((m) => m.inventory_item_id === selectedItem.id);
        const w    = warrantyStatus(selectedItem.warranty_end);
        return (
          <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">{selectedItem.serial_number}</h2>
                <p className="text-sm text-slate-400 mt-0.5">{selectedItem.product_name} · {selectedItem.category}</p>
              </div>
              <button onClick={() => setSelectedItem(null)} className="text-slate-500 hover:text-white transition-colors">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Durum', value: STATUS_LABEL[selectedItem.status] },
                { label: 'Garanti', value: <span className={w.color}>{w.icon} {w.label}</span> },
                { label: 'Müşteri', value: selectedItem.customer_name || '—' },
                { label: 'IoT ID', value: <span className="font-mono text-blue-400">{selectedItem.device_id || '—'}</span> },
              ].map((f) => (
                <div key={f.label} className="bg-slate-700/40 rounded-xl p-3">
                  <p className="text-xs text-slate-500 mb-1">{f.label}</p>
                  <p className="text-sm font-semibold text-slate-200">{f.value}</p>
                </div>
              ))}
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-300 mb-3 flex items-center justify-between">
                Bakım Geçmişi ({allM.length} kayıt)
                <button onClick={() => setPlanItem(selectedItem)}
                  className="text-xs px-3 py-1.5 bg-orange-600/20 border border-orange-700/40 text-orange-400 rounded-lg hover:bg-orange-600/40 transition-all">
                  + Bakım Planla
                </button>
              </h3>
              {allM.length === 0 ? (
                <p className="text-sm text-slate-600 text-center py-4">Bakım kaydı yok</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {allM.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((m) => (
                    <div key={m.id} className="flex items-start gap-3 py-2 border-b border-slate-700/40 last:border-0">
                      <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                        m.status === 'completed' ? 'bg-green-400' : m.status === 'scheduled' ? 'bg-amber-400' : 'bg-slate-500'
                      }`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-slate-300">{
                            { filter_change: 'Filtre Değişimi', scheduled: 'Periyodik Bakım', unplanned: 'Arıza Bakımı', installation: 'Kurulum', removal: 'Söküm' }[m.type] || m.type
                          }</span>
                          <span className={`text-xs px-1.5 py-0.5 rounded border ${
                            m.status === 'completed' ? 'bg-green-900/30 text-green-400 border-green-700/30'
                            : m.status === 'scheduled' ? 'bg-amber-900/30 text-amber-400 border-amber-700/30'
                            : 'bg-slate-700 text-slate-400 border-slate-600'
                          }`}>{m.status === 'completed' ? 'Tamamlandı' : m.status === 'scheduled' ? 'Planlandı' : m.status}</span>
                          {m.cost_tl && <span className="text-xs text-slate-500 ml-auto">₺{parseFloat(m.cost_tl).toLocaleString('tr-TR')}</span>}
                        </div>
                        {m.notes && <p className="text-xs text-slate-500 mt-0.5">{m.notes}</p>}
                        <p className="text-xs text-slate-700 mt-0.5">
                          {m.scheduled_at && `Planlanan: ${format(parseISO(m.scheduled_at), 'd MMM yyyy', { locale: tr })}`}
                          {m.technician_name && ` · ${m.technician_name}`}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── Maintenance modal ── */}
      {planItem && (
        <MaintenanceModal item={planItem} onClose={() => setPlanItem(null)} onSaved={refetch} />
      )}
    </div>
  );
}
