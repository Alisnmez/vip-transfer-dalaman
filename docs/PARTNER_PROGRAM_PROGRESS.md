# Partner programme checkpoint — 5 December 2026

## Scope and permissions

Only `feature/seo-phase2-20261202` is authorized for partner deployment. Production uses `feature/booking-integration`; do not update it with these changes. No branches or servers were created or deleted; no force push or broad merge.

Favicon-only work already released: TEST `b4b3f3678cc8af681d04ab30185f19835acada59`, production `434b29b96e2c7b578461223f589448f35598f064`. Production parent `459d76915fdcd81f4e225e63cd88f505ec368957`. Four favicon files only. Google Search Console homepage inspection showed indexed and confirmed indexing requested.

## Confirmed policy

- One commission per reservation (including a round trip): final discounted total <= GBP70 earns GBP1.50; above GBP70 earns GBP2.
- Requires reservation COMPLETED and full recorded customer receipt. A past pickup date alone never establishes completion or payment.
- Fare, discount, campaign, commission and policy version are immutable snapshots. Historical leg-based snapshots are retained, never silently repriced.
- Full refund/cancellation reverses entitlement. Partial refunds first enter manual review; a changed refund requires fresh review. Payments remain immutable, so later reversals create credit/recovery balances.
- Cumulative campaign milestones: 25:+5, 50:+15, 100:+40, 250:+125, 500:+300, 1000:+750 GBP. Unique partner/campaign/milestone keys prevent duplicates.
- Booking creation date selects the campaign. First campaign: 1–31 December 2026 (exclusive end 1 January 2027, UK time). It describes existing discounted tariffs and applies no additional discount. Dates editable in admin.
- Weekly reports replace per-booking partner emails. TEST generates reports but cannot transmit them. Monthly payment recording does not transfer money.
- Contribution includes recorded supplier costs and partner rewards; missing costs show incomplete. It is not net profit after tax/overhead.

## Implementation

Controller → Service → Repository. PostgreSQL money uses NUMERIC / Java BigDecimal. Booking→partner locks serialize evidence/status; partner locks serialize payments and bonuses; global request-key advisory locks prevent cross-partner replay races. Version checks reject stale evidence and campaign edits. Append-only payments/events and immutable account snapshot database triggers.

Public `/partners` application page with desktop/mobile layout, anti-bot honeypot, rate limiting, idempotency, privacy contact and admin application status. Admin partner dashboard includes earned/pending, cumulative bonuses, monthly payments, refunds/review, receipt/cost evidence, weekly reports and historical snapshots. Existing coupon manager retains fixed/percentage discounts.

## Database identity and migration

Observed TEST DB: `vip_transfer_dalaman_test_db` (`dpg-dbt0p3l6e07s73b40okg-a`); production DB: `dalamanway_prod_db` (`dpg-dbuea68ae00c73e9g1mg-a`). No env variables changed.

TEST was created with Hibernate and has no Flyway history or legacy commission ledger. Do not baseline blindly. V17 is additive; existing migrations remain byte-for-byte unchanged. `PartnerProgramSchema` only adopts this exact TEST service/database, using a transaction, advisory lock and SHA256 journal. Fresh databases use normal Flyway. Repeated adoption verifies checksum; mismatched database/checksum fails closed. PostgreSQL integration test verifies retained legacy price/commission and no fabricated baseline.

Legacy mutations now return an explicit conflict directing users to reservation accounting; existing historical read APIs remain available, or empty when legacy tables never existed. Historical reservations are displayed separately and are not automatically enrolled under new terms.

## Branch evidence

`PARTNER_BRANCH_INVENTORY_20261205.json` records all 34 current remote branches, pre-change SHAs/dates/merge-base/ahead-behind and patch-equivalent counts. This is a complete history inventory, not a claim that every unrelated historical feature was approved for merging.

Relevant source comparisons:
- `feature/partner-campaign-pricing` at `8da370e1f1b386accd0cecbb9d8c0c65aa37809a`: configuration and coupon implementation already present in active TEST. Its old V5 is byte-identical to current V13 but collides with existing booking-management V5. Do not cherry-pick wholesale. Current TEST also has newer offer row locking and quote/reserve validation.
- `integration/seo-partner-staging` at `4521c1bf45389aeb2bbd3a30145d64b61dac2139` is an ancestor, no missing commits.
- `fix/seo-asset-integrity`: selectively recovered `frontend/scripts/verify-build-assets.mjs`; appended verification to existing build without dropping tests or SEO generation.
- Production `feature/booking-integration` has isolated favicon commit. No partner changes transferred to it.
- Older detached per-leg work `4eb0c9838adfbe85713de66037aa6497ec015ea8` remains preserved locally; superseded by explicit reservation policy, not pushed/merged.

