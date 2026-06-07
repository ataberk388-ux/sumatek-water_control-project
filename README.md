# Somatek Akıllı Su Arıtma & Dağıtım Sistemi

ESP32 tabanlı IoT su arıtma cihazı — gerçek zamanlı izleme, uzaktan kontrol, QR ödeme ve hacme dayalı dolum.

---

## Projenin Amacı

Somatek, geleneksel damacana & bidon dolum noktalarını **akıllı ve otomatik** hale getirmek için geliştirilmiştir.

### Problem

- Dolum noktaları nakit/POS işlemlerine bağlı, uzaktan takip yok
- Kaçak veya arıza geç fark edilir, hasar büyür
- Motor ne zaman ne kadar çalıştı bilinemez; bakım planlaması tahmine dayanır
- Vitamin/mineral katkısı manuel ve hatalı yapılır

### Çözüm

| Sorun | Somatek Yaklaşımı |
|-------|-------------------|
| Nakit ödeme | QR kod ile uzaktan ödeme, litre kredi yükleme |
| Kaçak tespiti | Kapasitif sensör → 2 saniyede otomatik vana kapama |
| Motor takibi | Her çalışma döngüsü kaydedilir; anomali otomatik uyarı |
| Dolum hassasiyeti | Zamanlayıcı değil, akış ölçer ISR ile tam hacim kontrolü |
| Vitamin dozajı | Dolum başına hesaplanmış otomatik dozajlama |
| Görünürlük | Gerçek zamanlı web paneli, WebSocket canlı veri |

---

## Riskler & Risk Yönetimi

### 1. Donanım & Güvenilirlik Riskleri

| Risk | Olasılık | Etki | Yönetim |
|------|----------|------|---------|
| HC-SR04 sensör arızası (yanlış mesafe okuma) | Orta | Yüksek | 3 ölçüm ortalaması; aralık dışı değerler filtre ile elenir |
| Motor kontrol rölesinin yanması | Düşük | Kritik | `no_fill` anomali tespiti; backend alarm üretir; güvenli kapanma |
| Solenoid vanasının kapanamaması | Düşük | Kritik | **NC (normalde kapalı) vana seçimi** — güç kesilince vana kapanır |
| ESP32 güç kesintisi sırasında aktif dolum | Orta | Yüksek | `fill_sessions` `pending` kalırsa kredi iade edilir (cron cleanup) |
| Akış ölçer nabız kaçırma | Düşük | Orta | Firmware debounce + toplam hacim kontrolü; 120s güvenlik timeout |
| WiFi kopması sırasında aktif dolum | Orta | Orta | Firmware bağlantı kaybında aktif dolumu güvenli kapatır |

### 2. Yazılım & Backend Riskleri

| Risk | Olasılık | Etki | Yönetim |
|------|----------|------|---------|
| MQTT broker çökmesi | Orta | Yüksek | `mqtt.js` `reconnectPeriod: 5000` otomatik yeniden bağlanma |
| Dairesel modül bağımlılığı (circular dep.) | ~~Yüksek~~ Çözüldü | Kritik | `client.js`'de `subscriber` lazy require ile giderildi |
| PostgreSQL bağlantı havuzu dolması | Düşük | Yüksek | `pg pool max: 10`; yoğun sorguları toplu işle |
| `fill_session` sonsuz `pending` | Orta | Orta | Cron job: 30dk pending olan oturumlar `failed` yapılır, kredi iade |
| Çift ödeme onayı | Düşük | Yüksek | `markPaymentPaid` koşullu UPDATE — `status='pending'` yoksa işlem yapılmaz |
| TanStack Query `onSuccess` kullanımı (v5 kırık) | ~~Yüksek~~ Çözüldü | Yüksek | `useEffect` ile değiştirildi; tüm sayfalarda otomatik device seçimi çalışır |

### 3. Güvenlik Riskleri

| Risk | Olasılık | Etki | Yönetim |
|------|----------|------|---------|
| MQTT başlık sahteciliği (spoofing) | Orta | Yüksek | Mosquitto kullanıcı/şifre + TLS; `device_id` DB'de doğrulanır |
| PayTR webhook sahte istek | Orta | Kritik | ⚠️ **TODO:** HMAC imza doğrulaması eklenmeli |
| JWT sırlarının ifşası | Düşük | Kritik | `.env` dosyası `.gitignore`'da; üretimde secret manager kullanın |
| Panel kimlik doğrulama yokluğu | Orta | Yüksek | Demo'da devre dışı; üretime geçmeden JWT middleware aktif edilmeli |
| SQL Injection | Düşük | Kritik | Tüm sorgular `pg` parametreli (`$1, $2`); ham string birleştirme yok |
| Dosya yükleme güvenliği (reklam) | Orta | Orta | MIME tipi filtresi + boyut limiti; `uploads/` public erişime kapalı tutulmalı |

