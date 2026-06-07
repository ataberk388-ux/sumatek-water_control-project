import { lazy, Suspense, Component } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useDeviceStore } from './store/deviceStore';
import { useWebSocket } from './hooks/useWebSocket';
import { useDemoSimulator } from './hooks/useDemoSimulator';
import { differenceInDays, addDays, parseISO } from 'date-fns';

const Dashboard   = lazy(() => import('./pages/Dashboard').then((m)    => ({ default: m.Dashboard })));
const FillControl = lazy(() => import('./pages/FillControl').then((m)  => ({ default: m.FillControl })));
const Payments    = lazy(() => import('./pages/Payments').then((m)     => ({ default: m.Payments })));
const Alerts      = lazy(() => import('./pages/Alerts').then((m)       => ({ default: m.Alerts })));
const AdManager   = lazy(() => import('./pages/AdManager').then((m)    => ({ default: m.AdManager })));
const Analytics   = lazy(() => import('./pages/Analytics').then((m)    => ({ default: m.Analytics })));
const Reports     = lazy(() => import('./pages/Reports').then((m)      => ({ default: m.Reports })));
const Maintenance = lazy(() => import('./pages/Maintenance').then((m)  => ({ default: m.Maintenance })));
const Customers   = lazy(() => import('./pages/Customers').then((m)    => ({ default: m.Customers })));
const BulkOps     = lazy(() => import('./pages/BulkOps').then((m)      => ({ default: m.BulkOps })));
const MapView        = lazy(() => import('./pages/MapView').then((m)         => ({ default: m.MapView })));
const VitaminPanel   = lazy(() => import('./pages/VitaminPanel').then((m)   => ({ default: m.VitaminPanel })));
const InventoryPage  = lazy(() => import('./pages/InventoryPage').then((m)  => ({ default: m.InventoryPage })));
const DeviceRegistry = lazy(() => import('./pages/DeviceRegistry').then((m) => ({ default: m.DeviceRegistry })));

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

const NAV = [
  {
    to: '/',
    label: 'Dashboard',
    icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    color: 'text-blue-400',
  },
  {
    to: '/fill',
    label: 'Dolum',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    color: 'text-cyan-400',
  },
  {
    to: '/payments',
    label: 'Ödeme',
    icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
    color: 'text-emerald-400',
  },
  {
    to: '/alerts',
    label: 'Uyarılar',
    icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
    color: 'text-amber-400',
    badge: true,
  },
  {
    to: '/analytics',
    label: 'Analitik',
    icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
    color: 'text-violet-400',
  },
  {
    to: '/ads',
    label: 'Reklamlar',
    icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    color: 'text-pink-400',
  },
  {
    to: '/reports',
    label: 'Raporlar',
    icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    color: 'text-emerald-400',
  },
  {
    to: '/maintenance',
    label: 'Bakım',
    icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    color: 'text-orange-400',
    badge: 'maintenance',
  },
  {
    to: '/customers',
    label: 'Müşteriler',
    icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
    color: 'text-teal-400',
  },
  {
    to: '/bulk',
    label: 'Toplu İşlem',
    icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
    color: 'text-indigo-400',
  },
  {
    to: '/map',
    label: 'Harita',
    icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7',
    color: 'text-sky-400',
  },
  {
    to: '/vitamin',
    label: 'Vitamin',
    icon: 'M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z',
    color: 'text-violet-400',
  },
  {
    to: '/inventory',
    label: 'Envanter',
    icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    color: 'text-sky-400',
  },
  {
    to: '/device-registry',
    label: 'Cihaz Kaydı',
    icon: 'M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18',
    color: 'text-orange-400',
    badge: 'registry',
  },
];

function Badge({ count }) {
  if (!count) return null;
  return (
    <span className="ml-auto min-w-[20px] h-5 flex items-center justify-center bg-red-500 text-white text-xs font-bold rounded-full px-1.5 shadow-sm shadow-red-900/50 animate-bounce">
      {count > 99 ? '99+' : count}
    </span>
  );
}