## Verification before TEST push

- Backend: 197 tests passed, zero failures/errors/skips; Maven package successful. Includes 23 new partner/migration tests.
- Frontend: 173 tests passed, zero failures/skips; TypeScript, ESLint, production build successful.
- Playwright: 44 passed, zero failures/skips after adding normal cookie-consent interaction to the new mobile test. Existing 42 preserved; 2 new partner application/retry layouts.
- Test e-mail addresses use `.invalid`; no real partner/customer email sent by new tests.
- Render and GitHub final deployment/CI results must be appended after observation, not inferred from local results.

## Rollout cautions

TEST service IDs: frontend `srv-dbt0pg5g1s2s738efhd0`, backend `srv-dbt0pe7f3r2c73bjqfo0`; both auto-deploy this TEST branch. Production service IDs `srv-dbuegc7f3r2c73ar68kg` and `srv-dbueg6mc6qcc73dh282g` must remain untouched. Existing free TEST backend took about 119 seconds to initialize after inactivity; this is not an authentication failure.

Production partner rollout still requires user approval plus a separately inspected production migration plan. Do not enable external weekly email delivery during TEST.

## Verification package DW-TEST-FIX-20261205 — 2026-12-05T20:59:38+02:00

The following results were observed directly in this session; earlier checkpoint results above remain historical.

- Remote TEST HEAD and both live TEST services were verified at `ab3acb200440555e5c804451d04c2a07e1a62ac0`. Backend deployment `dep-dca5ifkipgvc73a18sj0` became live at 2026-12-05T18:37:46Z.
- Actual backend log at 2026-12-05T18:37:42.893Z confirmed V17 adoption with SHA256 `49480d6c0a94e3ef20f90bd4bc5825980a93d77627f831febab2e7697804d3c5`. V17 and the adoption implementation were not changed.
- GitHub Build checks run `47554539729` failed on the second complete Maven run because `PartnerLegacySchemaTest` created a fixed legacy database without removing its own fixture. Release quality gate, browser smoke and dependency audit at that old commit passed; these do not imply Build checks passed.
- The fixture now requires loopback PostgreSQL plus a known disposable source database, enters cleanup only after its own CREATE succeeds, drops its own database in `finally`, and runs the full adoption assertions twice. A pre-existing database is never reused or deleted.
- On one ephemeral local PostgreSQL 16 cluster, `./mvnw -B -ntp -Dmaven.repo.local=<project-private-cache> test` passed against both `vip_integration_test` and `vip_flyway_test`: **197 + 197 tests, zero failures/errors/skips**. After each run the legacy fixture database count was 0 and successful Flyway V17 history count was 1. Cluster was stopped. No live database was used.
- Real TEST `/partners` direct navigation returned Not Found, while root-menu client navigation worked. Build now emits `partners/index.html` and identical `partners.html`; staging keeps noindex/nofollow and no canonical. The public sitemap includes `/partners` only when production-domain indexing is enabled; this is a build test, not a production release.
- Fleet optimization failed locally with cwebp installed because 14 active catalogue originals coexist with two retained legacy originals. The validator now explicitly permits those two existing filenames only; all 14 unique catalogue originals remain required, unknown originals still fail, and no original image is deleted or overwritten. Four regression tests cover these cases.
- Partner campaign explanatory copy now explicitly uses booking creation date rather than travel date.
- Frontend: **179 tests PASS**, zero failures/skips; ESLint PASS; TypeScript PASS; complete TEST build PASS; 47 HTML files and their referenced assets verified. Six new focused regressions also PASS. Before correction the partner HTML tests failed with ENOENT and the legacy-image acceptance regression failed; tests were not removed or disabled.
- Real browser at 823×891: required-field validation PASS, synthetic `.invalid` application reached `Application received`, no console errors on that public flow, and existing filled TEST admin sign-in succeeded without reading the password. Application identity: `DW TEST kbJTA 20261205`, business `Synthetic villa acceptance kbJTA`, email `dw-kbjta-20261205@example.invalid`.
- New correction commit/deployment and its CI outcomes are **pending**, not inferred from local tests. Direct-link response after deployment, wide desktop/narrow mobile visuals, admin application persistence/status, partner/coupon/booking/payment/refund/report lifecycle still require real-environment evidence.
- Production was read only: frontend remains `434b29b96e2c7b578461223f589448f35598f064`; API remains `08b21e3e8484db6d530cc60e3baaade391b82c29`. No production deploy, environment/connection update, branch creation/deletion, force push, real payment or real email was performed.
- Independent architecture-review workflow did not complete due to unavailable credits. No subagent report or comprehensive historical-branch review is claimed.


