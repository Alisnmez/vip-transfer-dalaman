import { turkishGuides } from '../../content/guides/turkishGuides.ts'
import { basePath, turkishPath } from './turkishPreview.ts'

const pages: Record<string, [string, string]> = {
  '/': ['Dalaman Havalimanı Özel Transferleri', 'Dalaman Havalimanı’ndan Marmaris, Fethiye, Ölüdeniz ve çevresine özel transferinizi planlayın. Araçları ve tek yön veya gidiş dönüş fiyatlarını karşılaştırın.'],
  '/routes': ['Dalaman Havalimanı transfer güzergâhları ve fiyatları', 'Varış noktasını, araç tipini ve yolculuk türünü seçerek araç başına İngiliz sterlini cinsinden transfer ücretlerini karşılaştırın.'],
  '/vehicles': ['Özel transfer araçlarımız', 'Yolcu sayısı ve bagaj kapasitesine göre Dalaman Havalimanı transferiniz için uygun aracı seçin. Araçların iç ve dış fotoğraflarını inceleyin.'],
  '/services': ['Dalaman Havalimanı transfer hizmetleri', 'Havalimanında karşılama, otelinize özel transfer, dönüş yolculuğu ve çocuk koltuğu seçenekleri hakkında bilgi alın.'],
  '/partners': ['DalamanWay iş ortaklığı programı', 'Otel, villa ve seyahat işletmeleri için iş ortaklığı koşullarını inceleyin. Misafirlerinizin özel transferleri için başvuru yapın.'],
  '/about': ['DalamanWay hakkında', 'DalamanWay’in havalimanı transferlerini nasıl planladığını, sizi kimin karşılayacağını ve ekibimize nasıl ulaşabileceğinizi öğrenin.'],
  '/contact': ['DalamanWay ile iletişime geçin', 'Transferinizi planlamak, rezervasyonunuzu güncellemek veya yolculuğunuz hakkında bilgi almak için iletişim seçeneklerini inceleyin.'],
  '/faq': ['Sıkça sorulan sorular', 'Dalaman Havalimanı’nda karşılama, uçuş bilgileri, çocuk koltuğu, dönüş transferi ve rezervasyon değişiklikleriyle ilgili yanıtları bulun.'],
  '/reviews': ['Müşteri yorumları', 'DalamanWay yolcularının özel transfer deneyimlerini inceleyin ve yolculuğunuzun ardından kendi değerlendirmenizi paylaşın.'],
  '/guides': ['Dalaman ve çevresi için seyahat rehberleri', 'Marmaris, Fethiye, Ölüdeniz, Kalkan, Kayaköy ve Dalyan için ulaşım seçeneklerine ve gezi önerilerine göz atın.'],
  '/booking': ['Dalaman Havalimanı transfer rezervasyonu', 'Güzergâhınızı ve aracınızı seçin. Uçuş ve yolcu bilgilerinizi girerek özel transfer talebinizi oluşturun.'],
  '/booking-policy': ['Rezervasyon ve iptal koşulları', 'Dalaman Havalimanı transfer rezervasyonunuzu değiştirme veya iptal etme koşullarını ve iletişim adımlarını inceleyin.'],
  '/booking/lookup': ['Rezervasyonumu Yönet', 'Rezervasyon kodunuz ve e-posta adresinizle yolculuğunuzu görüntüleyin, değişiklik veya iptal talep edin.'],
  '/booking/passenger': ['Yolcu bilgileri', 'Yolcu ve iletişim bilgilerinizi kontrol edin.'],
  '/booking/confirmation': ['Rezervasyon bilgileri', 'Rezervasyon kodunuzu ve yolculuk bilgilerinizi görüntüleyin.'],
}
for (const [path, guide] of Object.entries(turkishGuides)) pages[path] = [guide.title, guide.description]

export const turkishPublicPaths = Object.keys(pages).filter(path => !path.startsWith('/booking/'))
export function turkishPage(path: string) {
  const base = basePath(path)
  const copy = pages[base]
  if (!copy) return
  const [heading, description] = copy
  return { heading, title: heading + ' | DalamanWay', description, indexable: turkishPublicPaths.includes(base),
    openGraphType: base.startsWith('/guides/') ? 'article' as const : undefined }
}
export function pageAlternates(path: string) {
  const base = basePath(path)
  if (!turkishPublicPaths.includes(base)) return []
  return [{ language: 'en', path: base }, { language: 'tr', path: turkishPath(base) }, { language: 'x-default', path: base }]
}