### 4. Operasyonel Riskler

| Risk | Olasılık | Etki | Yönetim |
|------|----------|------|---------|
| Vitamin tank boşalması | Yüksek | Orta | Düşük seviye uyarı alarmı; ileride kapasitif sensör eklenecek |
| Su kalitesi standart dışı | Orta | Yüksek | pH + TDS sensörü planlandı (Faz 5) |
| Cihaz sessiz offline | Orta | Orta | Heartbeat 60s; 3 kaçırmada `offline` alarmı |
| Depo taşması | Düşük | Yüksek | Üst seviye eşiği; backend `level > 98%` → motor durdurma komutu |
| Kalibre edilmemiş akış ölçer | Yüksek | Orta | İlk kurulumda `flow_calibration_ml_per_pulse` değeri set edilmeli |

### 5. Üretim Öncesi Zorunlu TODO Listesi

- [ ] PayTR webhook HMAC imza doğrulaması
- [ ] Mosquitto TLS (port 8883) + ACL dosyası
- [ ] JWT middleware panel için aktif edilmesi
- [ ] `pending` fill session temizleme cron'u
- [ ] Rate limiting (express-rate-limit)
- [ ] PostgreSQL bağlantı havuzu timeout konfigürasyonu
- [ ] `uploads/` dizini public erişimden izole edilmesi
- [ ] Akış ölçer kalibrasyonu (her cihaz için)

---

## Bu Uygulama Nasıl Çalışır?

### Genel Veri Akışı

```
ESP32 Cihaz  ──MQTT──►  Mosquitto Broker  ──►  Node.js Backend
   (sensörler,              (mesaj               (veri kayıt,
   aktüatörler)              yönlendirme)          iş mantığı)
                                                      │
                                          ┌───────────┴───────────┐
                                          │                       │
                                    PostgreSQL              WebSocket
                                    (kalıcı depo)      (anlık yayın)
                                                               │
                                                        React Panel
                                                      (admin arayüzü)
```

---

### Senaryo 1 — Müşteri Su Alır (QR Ödeme → Dolum)

```
1. Operatör panelde "Ödeme" sayfasına gider
2. Cihaz seçer, TL tutarı girer → QR kod oluşturulur
3. Müşteri QR'ı telefona okutur → Iyzico/PayTR ödeme ekranı açılır
4. Ödeme tamamlanınca PayTR → backend webhook'a bildirim gönderir
5. Backend krediyi (litre olarak) device_credits tablosuna ekler
6. Panel WebSocket üzerinden anlık "Ödeme başarılı" alır, bakiye güncellenir
7. Operatör "Dolum" sayfasından kap tipini seçip "Başlat" tıklar
8. Backend: kredi kontrolü → MQTT cmd/fill yayınlar → dolum başlar
9. ESP32 akış ölçer ISR ile litreyi sayar → her 500ms ilerleme publish eder
10. Panel dolum progress bar'ı gerçek zamanlı güncellenir
11. Hedef litreye ulaşınca ESP32 vanayı kapatır → fill_session complete publish
12. Backend tamamlama kaydeder, vitamin pompasını otomatik tetikler
```

---

### Senaryo 2 — Su Kaçağı (Otomatik Koruma)

```
1. ESP32 altındaki kapasitif kaçak sensörü ıslaklık algılar
2. Firmware anında ana şebeke solenoidini KAPATIR (< 1 saniye)
3. MQTT: somatek/{id}/telemetry/leak → { detected: true }
4. Backend subscriber: leak_events tablosuna yazar
5. Backend: somatek/{id}/cmd/valve_main → { action: "close" } yayınlar (çift güvence)
6. alerts tablosuna "critical" seviyede kayıt eklenir
7. Panel WebSocket üzerinden kırmızı uyarı banner'ı görünür (animate-pulse)
8. Sidebar'daki "Uyarılar" menüsüne kırmızı badge düşer
9. Operatör "Uyarılar" sayfasından onaylar → resolved_at güncellenir
10. Manuel olarak vanayı tekrar açmak için: Cihaz kartındaki "Vana Kontrolü"
```

---

### Senaryo 3 — Motor Anomalisi