## DW-TEST-LIFECYCLE-MAIL-20261205-kbJTA — yayın öncesi doğrulama

### 1. Güncelleme tarihi ve saati
2026-12-05T21:36:19+02:00. Saat bu oturumun güvenilir sistem saatinden alınmıştır. Aşağıdaki sonuçlar bu oturumda doğrudan doğrulandı; kullanıcı beyanı olarak aktarılmadı.

### 2. Tamamlanan geliştirmeler
Yalnız mevcut TEST dalı `feature/seo-phase2-20261202`, başlangıç HEAD `ed1d2e88640f2a047bb7bf18d1fe7c9bac3ae338`. Bu SHA'nın iki TEST deploy'u live ve yedi CI run'ı success olarak önceki paket geçişinde doğrulandı. Üç partner giriş URL'si HTTP200/prerender/noindex-nofollow doğrulandı. Gerçek TEST V17 geçiş kanıtı korundu; migration değiştirilmedi.

Sentetik partner başvurusu sunucu GET sonrası CONTACTED, partner CREATE/EDIT sonrası `DW TEST Partner kbJTA verified`/Active olarak kalıcı doğrulandı. Aralık kampanyası UK 2026-12-01T00:00 → 2027-01-01T00:00 (hariç), mevcut tarife ve ikinci kampanya indirimi olmadan Active. Sentetik `DW_KBJTA_20261205` kuponu £5 fixed, BOOKING tarih esası, kullanım limiti2; iki rezervasyon sonrası gerçek GET tablosu **2/2**, ayak başına kullanım artışı yok.

Tek yön #14/8H8DBGQ: kayıtlı fiyat £37.50, komisyon şartı £1.50. Tam £37.50 müşteri tahsilatı tek başına hak ediş oluşturmadı; genel COMPLETED geçişinden sonra £1.50 hak ediş oluştu. Çift yön #15/MV6LXVZ: kayıtlı toplam £75 ve rezervasyon başına bir kez £2. Outbound ve Return operasyon ayakları ayrı PUT/GET ve activity history ile Finished; genel COMPLETED sonrası sıfır ve yarım £37.50 tahsilatta £2 bekledi. Tam £75 tahsilat sonrası toplam hak ediş £3.50, uygun rezervasyon2/2 oldu. Muhasebe kodunun koruması genel booking COMPLETED + tam tahsilattır; bağımsız, zorunlu driver-stage kontrolü doğrulandı diye raporlanmıyor.

Sentetik aylık £0.50 ve kalan £3.00 kayıtları kalıcı iki ödeme geçmişi satırında doğrulandı; toplam Paid£3.50/Available£0.00. Bunlar TEST defter kayıtlarıdır, para transferi değildir. Tek yön tam £37.50 iade sonrası hak ediş £2/recovery£1.50; kayıtlı fare/komisyon şartları değişmedi, ödeme geçmişi silinmedi. Çift yön £5 kısmi iade ilk kayıtta, aynı formda onay seçilse de PENDING oldu; ayrı onay audit satırı 21:33:21'de APPROVED ve hak ediş£2/recovery£1.50. İade £10'a değişince 21:33:42 audit satırı yeni PENDING doğrulandı. Bu son kayıt bilinçli yeni inceleme test verisi olarak bırakıldı: Earned£0/Pending£2/Paid£3.50/Available£0/Recovery£3.50/Eligible0/2. Genel ve partner toplamları aynı, iki ödeme geçmişi korunuyor.

Haftalık hazırlama ayarı `partner.kbjta@example.invalid`/enabled, tam sayfa yenilemesi ve yeni partner GET sonrası kalıcı. Ayar kaydı doğrulandı; gerçek haftalık rapor üretimi veya e-posta teslimi bu oturumda çalıştırılmadı. Gerçek müşteri/operasyon/sürücü/para aktarımı kullanılmadı. Mevcut TEST .invalid mail guard korundu.

