<div align="center">

# 💧 Somatek

**Akıllı Su Arıtma & Dağıtım Sistemi**

IoT tabanlı, uçtan uca su arıtma izleme ve kontrol platformu — ESP32 cihazdan canlı dashboard'a.

![ESP32](https://img.shields.io/badge/Firmware-ESP32-E7352C?logo=espressif&logoColor=white)
![Node.js](https://img.shields.io/badge/Backend-Node.js%2020-339933?logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/Panel-React%20%2B%20Vite-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/DB-PostgreSQL%2016-4169E1?logo=postgresql&logoColor=white)
![MQTT](https://img.shields.io/badge/Protocol-MQTT-660066?logo=mqtt&logoColor=white)
![Docker](https://img.shields.io/badge/Deploy-Docker%20Compose-2496ED?logo=docker&logoColor=white)

</div>

---

## İçindekiler

- [Genel Bakış](#genel-bakış)
- [Sistem Mimarisi](#sistem-mimarisi)
- [Veri Akışı](#veri-akışı)
- [Hızlı Başlangıç](#hızlı-başlangıç)
- [Özellikler](#özellikler)
- [Donanım](#donanım)
- [MQTT Protokolü](#mqtt-protokolü)
- [API Referansı](#api-referansı)
- [Veritabanı Şeması](#veritabanı-şeması)
- [Proje Yapısı](#proje-yapısı)
- [Üretim & Güvenlik](#üretim--güvenlik)

---

## Genel Bakış

Somatek; su arıtma cihazlarını uzaktan izleyen, kontrol eden ve ticarileştiren bir IoT platformudur. ESP32 tabanlı cihazlar sensör verisini MQTT ile yayınlar; Node.js backend bu veriyi işler, anomali tespiti yapar, QR ödeme ile kredi yönetir ve React panele WebSocket üzerinden anlık yansıtır.

| Katman | Teknoloji | Görev |
|--------|-----------|-------|
| **Cihaz** | ESP32 + PlatformIO | Sensör okuma, vana/motor/pompa kontrolü |
| **İletişim** | Mosquitto MQTT | Cihaz ↔ backend mesajlaşması (QoS 1) |
| **Backend** | Node.js + Express | İş mantığı, anomali, ödeme, REST + WebSocket |
| **Veri** | PostgreSQL 16 | Kalıcı depolama (telemetri, ödeme, uyarı) |
| **Panel** | React + Vite + Tailwind | Canlı dashboard, yönetim arayüzü |

---

## Sistem Mimarisi

```mermaid
flowchart TB
    subgraph Saha["🏭 Saha Cihazı (ESP32)"]
        S["Sensörler<br/>Akış · Seviye · Kaçak · RTC"]
        A["Aktüatörler<br/>Vanalar · Motor · Pompa · TFT"]
    end

    subgraph Sunucu["☁️ Sunucu"]
        B["Mosquitto MQTT Broker<br/>1883 dahili · 8883 TLS"]
        C["Node.js Backend<br/>MQTT sub · Anomali · Ödeme · WS"]
        D[("PostgreSQL 16")]
    end

    P["React Web Panel<br/>Canlı Dashboard"]
    M["📱 Müşteri<br/>QR Ödeme"]

    S -- "MQTT/TLS" --> B
    B --> A
    B <--> C
    C <--> D
    C -- "WebSocket" --> P
    M -- "Iyzico/PayTR" --> C
```

---

## Veri Akışı

**Örnek: QR ödeme ile su dolumu**

```mermaid
sequenceDiagram
    participant M as Müşteri
    participant P as Panel
    participant B as Backend
    participant E as ESP32
    P->>B: QR oluştur (cihaz, tutar)
    M->>B: QR okut → ödeme (Iyzico/PayTR)
    B->>B: Krediyi (litre) yükle
    B-->>P: WebSocket "ödeme başarılı"
    P->>B: Dolum başlat (19L)
    B->>E: MQTT cmd/fill
    E->>E: Akış ölçer ISR ile litre say
    E-->>B: fill_session ilerleme (her 500ms)
    B-->>P: Progress bar canlı güncelle
    E->>B: complete → vana kapat
```

**Kritik otomasyonlar**

| Olay | Tepki | Süre |
|------|-------|------|
| 💧 Su kaçağı | Firmware ana vanayı kapatır + backend çift güvence komutu | < 1 sn |
| ⚙️ Motor anomalisi | `anomalyDetector` runtime/seviye analizi → uyarı | Oturum sonu |
| 📺 Reklam | `adScheduler` zamanı gelen medyayı TFT'ye push eder | Dakikada bir |

---

## Hızlı Başlangıç

> Tüm sistem tek komutla ayağa kalkar — manuel kurulum yok.

```bash
# 1. Repoyu klonla
git clone https://github.com/ataberk388-ux/sumatek-water_control-project
cd sumatek-water_control-project

# 2. Ortam değişkenlerini ayarla
cp .env.example .env       # .env dosyasını düzenleyip şifreleri girin

# 3. Tüm servisleri başlat
docker compose up -d --build
```

| Servis | Adres | Kimlik |
|--------|-------|--------|
| İzleme Paneli | http://localhost | — |
| Backend API | http://localhost/api/v1 | JWT |
| MQTT Broker | localhost:1883 | `.env` |
| PostgreSQL | localhost:5432 | `.env` |

> ⚠️ **Güvenlik:** Şifreler yalnızca `.env` dosyasında tutulur (gitignore'da). Hiçbir gerçek şifre koda gömülü değildir.

**Yararlı komutlar**

```bash
docker compose ps                  # Servis durumu
docker compose logs -f backend     # Backend logları
docker compose down                # Durdur (veri korunur)
docker compose down -v             # Durdur + tüm veriyi sil
```

---

## Özellikler

| Özellik | Açıklama |
|---------|----------|
| 🌊 **Hacme Göre Dolum** | Damacana (19L) / bidon (5L) akış ölçer ISR ile tam hacimde |
| 💳 **QR Kod Ödeme** | Panelden QR üret, müşteri okutup öder, kredi otomatik yüklenir |
| 🛡️ **Kaçak Koruması** | Kaçak algılandığında ana vana < 1 sn kapanır |
| ⚙️ **Anomali Tespiti** | Motor çalışma süresi/seviye analizi ile otomatik uyarı |
| 📊 **Canlı Dashboard** | WebSocket ile yenileme gerektirmeyen anlık veri |
| 💧 **Su Kalitesi** | TDS (ppm) & pH anlık + geçmiş grafik |
| 🧪 **Vitamin Dozaj** | Dolum başına otomatik/manuel peristaltik pompa |
| 📅 **Bakım Takvimi** | Filtre değişim takibi, renk kodlu gecikme uyarıları |
| 📈 **Raporlama** | Aylık hacim/gelir/anomali özeti + CSV dışa aktarma |
| 📺 **Uzaktan Reklam** | TFT ekrana zamanlamalı görsel/video push |
| 🔄 **OTA Güncelleme** | Firmware uzaktan güncellenebilir |

---

## Donanım

**Sensörler**

| Bileşen | Model | Pin |
|---------|-------|-----|
| Akış Ölçer | YF-S201 | GPIO34 (ISR) |
| Seviye | HC-SR04 | TRIG→26, ECHO→25 |
| Kaçak (2x) | Kapasitif | GPIO36, GPIO39 |
| RTC | DS3231 | SDA→21, SCL→22 |

**Aktüatörler**

| Bileşen | Model | Pin |
|---------|-------|-----|
| Ana Vana | 220V NC Solenoid | GPIO33 |
| Damacana / Bidon Vanası | 12V Solenoid | GPIO27 / GPIO14 |
| Motor Rölesi | 5V 10A | GPIO32 |
| Vitamin Pompası | 12V Peristaltik | GPIO12 |
| TFT Ekran | ILI9341 2.8" SPI | CS→5, SCK→18, MOSI→23 |

> **Not:** HC-SR04 echo pini 5V'tur — GPIO25'e bağlamadan önce 1kΩ/2kΩ voltaj bölücü kullanın.

---

## MQTT Protokolü

Tüm mesajlar JSON, QoS 1. Topic deseni: `somatek/{device_id}/...`

**Cihaz → Broker (telemetri)**

| Topic | Örnek Payload |
|-------|---------------|
| `telemetry/flow` | `{"pulses":142,"liters":0.319}` |
| `telemetry/level` | `{"percent":73.4,"cm":18.2}` |
| `telemetry/motor` | `{"state":"running","runtime_s":342}` |
| `telemetry/leak` | `{"detected":true}` |
| `telemetry/fill_session` | `{"type":"19L","liters_dispensed":18.9,"complete":true}` |
| `status/heartbeat` | `{"uptime_s":12345,"rssi":-67}` |

**Broker → Cihaz (komut)**

| Topic | Örnek Payload |
|-------|---------------|
| `cmd/fill` | `{"type":"19L","volume_l":19.0}` |
| `cmd/valve_main` | `{"action":"close"}` |
| `cmd/dosage` | `{"pump":"vitamin","volume_ml":5.0}` |
| `cmd/ota_update` | `{"url":"...","version":"1.2.3"}` |
| `cmd/ad_push` | `{"url":"...","duration_s":10}` |

---

## API Referansı

Base URL: `http://localhost:3000/api/v1`

```http
# Kimlik
POST   /auth/login                     { email, password } → { token }

# Cihazlar
GET    /devices                        Tüm cihazlar
GET    /devices/:id/level?from=&to=    Seviye geçmişi
POST   /devices/:id/valve-main         { action: "open"|"close" }

# Dolum
POST   /devices/:id/fill               { type: "19L"|"5L" } → { session_id }
DELETE /devices/:id/fill/:sessionId    İptal (kredi iade)

# Ödeme
POST   /payments/qr                    { device_id, amount_tl } → { qr_data_url }
POST   /payments/webhook/paytr         PayTR webhook

# Uyarı
GET    /alerts?acknowledged=false      Aktif uyarılar
PATCH  /alerts/leaks/:id/resolve       Kaçak çözüldü

# WebSocket
WS     /ws?token=<jwt>                 { type, device_id, payload }
```

---

## Veritabanı Şeması

```mermaid
erDiagram
    devices ||--o{ telemetry_flow : üretir
    devices ||--o{ telemetry_level : üretir
    devices ||--o{ motor_sessions : kaydeder
    devices ||--o{ fill_sessions : işler
    devices ||--o{ leak_events : raporlar
    devices ||--o{ device_credits : sahiptir
    devices ||--o{ alerts : tetikler
    fill_sessions ||--o| payments : ilişkili
    users ||--o{ alerts : onaylar
    ads }o--o{ devices : gösterilir

    devices {
        string device_id PK
        string name
        jsonb config
    }
    fill_sessions {
        uuid id PK
        string type
        float liters_dispensed
        bool complete
    }
    payments {
        uuid id PK
        float amount_tl
        string status
    }
    alerts {
        uuid id PK
        string severity
        timestamp acknowledged_at
    }
```

| Tablo | İçerik |
|-------|--------|
| `devices` · `device_credits` | Cihaz kaydı + litre bakiyesi |
| `telemetry_flow` · `telemetry_level` | Akış/seviye (aylık partition) |
| `motor_sessions` · `fill_sessions` | Motor döngüsü + dolum oturumu |
| `leak_events` · `alerts` | Kaçak + uyarı kayıtları |
| `payments` · `ads` · `users` | Ödeme, reklam, operatör |

---

## Proje Yapısı

```
sumatek-water_control-project/
├── firmware/       ESP32 PlatformIO (sensör, aktüatör, MQTT, OTA)
├── broker/         Mosquitto Docker + config
├── backend/        Node.js + Express
│   └── src/        config · mqtt · routes · services · websocket · db
├── panel/          React + Vite (pages · components · hooks · store · api)
├── docs/           Proje amacı & risk analizi
└── docker-compose.yml
```

---

## Üretim & Güvenlik

**Dağıtım (VPS — Ubuntu 22.04, 2vCPU/4GB)**

```
Nginx (443 HTTPS) → /api (Node :3000) · /ws (WebSocket) · / (React build)
Mosquitto         → 1883 dahili · 8883 TLS (cihazlar)
PostgreSQL 16     → yalnızca localhost
```

**Güvenlik kontrol listesi**

- [ ] `.env` gitignore'da — gerçek şifreler versiyon kontrolünde **yok**
- [ ] Güçlü, rastgele `JWT_SECRET` (`openssl rand -hex 32`)
- [ ] `mosquitto.conf`: `allow_anonymous false`, her cihaza ayrı kimlik + ACL
- [ ] MQTT TLS (8883) aktif, ESP32 `WiFiClientSecure` kullanıyor
- [ ] PostgreSQL 5432 portu dışarıya kapalı
- [ ] `backend/uploads` için boyut limiti

---

<div align="center">
<sub>Somatek — IoT Su Arıtma & Dağıtım Platformu</sub>
</div>
