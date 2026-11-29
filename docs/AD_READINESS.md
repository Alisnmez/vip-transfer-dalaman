# Reklam hazırlığı — 30 Kasım 2026

Yetki: hazırlık maddelerini uygulama; haftalık €50–60 reklam bütçesi. İşlevsel sürüm PR/CI → TEST → kullanıcının ayrı üretim onayı. Kampanya taslağı harcama başlatmaz.

## Son kullanıcı kararları

- GBP, API ve rezervasyon kayıtlarının temel para birimi. **Tek-yön fiyatları korunur; bütün rota/araçlarda gidiş-dönüş fiyatı tek-yönün tam iki katıdır.** Önceki bağımsız dönüş tarifeleri artık yeni fiyat kaynağı değildir.
- EUR sabit nakit alternatif: tek-yön GBP × 106/85, ardından bir sonraki €0,50 katına yukarı yuvarlama. £42,50 → €53; €52,77 → €53; €52,13 → €52,50. Tam/yarım euro değişmez. Bu canlı döviz kuru değildir. **EUR gidiş-dönüş toplamı da yuvarlanmış EUR tek-yön tarifesinin tam iki katı.**
- Yalnız hizmet günü sürücüye nakit; online tahsilat yok. Gidiş-dönüş toplamının %50'si geliş, kalan %50'si dönüş hizmet günü. £42,50 tek-yön → £85 toplam → £42,50 + £42,50; €53 tek-yön → €106 toplam → €53 + €53.
- İlk %50 kullanılan ilk hizmetin bedelidir; kullanıcı ayrıca ilk ödeme iadesi/kapora kaybı açıklaması istemiyor. Önceki bu konuda teyit bekleyen metin kaldırılır. Genel değişiklik/iptal talebi prosedürü ve zorunlu tüketici hakları korunur. Yeni otomatik tahsilat/iade veya kapora sistemi eklenmez.
- Yeni rezervasyon başarıyla kaydedildiğinde **CONFIRMED** olur. İlk e-posta gerçekten rezervasyon onayıdır; ikinci gereksiz onay e-postası gönderilmez. Sürüş tamamlanması/iptal e-postaları ve idempotent outbox akışı korunur. Sürücü/ekip ataması ayrı operasyon.
- Eski PENDING kayıtları ve daha önce verilmiş booking.price tutarları topluca değiştirilmez. Yeni PENDING geçişi kabul edilmez; geçmiş kayıtları okuma uyumluluğu korunur. E-posta kuyruğundaki ve yorum moderasyonundaki PENDING ayrı kavramdır, değiştirilmez.
- WhatsApp'tan iki gün önceki doğrulama operasyoneldir; kullanıcının isteğiyle siteye yeni vaat olarak yazılmaz.

## Önceki tamamlanmış TEST paketi — PR #89

PR #89 kaynak db1feae, merge9f50989. 141/141 frontend testi, lint/tam SEO build, 27/27 yerel smoke ve 7/7 CI geçti. TEST frontend/API 29 Kasım 22:13:36/22:15:53 UTC'de aynı merge committe live. Dağıtılmış TEST'te 7 mobil rota + 2 masaüstü rota + 3 dil politika + 1 sentetik ön-gönderim özeti = 13 kontrol geçti; gerçek rezervasyon/müşteri e-postası gönderilmedi.

Bu kanıt **yeni onaylı rezervasyon ve tam iki kat fiyat değişikliğinin testi değildir**; aşağıdaki takip paketi ayrıca kontrol edilmelidir.

## Yeni takip paketi — feature/confirmed-bookings-double-fares