Yeni dar kod düzeltmesi: eksik veya bilinmeyen mail outbox metadata durumunda salt okunur diagnostics GET açık HTTP503 döner; şema oluşturmaz, sahte boş geçmiş döndürmez. Şema mevcutken eski sınırlı ve gizlilik filtreli query korunur. Ekran ortak hata yardımcısıyla okunabilir unavailable mesajı ve mevcut oturum yetki mesajını kullanır; ham HTTP/SQL/iç hata ayrıntıları gösterilmez. Bu kodun yeni commit/deploy/canlı503 doğrulaması **bu kayıt tarihinde henüz yapılmadı**.

### 3. Değiştirilen dosyalar
Kod ve regresyonlar:
- `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/src/main/java/com/viptransfer/email/BookingEmailDiagnosticsController.java`
- `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/src/test/java/com/viptransfer/email/BookingEmailDiagnosticsTest.java`
- `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/frontend/src/features/booking/api/errors.ts`
- `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/frontend/src/pages/admin/BookingDetailPage.tsx`
- `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/frontend/tests/bookingErrors.test.mjs`

Belgeler: `/Users/ali/Parabellum/workspaces/dalamanway-inspection-kbJTA/docs/PARTNER_PROGRAM_PROGRESS.md`, `/Users/ali/Parabellum/deliverables/Dalamanway-gelistirme-20261205.md`, `/Users/ali/Parabellum/.private/dalamanway-development-context-kbJTA.md`, bu paketin yerel kopyası `/Users/ali/Parabellum/.private/dalamanway-acceptance-diagnostics-packet-kbJTA.md`.

Test aracı: `/Users/ali/Parabellum/.private/dalamanway-diagnostics-runtime-kbJTA/run-backend-tests.sh`; yalnız yeni proje-özel disposable PG16 cluster. Yeni araç kurulumu: Yok. Render environment/DSN/production yapılandırma değişikliği: Yok. Bu build'in ürettiği tracked imageVariants manifesti HEAD'e geri alındı; üretilmiş WebP/robots/sitemap dosyaları stage edilmeyecek.

### 4. Test sonuçları
- JDK21 Maven focused `-Dtest=BookingEmailDiagnosticsTest test`: **3 PASS**,0 failure/error/skip. Aynı değişmemiş testler eski HEAD controller'ında **3 FAIL**: negatif regresyon kontrolü başarılı, testler zayıflatılmadı. Kanıt: `.private/dalamanway-email-diagnostics-focused-kbJTA.log`, `.private/dalamanway-email-diagnostics-negative-reports-kbJTA/TEST-com.viptransfer.email.BookingEmailDiagnosticsTest.xml`.
- Yeni loopback/disposable PostgreSQL16 üzerinde iki ayrı DB ile `./mvnw -B -ntp ... test`: **200+200 PASS**,0 failure/error/skip; XML sayımları doğrudan kontrol edildi. Her DB'de legacy fixture DB count0, Flyway V17 count1. Cluster sonunda stopped. Kanıt: `/Users/ali/Parabellum/.private/dalamanway-diagnostics-runtime-kbJTA/reports-vip_integration_test`, `reports-vip_flyway_test`, iki `*-schema-check.txt`, `cluster-lifecycle.log`.
- `npm run lint`: **PASS**. `VITE_PUBLIC_SITE_URL=https://vip-transfer-dalaman-test.onrender.com npm run build`: **182 PASS**,0 failure/skip; TypeScript/Vite/prerender/47 HTML asset integrity **PASS**, noindex staging. Kanıt: `/Users/ali/Parabellum/.private/dalamanway-email-diagnostics-frontend-lint-kbJTA.log`, `dalamanway-email-diagnostics-frontend-build-kbJTA.log`.
- Yukarıdaki sentetik gerçek TEST yaşam döngüsü, ücret/komisyon snapshotları, tahsilat, ödeme geçmişi, tam/kısmi iade, yeni inceleme ve rapor ayarı **PASS**; gerçek sunucu readback/audit üzerinden doğrulandı. 21:35:42 mevcut yenilenmiş admin konsol sorgusu returned0/dropped0; önceki email-history HTTP500 bununla gizlenmedi.
- `git diff --check`: **PASS**; V17/BookingEmails temiz. Yeni SHA için CI/deploy/canlı503: **Çalıştırılmadı**, sonraki paket. Geniş masaüstü ve dar mobil gerçek görsel kabul: **Doğrulanmadı**; yalnız823×891 kullanıldı. Gerçek haftalık üretim/teslim: **Çalıştırılmadı**.

