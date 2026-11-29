# Reklam hazırlığı — 29 Kasım 2026

Yetki: hazırlık maddelerini uygulama; haftalık €50–60 reklam bütçesi. İşlevsel sürüm PR/CI → TEST → kullanıcının ayrı üretim onayı. Kampanya taslağı harcama başlatmaz.

## Son ödeme kararı

- GBP, API ve rezervasyon kayıtlarının mevcut temel para birimi olarak kalır; katalog değiştirilmez.
- EUR nakit alternatif tarife: GBP × 106/85, ardından bir sonraki €0,50 katına yukarı yuvarlama. £42,50 → €53; €52,77 → €53; €52,13 → €52,50. Tam/yarım euro değişmez. Bu canlı döviz kuru değildir.
- Yalnız hizmet günü sürücüye nakit ödeme; online tahsilat yok.
- **29 Kasım 21:59 UTC kullanıcı düzeltmesi:** gidiş-dönüş TOPLAMININ %50'si geliş transferi günü, kalan %50'si dönüş transferi günü. Önceki geliş bedeli + dönüş bedelinin %20'si kapora modeli artık geçerli değildir.
- £85,50 toplam için £42,75 + £42,75; €107 toplam için €53,50 + €53,50. Tek-yön fiyatını kullanarak geliş/dönüş bedeli ayrıştırılmaz. Ödeme parçaları ayrıca €0,50'ye yukarı yuvarlanıp toplam artırılmaz. Tek kuruş farkı varsa ilk yarı kuruşa yukarı, bakiye toplamdan kalan tutardır.
- İlk %50 ödemenin iptal/iade kapsamı ayrıca kullanıcıya soruldu; eski %20 kapora kuralı yeni ilk ödemenin tamamına sessizce uygulanmaz. Zorunlu tüketici hakları saklıdır.
- WhatsApp'tan iki gün önceki doğrulama operasyoneldir; kullanıcının isteğiyle siteye yeni vaat olarak yazılmaz.

## İlk hazırlık paketi

- [ ] EN/DE/RU ödeme metni ve GBP/EUR alternatifleri, son %50/%50 toplam modeliyle tutarlı.
- [ ] İptal metninde 24 saat önce ek hizmet bedeli alınmaması otomatik iade vaadi değildir; yeni ilk ödeme iade kararı kesinleştirilecek.
- [x] Kaynakta yedi rota üst bölümünde mobil CTA, API'den gerçek başlangıç fiyatı ve EUR alternatifi; yükleme/hata durumu, mevcut destinasyon önseçimleri korunur. 6 odaklı test geçti; TEST tarayıcı kontrolü henüz yapılmadı.
- [x] CONFIRMED etiketi Driver Assigned ile karıştırılmaz; sürücü ataması ayrı. Kullanıcının mevcut ilk e-posta + tamamlanma e-postası düzeni korunur; ek CONFIRMED e-posta/backend değişikliği bu paketten ayrıldı. İlk e-posta teknik olarak talep alındı, kayıt PENDING; otomatik kesin onay eklenmedi.
- [x] Analitik izin yeni verildiğinde yalnız güvenli mevcut kamu sayfasını bir kez raporlama; özel sayfa/eski talep olayı tekrar gönderilmez. 5 regresyon testi geçti.
- [x] GA4 booking_request_submitted anahtar olay: 29 Kasım 21:48 UTC HTTP200, ONCE_PER_EVENT, parasal varsayılan değer yok. Bu TALEP, kesin satış/tahsilat değil; Ads primary/import henüz doğrulanmadı.
- [ ] Son ödeme kararı için frontend/backend CI ve TEST tarayıcı doğrulaması. Önceki %20 sürümünde frontend 141/141, lint ve tam SEO build geçti; bu sonuç yeni %50 modelinin kanıtı sayılmaz. Backend 31 yerel unit testi geçti; PostgreSQL CI bekliyor.

## Kârlılık ve reklam taslağı

Kullanıcı örnek £42,50 tek-yön işinde ekip ve diğer giderlerden sonra kendisine **£7** kaldığını belirtti. Bu rakam aynı rota/araç için reklam öncesi net katkı kabul edilir; diğer rotalara ve gidiş-dönüşe genellenmez. Başabaş müşteri edinme maliyeti en fazla £7; pozitif kazanç için bunun altında kalmalıdır. Gerçek dönüşüm oranı ve CPC bilinmediğinden rezervasyon sayısı tahmin edilmez.

Google Ads tarayıcı Search-1 taslağında Marmaris için dört exact/phrase anahtar kelime, /routes/marmaris URL'si, yalnız Birleşik Krallık Presence seçimi yapıldı. Arama ortakları ve Display kapatıldı. İkinci Fethiye grubu, teklif stratejisi, reklam metni, bütçe ve billing henüz hesaba tamamlanmadı. Yayın/harcama yok. API müşteri3251901258 CUSTOMER_NOT_ENABLED; tarayıcıdaki müşteri kimliği eşleşmedi.

Önerilen başlangıç toplam kampanya bütçesi €7,14 ortalama günlük: ortalama €49,98/hafta, tipik aylık €217,06. Google'ın esnek günlük harcaması nedeniyle kesin haftalık €60 sınırı değildir. Düşük marj nedeniyle aynı anda çok ülke/dil/PMax açılmaz; kesin yayından önce hesap, para birimi, maliyet sınırı ve ölçüm ayrıca gösterilir.

## Ayrı açık işler

- Çalış destinasyonunun gerçek fiyat eşleştirmesi; olmayan Calis seçeneği veya Fethiye ile aynı tarife varsayılmaz. Liste dışı resort için ekibe yönlendirme düzeltildi.
- İzne uygun reklam tıklama kimliği → rezervasyon atfı ve onaylı rezervasyonun tekilleştirilmiş offline aktarımı. İlk pakette kurulmuş sayılmaz.
- Doğrulanabilir işletme kimliği ve güven bilgileri; olmayan ofis/lisans/puan eklenmez.
- Diğer rota/araç ve gidiş-dönüş net katkısı; kabul edilebilir maliyet sınırının gerçek kampanya para birimine çevrilmesi.
- İndekslenmemiş 12 sitemap URL ve sonraki DE/RU içerik çalışması ilk dar UK pilotuyla karıştırılmaz.