const MAINTENANCE_DUE = [
  { lastChanged: '2025-12-10', intervalDays: 180 },
];
function maintenanceUrgentCount() {
  const today = new Date();
  return MAINTENANCE_DUE.filter(({ lastChanged, intervalDays }) => {
    const due = addDays(parseISO(lastChanged), intervalDays);
    return differenceInDays(due, today) <= 14;
  }).length;
}

function registryUrgentCount(alertCount) {
  return alertCount; // placeholder — driven by maintenance overdue count from API
}

function Sidebar() {
  const alertCount = useDeviceStore((s) => s.alerts.filter((a) => !a.acknowledged_at).length);
  const maintCount = maintenanceUrgentCount();

  return (
    <aside className="w-56 shrink-0 flex flex-col bg-slate-900 border-r border-slate-800">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-900/50">
            <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
            </svg>
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-none">Somatek</p>
            <p className="text-slate-500 text-xs leading-none mt-0.5">Admin Panel</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-200 hover:bg-slate-800/60'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <svg
                  className={`w-4 h-4 shrink-0 transition-colors ${isActive ? n.color : 'text-slate-600'}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d={n.icon} />
                </svg>
                <span className="flex-1">{n.label}</span>
                {n.badge === true && <Badge count={alertCount} />}
                {n.badge === 'maintenance' && <Badge count={maintCount} />}
                {n.badge === 'registry' && null /* loaded lazily from API */}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs text-slate-600">Sistem Çevrimiçi</span>
        </div>
        <p className="text-xs text-slate-700 mt-1">v1.0.0 · Demo</p>
      </div>
    </aside>
  );
}

function GlobalHooks() {
  const { handleWsMessage } = useDeviceStore();
  useWebSocket(handleWsMessage);
  useDemoSimulator();
  return null;
}

function Spinner() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prevProps) {
    // Route değiştiğinde hatayı temizle
    if (this.state.error && prevProps.locationKey !== this.props.locationKey) {
      this.setState({ error: null });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center h-64 gap-4 p-8">
          <div className="w-12 h-12 rounded-2xl bg-red-900/40 flex items-center justify-center">
            <svg className="w-6 h-6 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </div>
          <div className="text-center">
            <p className="text-white font-semibold">Sayfa yüklenemedi</p>
            <p className="text-slate-500 text-sm mt-1">{this.state.error?.message}</p>
          </div>
          <button
            onClick={() => this.setState({ error: null })}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-xl transition-colors"
          >
            Yeniden Dene
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteErrorBoundary({ children }) {
  const { key } = useLocation();
  return <ErrorBoundary locationKey={key}>{children}</ErrorBoundary>;
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <GlobalHooks />
        <div className="min-h-screen bg-slate-950 flex">
          <Sidebar />
          <main className="flex-1 overflow-auto bg-slate-900/50">
            <RouteErrorBoundary>
              <Suspense fallback={<Spinner />}>
                <Routes>
                  <Route path="/"           element={<Dashboard />} />
                  <Route path="/fill"       element={<FillControl />} />
                  <Route path="/payments"   element={<Payments />} />
                  <Route path="/alerts"     element={<Alerts />} />
                  <Route path="/analytics"  element={<Analytics />} />
                  <Route path="/ads"        element={<AdManager />} />
                  <Route path="/reports"    element={<Reports />} />
                  <Route path="/maintenance" element={<Maintenance />} />
                  <Route path="/customers"  element={<Customers />} />
                  <Route path="/bulk"       element={<BulkOps />} />
                  <Route path="/map"             element={<MapView />} />
                  <Route path="/vitamin"        element={<VitaminPanel />} />
                  <Route path="/inventory"      element={<InventoryPage />} />
                  <Route path="/device-registry" element={<DeviceRegistry />} />
                  <Route path="*"               element={<Navigate to="/" />} />
                </Routes>
              </Suspense>
            </RouteErrorBoundary>
          </main>
        </div>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