```
1. ESP32 arıtma motorunu çalıştırır → MQTT motor: "running" publish
2. Backend motor_sessions tablosunda oturum açar
3. Motor durunca (motor: "idle") backend oturumu kapatır, runtime_s hesaplar
4. anomalyDetector.js çalışır:
   - runtime < 30s   → "too_short"  (devre mi attı?)
   - runtime > 900s  → "too_long"   (su baskısı düşük mü?)
   - seviye değişmedi → "no_fill"   (vana mı takıldı?)
   - çok yavaş doldu → "slow_fill"  (filtre tıkalı mı?)
5. Anomali varsa alerts tablosuna "warning" eklenir
6. Panel anlık uyarı gösterir, motor kartında anomali etiketi görünür
```

---

### Senaryo 4 — Reklam Yönetimi

```
1. Operatör "Reklamlar" sayfasından görsel/video yükler
2. Backend uploads/ klasörüne kaydeder, ads tablosuna ekler
3. adScheduler.js dakikada bir kontrol eder, zamanı gelen reklamı push eder
4. MQTT: somatek/{id}/cmd/ad_push → { url, duration_s }
5. ESP32 URL'den görseli SPIFFS'e indirir, TFT ekranda gösterir
6. Operatör "Anlık Gönder" ile seçili cihaza hemen push edebilir
```

---

### Canlı Dashboard Nasıl Çalışır?

```
Tarayıcı açık iken WebSocket bağlantısı sürekli aktiftir.
Her 5 saniyede ESP32'den gelen telemetri:
  - Depo seviyesi → Tank animasyonu yumuşak geçişle güncellenir
  - Motor durumu  → Sayaç çalışıyorsa saniye sayar, durmuşsa sıfırlanır
  - Akış değeri   → Anlık litre göstergesi güncellenir
  - Seviye geçmişi → Sparkline grafik sola kayar, yeni nokta eklenir
  - Kaçak algısı  → Kart kırmızıya döner, banner belirir
Hiçbir sayfa yenileme gerekmez.
```

---

## Docker ile Kurulum

> Tek komutla tüm sistem ayağa kalkar. Manuel kurulum gerekmez.

### Gereksinimler

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/Mac/Linux)
- Git

### Adımlar

```bash
# 1. Projeyi indir
git clone <repo-url>
cd somatek-proje

# 2. Tüm servisleri build et ve başlat
docker compose up -d --build
```

**Bu kadar.** Docker şunları otomatik yapar:

| Adım | Ne Olur |
|------|---------|
| `postgres` başlar | Şema migration'ı otomatik çalışır (`001_initial.sql`) |
| `mosquitto` başlar | MQTT şifre dosyası env'den otomatik oluşturulur |
| `backend` başlar | DB hazır olunca bağlanır, admin kullanıcısı + demo cihaz otomatik seed'lenir |
| `panel` başlar | React uygulaması build edilir, Nginx üzerinden sunulur |

### Varsayılan Erişim Bilgileri

| Servis | Adres | Kullanıcı | Şifre |
|--------|-------|-----------|-------|
| **İzleme Paneli** | http://localhost | — | — (login yok) |
| **Backend API** | http://localhost/api/v1 | — | — |
| **MQTT Broker** | localhost:1883 | `backend` | `.env` → `MQTT_BACKEND_PASS` |
| **MQTT (ESP32)** | localhost:1883 | `device_001` | `.env` → `MQTT_DEVICE_PASS` |
| **PostgreSQL** | localhost:5432 | `somatek` | `.env` → `POSTGRES_PASSWORD` |

> Şifreleri değiştirmek için `.env` dosyasını düzenleyin ve `docker compose up -d --build` ile yeniden başlatın.

### Servis Durumu Kontrolü

```bash
# Tüm container'ların çalıştığını görmek için
docker compose ps

# Backend logları
docker compose logs -f backend

# MQTT broker logları
docker compose logs -f mosquitto

# Tek servisi yeniden başlatma
docker compose restart backend
```

### Durdurma / Temizleme

```bash
# Servisleri durdur (veriler korunur)
docker compose down

# Servisleri durdur VE tüm verileri sil (sıfırdan başlamak için)
docker compose down -v
```

---

## İçindekiler

