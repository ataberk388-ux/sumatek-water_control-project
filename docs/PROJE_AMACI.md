# Somatek — Proje Amacı ve Kapsam Belgesi

## 1. Genel Bakış

Somatek, şehir içi dağıtılmış su dolum istasyonlarını merkezi bir bulut altyapısıyla yönetmeye yarayan **endüstriyel IoT yönetim platformudur**. Sistem; sahada çalışan ESP32 tabanlı donanım birimleri, MQTT protokolü üzerinden gerçek zamanlı veri akışı ve React tabanlı web panelinden oluşur.

---

## 2. Çözülen Problem

### Mevcut Durum (Problem)
- Damacana (19L) ve bidon (5L) dolum istasyonları bağımsız çalışır, merkezi görünürlük yoktur.
- Filtre değişim tarihleri kağıt defterinde tutulur; gecikmeler fark edilmez.
- Kredi bakiyesi ve dolum geçmişi müşteri bazında takip edilemez.
- Arıza ya da sızıntı tespiti ancak fiziksel saha ziyaretiyle mümkündür.
- Birden fazla istasyona aynı anda komut gönderilemez.

### Hedef Durum (Çözüm)
- Tüm istasyonlar tek ekrandan anlık izlenir.
- Filtre takvimi otomatik hesaplanır, gecikme öncesinde uyarı üretilir.
- Müşteri kredi ve sadakat sistemi yazılım tarafından yönetilir.
- Sızıntı, motor anomalisi ve düşük tank seviyesi anında bildirim olarak iletilir.
- Toplu işlem paneli sayesinde tüm cihazlara bakım/aktif/pasif komutu tek tuşla uygulanır.

---

## 3. Temel Kullanıcı Senaryoları

| Senaryo | Aktör | Açıklama |
|---------|-------|----------|
| Günlük izleme | Operatör | Dashboard'da 8 cihazın seviyesi, motor durumu ve dolum aktivitesi gerçek zamanlı izlenir |
| Filtre yönetimi | Teknisyen | Bakım sayfasında gecikmiş/yaklaşan filtreler listelenir, "Değiştirildi" ile güncellenir |
| Dolum başlatma | Operatör | Dolum Kontrolü sayfasında kredi sorgulama ve 19L/5L dolum başlatma |
| Toplu bakım | Yönetici | Toplu İşlem panelinden seçili cihazlar aynı anda bakım moduna alınır |
| Raporlama | Yönetici | Aylık hacim, gelir, anomali ve dönem karşılaştırması CSV olarak indirilir |
| Müşteri takibi | Operatör | Müşteri panelinde kredi bakiyesi, dolum geçmişi ve sadakat puanı görüntülenir |
| Harita görünümü | Yönetici | İstanbul haritasında tüm istasyonların anlık renk-kodlu durum özeti |

---

## 4. Teknik Mimari

```
┌─────────────┐   MQTT/TLS    ┌──────────────┐   WebSocket   ┌───────────────┐
│  ESP32 Cihaz │ ──────────► │   Mosquitto  │ ◄──────────── │  React Panel  │
│  (firmware)  │              │  MQTT Broker │               │  (Nginx/80)   │
└─────────────┘              └──────┬───────┘               └───────┬───────┘
                                    │ MQTT subscribe                 │ HTTP /api/v1
                             ┌──────▼───────┐                       │
                             │  Node.js     │ ◄─────────────────────┘
                             │  Backend     │
                             │  (port 3000) │
                             └──────┬───────┘
                                    │ SQL
                             ┌──────▼───────┐
                             │  PostgreSQL  │
                             │  (port 5432) │
                             └─────────────┘
```

### Teknoloji Yığını

| Katman | Teknoloji | Versiyon |
|--------|-----------|----------|
| Donanım | ESP32 + MQTT firmware | — |
| Broker | Eclipse Mosquitto | 2.0 |
| Backend | Node.js + Express | 20 / — |
| Veritabanı | PostgreSQL | 16 |
| Frontend | React + Vite + TailwindCSS | 18 / 5 / 3 |
| State | Zustand + React Query v5 | — |
| Proxy | Nginx | Alpine |
| Konteyner | Docker Compose | — |

---

## 5. Özellik Listesi

### Operasyonel
- **Dashboard** — 8 cihazın gerçek zamanlı seviye, motor, akış ve uyarı kartları
- **Dolum Kontrolü** — 19L/5L dolum başlatma, kredi sorgulama, ilerleme çubuğu
- **Ödemeler** — Kredi yükleme ve işlem geçmişi
- **Toplu İşlem** — Seçili cihazlara toplu durum / dolum izni / bakım uygulama
- **Harita Görünümü** — İstanbul SVG haritasında anlık cihaz durumları
- **Müşteri Paneli** — Kredi bakiyesi, dolum geçmişi, sadakat (Bronz/Gümüş/Altın) sistemi

### Bakım & Analiz
- **Bakım Takvimi** — 5 filtre tipi için periyot takibi ve gecikme uyarıları
- **Tahmine Dayalı Bakım** — TDS trend analizi + önümüzdeki 30 gün öngörüleri
- **Raporlar** — Aylık hacim/gelir/anomali, dönem karşılaştırması, CSV export
- **Haftalık Anomali Skoru** — Her cihaz için dönem içi anomali trendi
- **Analitik** — Zaman bazlı grafikler
- **Uyarılar** — Motor anomalisi, sızıntı, düşük seviye, bakım bildirimleri
- **Reklam Yöneticisi** — Cihaz ekranlarına içerik push

---

## 6. Veri Modeli (Özet)

```sql
devices          -- Cihaz kayıtları + JSONB config
telemetry_level  -- Tank seviye geçmişi
telemetry_flow   -- Akış/litraj geçmişi
motor_sessions   -- Motor çalışma kayıtları
water_entries    -- Dolum kayıtları
device_credits   -- Kredi bakiyeleri
payments         -- Ödeme geçmişi
alerts           -- Uyarı log
users            -- Admin kullanıcılar
```

---

## 7. Geliştirme Fazları

| Faz | Durum | İçerik |
|-----|-------|--------|
| 1 — Temel Altyapı | ✅ Tamamlandı | Docker Compose, MQTT, PostgreSQL, seed |
| 2 — Gerçek Zamanlı | ✅ Tamamlandı | WebSocket, demo simulator, Dashboard |
| 3 — Operasyonel | ✅ Tamamlandı | Dolum, ödeme, kredi, cihaz config |
| 4 — Bakım | ✅ Tamamlandı | Filtre takvimi, tahmine dayalı bakım |
| 5 — Raporlama | ✅ Tamamlandı | Aylık rapor, anomali skoru, dönem karşılaştırması |
| 6 — Genişletilmiş | ✅ Tamamlandı | Müşteri paneli, toplu işlem, harita |
| 7 — Üretim | 🔄 Devam ediyor | Docker tam entegrasyon, hata yönetimi |