- [x] Kaynak/backend: yeni rezervasyon CONFIRMED, tek ilk onay e-postası, tekrar gönderimde aynı rezervasyon ve mükerrer olmayan outbox; PENDING hedef statüsü kapalı, geçmiş kayıtlar korunur. 47 yerel birim testi geçti; PostgreSQL CI ayrı.
- [x] Kaynak/API/katalog: tüm yeni round-trip fiyatlar efektif one-way × 2; eski veya eksik bağımsız dönüş override'ı kuralı bozmaz. Admin fiyatında bağımsız dönüş tutarı kabul edilmez. 531 statik tek-yön değişmedi, 97 dönüş fiyatı düzeltildi. Fiyatlama odaklı 35 birim testi geçti; PostgreSQL/Flyway CI ayrı.
- [x] Kaynak/frontend: tüm rota/fiyat ve rezervasyon ekranları aynı tarife; EUR toplam ve iki ödeme tutarı yuvarlanmış tek-yönün iki katı/tek-yön bedeli. Admin dönüş alanı hesaplanan salt-okunur değer. 19 ödeme odaklı regresyon geçti.
- [x] Kaynak/EN/DE/RU: başarılı kayda onay, taslağa onay değil; mevcut ilk ödeme iade teyidi açıklaması kaldırılır. Geçmiş PENDING etiketi onaylı gibi gösterilmez; PDF/statü uyumlu. 171 tam frontend testi, lint/tam SEO build, 35 izole rezervasyon browser smoke geçti.
- [ ] Son sürüm frontend/backend CI, izole tarayıcı ve dağıtılmış TEST kontrolleri; ayrı canlı yayın onayı hâlâ gerekli.

## Önceki paketten korunanlar

- Yedi rota üst bölümünde mobil CTA, API'den gerçek başlangıç fiyatı ve EUR alternatifi; yükleme/hata durumu ve mevcut destinasyon önseçimleri.
- Çalış için olmayan form seçeneği veya Fethiye ile aynı tarife uydurulmaz; liste dışı resort için gerçek rota/fiyat teyidi istenir.
- Analitik izin yeni verildiğinde yalnız güvenli mevcut kamu sayfası bir kez raporlanır; özel sayfa/eski olaylar tekrar gönderilmez.
- GA4 `booking_request_submitted` anahtar olay 29 Kasım 21:48 UTC HTTP200, ONCE_PER_EVENT, parasal varsayılan değer yok. Olay adı değiştirilmez: yeni akış kaydedilen rezervasyon olacak, fakat satış/tahsilat/tamamlanmış iş değildir. Ads primary/import doğrulanmadı.

## Kârlılık ve yayınlanmamış reklam taslağı

Kullanıcı örnek £42,50 tek-yön işinde ekip ve diğer giderlerden sonra kendisine **£7** kaldığını belirtti. Diğer rotalar veya gidiş-dönüş katkısı aynı kabul edilmez. Başabaş tamamlanmış iş edinme maliyeti en fazla £7; pozitif kazanç için altında kalmalı. Gerçek dönüşüm oranı/CPC bilinmiyor; rezervasyon sayısı tahmin edilmez.

Google Ads Search-1 tarayıcı taslağı: dört Marmaris exact/phrase kelime, /routes/marmaris URL'si, Birleşik Krallık Presence, arama ortakları/Display kapalı. İkinci Fethiye grubu, teklif, metin, bütçe ve billing tamamlanmadı. Yayın/harcama yok. API müşteri3251901258 CUSTOMER_NOT_ENABLED; tarayıcı hesabıyla eşleşme doğrulanmadı.

Öneri tek kampanyada €7,14 ortalama günlük: ortalama €49,98/hafta, tipik €217,06/ay; kesin haftalık €60 sınırı değil. Hesap para birimi, maliyet sınırı ve tam kampanya yükü ücretli yayın öncesinde ayrıca onaylanmalı.

## Ayrı açık işler

İzne uygun reklam tıklama kimliği → rezervasyon atfı ve tamamlanmış işin tekilleştirilmiş aktarımı; doğrulanabilir işletme kimliği; diğer rota/araç marjları; indekslenmemiş 12 sitemap URL ve sonraki DE/RU içerik çalışması. Bunlar bu takip paketinde tamamlanmış sayılmaz. Üretim otomatik dağıtımı kapalı; bu görev yeni üretim yayını yetkisi değildir.
