# Somatek — Detaylı Risk Analizi

> Tarih: 2026-06-07  
> Versiyon: 1.0  
> Kapsam: Tüm sistem bileşenleri (donanım, ağ, yazılım, operasyonel)

---

## Risk Matrisi Gösterimi

| Olasılık \ Etki | Düşük | Orta | Yüksek |
|-----------------|-------|------|--------|
| **Yüksek**      | 🟡 Orta | 🔴 Kritik | 🔴 Kritik |
| **Orta**        | 🟢 Düşük | 🟡 Orta | 🔴 Kritik |
| **Düşük**       | 🟢 Düşük | 🟢 Düşük | 🟡 Orta |

---

## 1. Güvenlik Riskleri

### R-S01 — API Kimlik Doğrulama Eksikliği 🔴 Kritik
| Alan | Detay |
|------|-------|
| **Risk** | `/api/v1/devices`, `/api/v1/fills` gibi uç noktalar JWT doğrulaması olmadan erişilebilir |
| **Etki** | Yetkisiz kullanıcı cihaz konfigürasyonunu değiştirebilir, dolum başlatabilir, veritabanını okuyabilir |
| **Olasılık** | Yüksek (panel public network'te deploy edilirse) |
| **Azaltma** | `authMiddleware` tüm `PATCH/POST/DELETE` route'larına uygulanmalı; `GET /devices` için okuma tokeni |
| **Durum** | ⚠️ Mevcut durumda middleware yok — üretim öncesi zorunlu |

### R-S02 — MQTT Broker'ı Açık Erişim 🔴 Kritik
| Alan | Detay |
|------|-------|
| **Risk** | `allow_anonymous true` ile Mosquitto internete açıksa herkes mesaj yayınlayabilir |
| **Etki** | Sahte cihaz mesajları ile dolum başlatma, tank seviyesi manipülasyonu |
| **Olasılık** | Yüksek (port 1883 dışarıya açık bırakılırsa) |
| **Azaltma** | `allow_anonymous false` + ACL dosyası; TLS/SSL (port 8883); VPN veya private network |
| **Durum** | ⚠️ Sadece lokal ağda güvenli — prod için kapatılmalı |

### R-S03 — WebSocket Kimlik Doğrulaması Kaldırıldı 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | `/ws` endpoint'i artık JWT gerektirmiyor (Docker entegrasyon fix'i kapsamında kaldırıldı) |
| **Etki** | Herhangi bir istemci WebSocket'e bağlanıp canlı veri alabilir |
| **Olasılık** | Orta (panel internete açıksa) |
| **Azaltma** | Origin kontrolü (`req.headers.origin` whitelist); veya hafif token query param |
| **Durum** | 🔵 Kabul edilebilir — panel zaten auth gerektirmiyor; üretim için gözden geçirilmeli |

### R-S04 — JWT Secret Varsayılan Değer 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | `JWT_SECRET` docker-compose'da sabit (hardcoded) varsayilan deger ile geliyordu |
| **Etki** | Token imzalama anahtarı tahmin edilebilir → sahte token üretilebilir |
| **Olasılık** | Yüksek (değiştirilmezse) |
| **Azaltma** | `.env` dosyası ile `JWT_SECRET=$(openssl rand -hex 32)` üretilmeli; `.gitignore`'a eklenmeli |
| **Durum** | ⚠️ Üretim öncesi zorunlu değişiklik |

### R-S05 — SQL Injection Riski 🟢 Düşük
| Alan | Detay |
|------|-------|
| **Risk** | Tüm sorgular parametre ile çalışıyor (`$1, $2, ...`) |
| **Etki** | — |
| **Olasılık** | Düşük |
| **Azaltma** | Mevcut pratikler yeterli; `pg` driver prepared statements kullanıyor |
| **Durum** | ✅ Yeterli koruma mevcut |

---

## 2. Güvenilirlik Riskleri

### R-R01 — Tek Nokta Başarısızlığı (SPOF) 🔴 Kritik
| Alan | Detay |
|------|-------|
| **Risk** | Backend container çöktüğünde tüm sistemin API ve WebSocket bağlantısı kesilir |
| **Etki** | Saha cihazları komut alamaz, panel tamamen işlevsizleşir |
| **Olasılık** | Orta (Node.js process'i crash olabilir) |
| **Azaltma** | `restart: unless-stopped` mevcut; PM2 ile process yönetimi + health check alert |
| **Durum** | 🟡 Docker `restart` politikası var ama alerting yok |

### R-R02 — PostgreSQL Veri Kaybı 🔴 Kritik
| Alan | Detay |
|------|-------|
| **Risk** | `postgres_data` volume silinirse tüm geçmiş veri kalıcı olarak kaybolur |
| **Etki** | Müşteri kredileri, ödeme geçmişi, telemetri kaydı sıfırlanır |
| **Olasılık** | Düşük (docker volume korumalı) ama yıkıcı |
| **Azaltma** | Otomatik pg_dump cronjob; off-site yedek (S3, SFTP); point-in-time recovery |
| **Durum** | ⚠️ Yedekleme mekanizması henüz yok |

### R-R03 — MQTT Bağlantı Kopması 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | Backend-Mosquitto bağlantısı kesilirse yayınlanan komutlar ESP32'ye ulaşmaz |
| **Etki** | Dolum başlatma/durdurma komutları kaybolur |
| **Olasılık** | Orta (ağ sorunları, restart) |
| **Azaltma** | `reconnectPeriod: 5000` mevcut; QoS 1 ile mesaj garantisi; cihaz tarafında timeout |
| **Durum** | 🟡 Kısmen azaltıldı; komut iletildi mi doğrulama yok |

### R-R04 — WebSocket Bağlantı Kesintisi 🟢 Düşük
| Alan | Detay |
|------|-------|
| **Risk** | Panel WebSocket bağlantısı koparsa canlı veri durur |
| **Etki** | Dashboard stale (eski) veri gösterir |
| **Olasılık** | Orta |
| **Azaltma** | `useWebSocket` 3 saniyede bir yeniden bağlanır (reconnect mevcut) |
| **Durum** | ✅ Otomatik reconnect uygulandı |

---

## 3. Performans Riskleri

### R-P01 — Büyük Telemetri Hacmi 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | 8 cihaz 10 sn'de bir level/flow mesajı gönderirse günde ~70.000 satır `telemetry_level` |
| **Etki** | Tablo büyür, sorgu süresi artar, disk dolar |
| **Olasılık** | Yüksek (üretimde kaçınılmaz) |
| **Azaltma** | Tablo partitioning (aya göre); TimescaleDB; data retention policy (>6 ay arşiv) |
| **Durum** | ⚠️ Index var ama retention ve partition yok |

### R-P02 — React Query Stale/Cache Çakışması 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | `staleTime: 300000` ile birden fazla sayfa aynı `['devices']` cache'ini kullanır |
| **Etki** | Panel güncel olmayan cihaz durumunu gösterebilir |
| **Olasılık** | Orta |
| **Azaltma** | Zustand `configOverrides` ile optimistik güncelleme uygulandı; kritik işlemlerde `invalidateQueries` |
| **Durum** | 🟡 Azaltıldı ama edge case'ler mevcut |

### R-P03 — Demo Simulator + WS Çift Güncelleme 🟢 Düşük
| Alan | Detay |
|------|-------|
| **Risk** | `useDemoSimulator` ve `useWebSocket` aynı anda store'u güncelliyor |
| **Etki** | Gerçek MQTT verisi demo verisiyle üzerine yazılabilir |
| **Olasılık** | Düşük (son yazan kazanır, görsel tutarsızlık) |
| **Azaltma** | Production'da simulator devre dışı bırakılmalı (`NODE_ENV` kontrolü) |
| **Durum** | ⚠️ Simulator her ortamda çalışıyor — üretim için kapatılmalı |

---

## 4. Operasyonel Riskler

### R-O01 — Saha Cihazı Kayıp Bağlantısı 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | ESP32 ağdan koptuğunda backend cihazın offline olduğunu bilemez |
| **Etki** | Dashboard cihazı "aktif" gösterirken fiziksel cihaz çevrimdışı |
| **Olasılık** | Yüksek (WiFi bağlantı sorunları yaygın) |
| **Azaltma** | MQTT `last_will` mesajı; `last_seen` timestamp kontrolü; >5 dk güncelleme yoksa "Çevrimdışı" badge |
| **Durum** | ⚠️ `last_seen` DB'de var ama UI'da gösterilmiyor |

### R-O02 — Kredi Tükenmesi Sırasında Dolum 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | Race condition: iki eş zamanlı istek aynı kredi bakiyesini okursa negative balance |
| **Etki** | Kredisiz dolum gerçekleşebilir |
| **Olasılık** | Düşük (tek cihaz başına düşük eş zamanlılık) |
| **Azaltma** | `FOR UPDATE` ile row-level lock; `CHECK balance >= 0` constraint |
| **Durum** | ⚠️ Atomik kredi kontrolü kontrol edilmeli |

### R-O03 — Filtre Değişim Tarihleri Kayıpsız Güncelleme 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | "Değiştirildi" eylemi sadece Zustand store'da kalıyor, DB'ye yazılmıyor |
| **Etki** | Sayfa yenilendikten veya farklı bir cihazdan girildiğinde tarih sıfırlanır |
| **Olasılık** | Yüksek (tek session ötesinde kalıcı değil) |
| **Azaltma** | `PATCH /api/v1/maintenance/:deviceId/:filterId` endpoint'i eklenip DB'ye yazılmalı |
| **Durum** | ⚠️ Yüksek öncelikli eksik — üretimde veri kaybı riski |

### R-O04 — OTA Güncelleme Doğrulama 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | `cmdOtaUpdate` fonksiyonu var ama panel UI yok; yanlış firmware URL gönderilebilir |
| **Etki** | Cihaz brick olabilir (kurtarılamaz yazılım bozulması) |
| **Olasılık** | Düşük |
| **Azaltma** | MD5/SHA256 doğrulama; rollback mekanizması; UI'da onay adımı |
| **Durum** | 🔵 Henüz UI yok — eklenmeden önce güvenli hale getirilmeli |

---

## 5. Altyapı Riskleri

### R-I01 — Docker Build Cache Tutarsızlığı 🟢 Düşük
| Alan | Detay |
|------|-------|
| **Risk** | Panel Dockerfile'ı `npm install` kullanıyor (lockfile bağımsız) |
| **Etki** | Farklı build ortamlarında farklı dependency versiyonları |
| **Azaltma** | `npm ci` kullanılmalı; `package-lock.json` commit'e dahil edilmeli |
| **Durum** | 🟡 Küçük risk |

### R-I02 — Nginx Buffer/Timeout Yanlış Konfigürasyon 🟢 Düşük
| Alan | Detay |
|------|-------|
| **Risk** | WebSocket `proxy_read_timeout 3600s` — 1 saatlik idle bağlantılar memory tutar |
| **Etki** | Yüksek bağlantı sayısında nginx memory kullanımı artar |
| **Azaltma** | WebSocket heartbeat (ping/pong) ekle; `worker_connections` ayarla |
| **Durum** | 🟢 Düşük risk — mevcut ölçekte sorun yok |

### R-I03 — Log Yönetimi Eksik 🟡 Orta
| Alan | Detay |
|------|-------|
| **Risk** | Backend Pino ile log basıyor ama log rotation ve merkezi loglama yok |
| **Etki** | Sorun tespiti zorlaşır; disk dolar (container restart'ta log kaybolur) |
| **Azaltma** | Docker log driver ile Loki/ELK; `--log-opt max-size=100m` |
| **Durum** | ⚠️ Üretim öncesi ele alınmalı |

---

## 6. Öncelik Sıralaması

| Öncelik | Risk ID | Başlık | Eylem |
|---------|---------|--------|-------|
| 🔴 P0 | R-S01 | API kimlik doğrulama eksik | Tüm mutasyon route'larına `authMiddleware` ekle |
| 🔴 P0 | R-S02 | MQTT açık erişim | `allow_anonymous false` + ACL |
| 🔴 P0 | R-O03 | Filtre tarihleri DB'ye yazılmıyor | Kalıcı maintenance endpoint'i yaz |
| 🟡 P1 | R-S04 | JWT secret varsayılan | `.env` ile üret |
| 🟡 P1 | R-R02 | Veritabanı yedeği yok | pg_dump cronjob |
| 🟡 P1 | R-P03 | Demo simulator prod'da çalışıyor | `NODE_ENV=production` koşulu ekle |
| 🟡 P1 | R-O01 | Offline cihaz tespiti | `last_seen` > 5 dk badge'i |
| 🟢 P2 | R-P01 | Telemetri büyümesi | Retention policy planla |
| 🟢 P2 | R-I03 | Log yönetimi | Docker log driver konfigürasyonu |

---

## 7. Kabul Edilen Riskler

Aşağıdaki riskler mevcut geliştirme aşaması için **bilinçli olarak kabul edilmiştir**:

| Risk | Kabul Gerekçesi |
|------|-----------------|
| R-S03 — WS auth yok | Panel halka açık değil; iç ağ kullanımı |
| R-R04 — WS reconnect | Otomatik yeniden bağlanma uygulandı |
| R-I01 — npm install | Demo/geliştirme ortamı için kabul edilebilir |

---

*Bu belge projenin üretim öncesi güvenlik ve güvenilirlik değerlendirmesi için hazırlanmıştır.*  
*Gözden geçirme tarihi: Her major release öncesi.*