- [Sistem Mimarisi](#sistem-mimarisi)
- [Özellikler](#özellikler)
- [Donanım Bileşenleri](#donanım-bileşenleri)
- [Kurulum](#kurulum)
- [Katman Açıklamaları](#katman-açıklamaları)
- [MQTT Protokolü](#mqtt-protokolü)
- [API Referansı](#api-referansı)
- [Geliştirme Aşamaları](#geliştirme-aşamaları)
- [Üretim Ortamı](#üretim-ortamı)

---

## Sistem Mimarisi

```
┌─────────────────────────────────────────────────────────────┐
│                      ESP32 Cihaz                           │
│  Sensörler: YF-S201 (akış), HC-SR04 (seviye),             │
│             DS3231 (RTC), Kapasitif (kaçak)               │
│  Aktüatörler: Solenoid vanalar, Motor rölesi,              │
│               Peristaltik pompa, TFT ekran                │
└─────────────────┬───────────────────────────────────────────┘
                  │ MQTT / TLS (port 8883)
                  ▼
┌─────────────────────────────────┐
│     Mosquitto MQTT Broker       │
│   Port 1883 (dahili)            │
│   Port 8883 (TLS, cihazlar)     │
└─────────────┬───────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Node.js Backend (Express)                 │
│  • MQTT subscriber → PostgreSQL veri kayıt                 │
│  • Motor anomali tespiti                                   │
│  • Kaçak algılandığında otomatik vana kapatma             │
│  • Hacme göre dolum oturum yönetimi                        │
│  • QR ödeme (Iyzico/PayTR entegrasyonu)                   │
│  • WebSocket → anlık panel güncellemeleri                 │
│  • REST API — tüm işlemler için                           │
└────────────┬──────────────────────┬─────────────────────────┘
             │                      │
             ▼                      ▼
    ┌─────────────────┐   ┌──────────────────────┐
    │   PostgreSQL 16  │   │   React Web Panel    │
    │   Veritabanı     │   │   (Vite + Tailwind)  │
    └─────────────────┘   └──────────────────────┘
```

---

## Özellikler

| Özellik | Açıklama |
|---------|----------|
| **Su Giriş Saati** | DS3231 RTC ile her şebeke girişinin tam saati kaydedilir |
| **Motor Anomali Tespiti** | Çalışma süresi çok kısa/uzun veya depo dolmadıysa uyarı oluşturulur; Dashboard'da renkli etiketle gösterilir |
| **Depo Doluluk Oranı** | HC-SR04 ultrasonik sensör ile gerçek zamanlı % göstergesi + dalga animasyonlu SVG |
| **Vitamin Dozaj Pompası** | Dolum başına otomatik veya manuel dozajlama |
| **Su Kaçağı Koruması** | Kaçak algılandığında ana şebeke vanası 2 saniyede kapanır |
| **QR Kod Ödeme** | Panel üzerinden QR oluştur, müşteri okutup ödeme yapar, kredi otomatik yüklenir |
| **Hacme Göre Dolum** | Damacana (19L) ve bidon (5L) akış ölçer ISR ile tam hacimde doldurulur |
| **Uzaktan Reklam** | TFT ekrana görseller ve videolar uzaktan yüklenip zamanlama ile gösterilir |
| **OTA Güncelleme** | Firmware uzaktan güncellenebilir |
| **Su Kalitesi İzleme** | TDS (ppm) ve pH sensörü verisi Dashboard'da anlık, Analitik sayfasında grafik olarak gösterilir |
| **Bakım Takvimi** | Filtre değişim tarihlerini takip et; gecikmiş ve yaklaşan bakımlar renk kodlu uyarılarla vurgulanır |
| **Gelişmiş Raporlama** | Aylık dolum, gelir ve anomali özeti; günlük detay tablosu ve CSV dışa aktarma |

---

## Donanım Bileşenleri

### Sensörler

| Bileşen | Model | Bağlantı |
|---------|-------|----------|
| Akış Ölçer | YF-S201 | GPIO34 (ISR) |
| Seviye Sensörü | HC-SR04 | Trigger→GPIO26, Echo→GPIO25 |
| Kaçak Sensörü | Kapasitif (2x) | GPIO36, GPIO39 |
| RTC | DS3231 | SDA→GPIO21, SCL→GPIO22 |

### Aktüatörler

| Bileşen | Model | Bağlantı |
|---------|-------|----------|
| Ana Şebeke Vanası | 220V NC Solenoid (3/4") | GPIO33 (röle) |
| Damacana Vanası | 12V DC Solenoid | GPIO27 (röle) |
| Bidon Vanası | 12V DC Solenoid | GPIO14 (röle) |
| Motor Rölesi | 5V Röle 10A | GPIO32 |
| Vitamin Pompası | 12V Peristaltik | GPIO12 (röle) |
| TFT Ekran (opsiyonel) | ILI9341 2.8" SPI | CS→5, SCK→18, MOSI→23, DC→4, RST→2 |

### Güç

- ESP32 + röle mantığı: 5V 3A adaptör
- Solenoid vanalar + pompa: 12V 5A adaptör
- Ana şebeke vanası: 220V (trafo veya SSR ile kontrol)

> **Not:** HC-SR04 echo pini 5V çıkar. GPIO25'e bağlamadan önce 1kΩ/2kΩ voltaj bölücü kullanın.

---

## Geliştirici Kurulumu (Docker olmadan)

### Gereksinimler

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (sadece broker + DB için)
- [Node.js 20+](https://nodejs.org/)
- [PlatformIO](https://platformio.org/) (firmware için)

---

### 1. Broker & Veritabanı (Docker)

```bash
cd broker

# MQTT şifre dosyası oluştur
docker run --rm -it eclipse-mosquitto:2.0 mosquitto_passwd -c /dev/stdout backend > passwd
# Cihaz şifresi ekle:
docker run --rm -it eclipse-mosquitto:2.0 mosquitto_passwd -b passwd device_001 device_sifre

# Servisleri başlat
docker compose up -d
```

Broker `localhost:1883` adresinde, PostgreSQL `localhost:5432/somatek` adresinde çalışır.

---

### 2. Backend

```bash
cd backend

# Bağımlılıkları yükle
npm install

# Ortam değişkenlerini ayarla
cp .env.example .env
# .env dosyasını düzenle (MQTT, DB bağlantısı, JWT secret, ödeme bilgileri)

# İlk admin kullanıcısı oluştur
# Uygulama çalışırken:
# POST http://localhost:3000/api/v1/auth/setup
# { "email": "admin@firma.com", "password": "sifre123" }

# Geliştirme modunda çalıştır
npm run dev
```

Backend `http://localhost:3000` adresinde çalışır.

---

### 3. Web Panel

```bash
cd panel

npm install
npm run dev
```

Panel `http://localhost:5173` adresinde açılır. API istekleri Vite proxy ile backend'e yönlendirilir.

---

### 4. ESP32 Firmware

```bash
cd firmware

# config.h dosyasını düzenle:
# - WiFi SSID ve şifresi
# - MQTT broker IP adresi
# - MQTT kullanıcı adı ve şifre
# - DEVICE_ID (her cihaz için benzersiz)

# PlatformIO ile derle ve yükle
pio run --target upload

# Seri monitör
pio device monitor
```

---

## Katman Açıklamaları

### Firmware (`firmware/src/`)

```
main.cpp              — Ana döngü: sensör okuma, MQTT yayın, komut işleme
config.h              — GPIO pin atamaları, MQTT topic'leri, güvenlik limitleri

sensors/
  FlowMeter.h         — ISR tabanlı akış sayımı (1 nabız = N mL)
  UltrasonicLevel.h   — HC-SR04 mesafe → doluluk %
  LeakSensor.h        — Dijital kaçak sensörü okuma
  RTCModule.h         — DS3231 ile ISO 8601 zaman damgası

actuators/
  SolenoidValve.h     — Vana aç/kapat + 120s güvenlik zaman aşımı
  MotorRelay.h        — Motor aç/kapat + çalışma süresi takibi
  DosagePump.h        — Hacme göre pompa süresi hesabı

comms/
  MQTTClient.h        — WiFi bağlantı + MQTT pub/sub wrapper
  OTAUpdater.h        — ArduinoOTA uzaktan güncelleme

display/
  TFTDisplay.h        — ILI9341 TFT reklam görüntüleme
```

**Hacme dayalı dolum mantığı:**
```
1. cmd/fill gelir → nabız sayacı sıfırlanır → vana açılır
2. Her 100ms: nabız × mL_per_pulse = toplam_litre
3. toplam_litre >= hedef → vana kapanır, tamamlandı bildirilir
4. 120 saniye içinde tamamlanmazsa otomatik kapanır (güvenlik)
5. MQTT bağlantısı kesilirse aktif dolum iptal edilir
```

---

### Backend (`backend/src/`)

```
index.js              — Express + HTTP sunucusu başlatma
config/
  db.js               — PostgreSQL bağlantı havuzu
  logger.js           — Pino JSON loglama

mqtt/
  client.js           — MQTT bağlantı ve yeniden bağlanma yönetimi
  subscriber.js       — Tüm sensör mesajlarının işlendiği merkezi noktadır
  publisher.js        — Cihaza komut gönderme yardımcıları

services/
  anomalyDetector.js  — Motor çalışma süresi analizi
  qrService.js        — QR kod üretimi ve ödeme onayı
  adScheduler.js      — Zamanlanmış reklam push'u (cron)

routes/
  auth.js             — JWT login, ilk kurulum
  devices.js          — Cihaz listesi, seviye/akış geçmişi, vana kontrolü
  fills.js            — Dolum oturumu başlat/iptal, geçmiş
  payments.js         — QR oluştur, webhook, manuel onay
  alerts.js           — Uyarı listesi, onaylama, kaçak yönetimi
  ads.js              — Reklam yükle, düzenle, cihaza gönder

websocket/wsServer.js — JWT doğrulamalı WebSocket sunucusu
```

**Motor anomali tespiti (`anomalyDetector.js`):**
```
runtime_s < 30s       → 'too_short'  (devre kesti?)
runtime_s > 900s      → 'too_long'   (su baskısı düşük?)
seviye_değişimi < 2%  → 'no_fill'    (vana takılı mı?)
runtime > beklenen*1.5 → 'slow_fill' (filtre tıkalı?)
```

Eşikler `devices.config` JSONB'de saklanır, panel üzerinden değiştirilebilir.

---

### Web Panel (`panel/src/`)

```
App.jsx               — Router, QueryClient, yan menü düzeni

pages/
  Dashboard.jsx       — Canlı depo göstergesi, motor durumu, su kalitesi, kaçak uyarısı
  FillControl.jsx     — Kap seçimi, dolum başlatma, iptal
  Payments.jsx        — QR oluştur, taranmasını bekle, bakiye göster
  Alerts.jsx          — Onaylanmamış uyarılar, onayla butonu
  AdManager.jsx       — Medya yükle, zamanlama, cihaza anlık gönder
  Analytics.jsx       — Seviye/akış/motor/su kalitesi grafikleri, anomali özeti
  Reports.jsx         — Aylık rapor, günlük tablo, CSV dışa aktarma
  Maintenance.jsx     — Filtre bakım takvimi, gecikmiş/yaklaşan uyarılar

components/
  TankGauge.jsx       — SVG animasyonlu dalga efektli doluluk göstergesi
  MotorStatusCard.jsx — Motor durumu, çalışma süresi, anomali etiketi
  FillProgressBar.jsx — Dolum ilerleme animasyonu, parıltı efekti
  LeakAlertBanner.jsx — Kritik kaçak banner'ı

hooks/
  useWebSocket.js     — Otomatik yeniden bağlanan WebSocket hook'u
  useDemoSimulator.js — ESP32 olmadan gerçekçi canlı veri simülasyonu

store/
  deviceStore.js      — Zustand: cihaz listesi, canlı telemetri, su kalitesi, uyarılar
```

---

## MQTT Protokolü

Tüm mesajlar JSON formatındadır. QoS 1 kullanılır.

### Cihaz → Broker (Telemetri)

| Topic | Payload |
|-------|---------|
| `somatek/{id}/telemetry/flow` | `{"pulses":142,"liters":0.319,"ts":"2026-06-06T10:00:00Z"}` |
| `somatek/{id}/telemetry/level` | `{"percent":73.4,"cm":18.2,"ts":"..."}` |
| `somatek/{id}/telemetry/motor` | `{"state":"running","runtime_s":342,"ts":"..."}` |
| `somatek/{id}/telemetry/leak` | `{"sensor_id":"sensor_1","detected":true,"ts":"..."}` |
| `somatek/{id}/telemetry/water_entry` | `{"started_at":"...","liters":0.0}` |
| `somatek/{id}/telemetry/fill_session` | `{"session_id":"uuid","type":"19L","liters_dispensed":18.9,"complete":true,"ts":"..."}` |
| `somatek/{id}/telemetry/dosage` | `{"pump":"vitamin","ml_dispensed":5.0,"ts":"..."}` |
| `somatek/{id}/status/heartbeat` | `{"uptime_s":12345,"rssi":-67,"free_heap":142000,"ts":"..."}` |

### Broker → Cihaz (Komutlar)

| Topic | Payload |
|-------|---------|
| `somatek/{id}/cmd/fill` | `{"session_id":"uuid","type":"19L","volume_l":19.0}` |
| `somatek/{id}/cmd/fill_cancel` | `{"session_id":"uuid"}` |
| `somatek/{id}/cmd/valve_main` | `{"action":"open"}` veya `{"action":"close"}` |
| `somatek/{id}/cmd/dosage` | `{"pump":"vitamin","volume_ml":5.0}` |
| `somatek/{id}/cmd/config` | `{"key":"flow_calibration_ml_per_pulse","value":2.25}` |
| `somatek/{id}/cmd/ota_update` | `{"url":"https://...","version":"1.2.3","md5":"..."}` |
| `somatek/{id}/cmd/ad_push` | `{"url":"https://...","duration_s":10}` |

---

## API Referansı

Base URL: `http://localhost:3000/api/v1`

### Kimlik Doğrulama

```
POST /auth/login          { email, password } → { token }
POST /auth/setup          İlk admin oluşturma (yalnızca 1 kez)
```

### Cihazlar

```
GET  /devices                          Tüm cihazlar
GET  /devices/:id                      Cihaz detayı
PATCH /devices/:id/config              Kalibrasyon değeri güncelle
GET  /devices/:id/level?from=&to=      Seviye geçmişi
GET  /devices/:id/flow?from=&to=       Akış geçmişi
GET  /devices/:id/motor-sessions       Motor oturumları
GET  /devices/:id/water-entries        Su giriş kayıtları
GET  /devices/:id/credits              Kredi bakiyesi
POST /devices/:id/valve-main           { action: "open"|"close" }
```

### Dolum

```
POST   /devices/:id/fill               { type: "19L"|"5L" } → { session_id }
GET    /devices/:id/fill/:sessionId    Oturum durumu
DELETE /devices/:id/fill/:sessionId    İptal (kredi iade edilir)
GET    /devices/:id/fills              Dolum geçmişi
```

### Ödemeler

```
POST /payments/qr                      { device_id, amount_tl } → { qr_data_url, payment_id }
GET  /payments/:id                     Ödeme durumu polling
POST /payments/:id/confirm             Manuel onay (test/nakit)
POST /payments/webhook/paytr           PayTR webhook (otomatik)
```

### Uyarılar

```
GET   /alerts?acknowledged=false       Aktif uyarılar
PATCH /alerts/:id/acknowledge          Onayla
GET   /alerts/leaks                    Kaçak olayları
PATCH /alerts/leaks/:id/resolve        Kaçak çözüldü
```

### Reklamlar

```
GET    /ads                            Tüm reklamlar
POST   /ads                            Yükle (multipart/form-data: media, title, duration_s)
PATCH  /ads/:id                        Güncelle (active, schedule, duration)
DELETE /ads/:id                        Sil
POST   /ads/:id/push/:deviceId         Anlık cihaza gönder
```

### WebSocket

```
WS /ws?token=<jwt>
```

Sunucu şu formatta mesaj gönderir:
```json
{ "type": "telemetry"|"alert"|"fill_update"|"payment_success", "device_id": "...", "payload": {} }
```

---

## Veritabanı Tabloları

| Tablo | Açıklama |
|-------|----------|
| `devices` | Cihaz kaydı, config JSON |
| `telemetry_flow` | Akış verisi (aylık partition) |
| `telemetry_level` | Seviye verisi (aylık partition) |
| `motor_sessions` | Her motor ON→OFF döngüsü, anomali tipi |
| `water_entries` | Şebeke giriş olayları |
| `fill_sessions` | Dolum oturumları, durum |
| `leak_events` | Kaçak tespitleri, vana kapandı mı |
| `dosage_logs` | Vitamin pompası kayıtları |
| `payments` | QR ödemeler, token, durum |
| `device_credits` | Cihaz başına litre bakiyesi |
| `alerts` | Motor anomali, kaçak, düşük seviye vb. |
| `ads` | Reklam medya ve zamanlama |
| `users` | Operatör hesapları |

---

## Gelişmiş Özellikler (Uygulanan)

### Su Kalitesi İzleme

Dashboard'daki her cihaz kartında anlık TDS ve pH değerleri renk kodlu olarak gösterilir:

| Değer | Yeşil (İyi) | Sarı (Dikkat) | Kırmızı (Sorun) |
|-------|-------------|---------------|-----------------|
| TDS   | < 50 ppm    | 50–150 ppm    | > 150 ppm       |
| pH    | 6.5–7.5     | < 6.5 veya > 7.5 | —            |

Analitik sayfasında seçilen zaman aralığına göre TDS ve pH geçmiş grafikleri görüntülenir.

### Bakım Takvimi

`/maintenance` sayfasında her filtre/bileşen için:
- Son değişim tarihi ve bir sonraki hedef
- Kalan gün sayısı ve doluluk progress bar'ı
- Durum: **Gecikmiş** (kırmızı) · **Yaklaşıyor** (sarı, ≤14 gün) · **Tamam** (yeşil)
- "Değiştirildi" butonu ile tarih bugüne güncellenir

Sidebar'daki Bakım menüsüne gecikmiş/yaklaşan bakım sayısı badge olarak düşer.

Varsayılan periyotlar:

| Bileşen | Periyot |
|---------|---------|
| Ön Filtre | 6 ay |
| Aktif Karbon | 12 ay |
| RO Membran | 24 ay |
| Post Karbon | 12 ay |
| UV Lamba | 12 ay |

### Gelişmiş Raporlama

`/reports` sayfasında ay ve yıl seçerek:
- Toplam hacim, gelir, damacana/bidon adedi ve anomali sayısı
- Stacked bar chart (Damacana + Bidon günlük dağılım)
- Gelir bar chart
- Sayfalanmış günlük detay tablosu
- **CSV İndir** butonu → `somatek-rapor-YYYY-MM.csv`

### Motor Anomali Tespiti

Simülatör motor kapanırken anomali kategorisi belirler:

| Kod | Anlam | Tetikleyici |
|-----|-------|-------------|
| `too_short` | Erken duruş | Motor < 60s çalışıp durdu (güç, sensör) |
| `too_long` | Uzun çalışma | Motor normalden uzun çalıştı (baskı düşüklüğü, filtre tıkalı) |

Dashboard MotorStatusCard'da sarı uyarı etiketi, Analitik'te sarı çubuk olarak gösterilir.

---

## Geliştirme Aşamaları

```
Faz 0 (1. Hafta): Docker broker + PostgreSQL + backend iskeleti
Faz 1 (2. Hafta): ESP32 firmware — sensörler, aktüatörler, MQTT
Faz 2 (3. Hafta): Backend subscriber, anomali dedektörü, dolum mantığı
Faz 3 (4. Hafta): QR ödeme sistemi (Iyzico / PayTR)
Faz 4 (3-5. Hf.): React panel (paralel ilerleyebilir)
Faz 5 (6. Hafta): TFT reklam sistemi + su kalitesi sensörleri
Faz 6 (7. Hafta): Bakım takvimi, raporlama, motor anomali tespiti
Faz 7 (8. Hafta): TLS, üretim dağıtımı, sertleştirme
```

---

## Üretim Ortamı

### Sunucu Yapılandırması (VPS)

```
Ubuntu 22.04 — 2vCPU / 4GB RAM

Nginx (443 HTTPS)
  ├── /api    → Node.js :3000
  ├── /ws     → WebSocket upgrade
  └── /       → React statik (build/)

Mosquitto
  ├── 1883 — dahili (backend erişimi)
  └── 8883 — TLS (ESP32 cihazlar)

PostgreSQL 16 — sadece localhost
```

### Güvenlik Kontrol Listesi

- [ ] `mosquitto.conf`: `allow_anonymous false`, şifre dosyası aktif
- [ ] Her cihaz için ayrı MQTT kimlik bilgisi
- [ ] ACL dosyası: cihaz yalnızca kendi topic'ine yazabilir
- [ ] MQTT TLS (port 8883) aktif, ESP32 `WiFiClientSecure` kullanıyor
- [ ] `.env` dosyası `.gitignore`'da, şifreler versiyon kontrolünde yok
- [ ] JWT secret güçlü ve rastgele
- [ ] PostgreSQL 5432 portu dışarıya kapalı
- [ ] `backend/uploads` dizini için boyut limiti belirlendi

### Kalibrasyon

Sensörler her cihaz için ayrı kalibre edilmelidir:

```
# Akış ölçer kalibrasyonu
# 1 litre su geç, nabız sayısını say, ardından:
PATCH /devices/:id/config
{ "key": "flow_calibration_ml_per_pulse", "value": <1000/nabız_sayısı> }

# Depo yüksekliği
PATCH /devices/:id/config
{ "key": "tank_height_cm", "value": 95 }

# Vitamin pompa akış hızı (mL/s)
PATCH /devices/:id/config
{ "key": "dosage_pump_flow_ml_per_s", "value": 1.2 }
```

---

## Proje Dizin Yapısı

```
somatek-proje/
├── firmware/          ESP32 PlatformIO projesi
│   ├── platformio.ini
│   └── src/
├── broker/            Mosquitto Docker + config
├── backend/           Node.js + Express
│   └── src/
│       ├── config/
│       ├── mqtt/
│       ├── routes/
│       ├── services/
│       ├── websocket/
│       └── db/migrations/
├── panel/             React + Vite web paneli
│   └── src/
│       ├── pages/
│       ├── components/
│       ├── hooks/
│       ├── store/
│       └── api/
├── infra/             Üretim Docker Compose + Nginx
└── README.md
```
