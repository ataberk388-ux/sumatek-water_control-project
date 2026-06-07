export function LeakAlertBanner({ deviceId }) {
  return (
    <div className="bg-red-900 border border-red-500 text-red-100 px-4 py-3 rounded-lg flex items-center gap-3">
      <span className="text-2xl">⚠️</span>
      <div>
        <p className="font-bold">Su Kaçağı Tespit Edildi!</p>
        <p className="text-sm text-red-200">
          {deviceId} — Ana şebeke vanası otomatik kapatıldı. Panel üzerinden durumu onaylayın.
        </p>
      </div>
    </div>
  );
}