### 5. Karşılaşılan hatalar
Gerçek TEST #14 email-history GET 21:17:29 HTTP500: Render kök neden `booking_email_outbox` tablosu yok. Yeni diagnostics readiness guard503 ve gizli ayrıntıları göstermeyen ekran mesajı yerelde düzeltildi; canlıda henüz doğrulanmadı. Eksik şemaya GET ile DDL uygulanmadı.

İlk çift yön £80 beklentisi doğrulanmamış asistan varsayımıydı; bekleme assertion'ı FAIL verdi. Mevcut fixed kupon sözleşmesi ayak başına£5 olduğu için £85−£10=£75 doğrudur. Devirde mevcut indirimler korunur; fiyat kodu/testleri yanlış beklentiye uydurulmadı.

Negatif kontrolün inline EXIT trap'i kalıcı terminalde o komut sonunda çalışmadı; ilk tam test başlangıç koruması kaynak farkında durdu, test başlamadı. Controller açıkça korunan kopyadan geri yüklendi, trap temizlendi; sonlu bash harness sonra400 testi geçti. Başlangıç hatası PASS diye gizlenmedi.

Native dialog bağlam sıfırlamaları: bekleyen doğru diyalog varsa bir kez ele alındı; yoksa işlem tekrar gönderilmedi ve kalıcı etkiler okundu. İlk ayrı£5 onayı uygulanmadı; yeni GET/audit+tam reload eski PENDING'i kesinleştirdikten sonra yeni ayrı onay yapıldı ve APPROVED audit kanıtı alındı. Sadece input seçimi/Saved eski metni başarı sayılmadı.

### 6. Çözülemeyen sorunlar
Mail outbox gerçek şema benimsemesi **OPEN/BLOCKED**: optional V2 yapısı bu TEST legacy kurulumunda yok. Bu paket şemayı kurmaz, email'i açmaz, gerçek geçmiş/teslim varmış gibi göstermez. Ayrı kontrollü geçiş tasarımı ve kapsam teyidi gerekir. Geniş/dar görsel kabul tarayıcı emülasyonu desteklenmediği için kullanıcı pencere boyutlandırmasına bağlı. Production partner yayını/migration planı, eski rezervasyon aktarımı, 34 dalın kapsamlı birleştirilmesi ve diğer SEO/otomasyon işleri bu paket kapsamında tamamlanmadı. Salt okunur geniş mimari workflow creditNotEnough ile tamamlanamadı; kapsamlı alt ajan denetimi iddia edilmedi.

### 7. ChatGPT'ye yöneltilen teknik sorular
Eksik optional outbox için, V17'yi değiştirmeden ve production'a dokunmadan, ayrı immutable migration/kontrollü TEST benimseme planı nasıl sınırlandırılmalı? GET503 yalnız unavailable korumasıdır; email enabled=false ve .invalid güvenliği korunmalıdır. Ayrıca bağımsız per-leg driver guard yerine genel booking COMPLETED kullanan mevcut muhasebe semantiği ayrı tasarım incelemesi gerektiriyor mu? Bu sorular yürütme yetkisi değildir. Ortak belge 21:24:34'te güncel okundu,299390 karakter önceki sürümle tamamen aynı,30 tarihsel CHATGPT_REVIEW mention; yeni madde yok, hiçbir madde RESOLVED yapılmadı.

### 8. Sonraki geliştirme hedefi
Son dar kod incelemesi sonrası yalnız yukarıdaki beş kod/test dosyası ve ilerleme belgesini mevcut TEST dalına normal HEAD guard/fast-forward ile commit/push; yeni SHA CI ve iki Render TEST live deploy'u doğrulamak; kendi sentetik rezervasyonunda GET503/okunabilir unavailable ekranını doğrulamak. Ardından sekiz alanlı canlı sonuç eki ve revision guard/readback ile ortak belge senkronizasyonu. Geniş/dar görsel kabul kullanıcı boyutlandırmasına bağlı; production için ayrı sahip onayı beklenir. Yeni server/branch/force push, gerçek para/mail veya yeni sürekli Manus otomasyonu yok.
