import type { travelGuides } from './index'

type GuidePath = (typeof travelGuides)[number]['path']
export type TurkishGuideSection = { heading: string; paragraphs?: readonly string[]; bullets?: readonly string[]; faqs?: readonly { question: string; answer: string }[] }
export type TurkishGuideCopy = { category: string; cardDescription: string; title: string; description: string; intro: string; sections: readonly TurkishGuideSection[] }

// Translate the approved English content; original source links, dates and route identifiers stay on the guide records.
export const turkishGuides: Record<GuidePath, TurkishGuideCopy> = {
  "/guides/dalaman-airport-to-fethiye": {
    "category": "Havalimanı transferleri ve yerel ulaşım",
    "cardDescription": "Havalimanı ulaşım seçeneklerini karşılaştırın ve Fethiye'deki ilk gününüzü planlayın.",
    "title": "Dalaman Havalimanı'ndan Fethiye'ye: Otelinize Ulaşım",
    "description": "Dalaman Havalimanı'ndan Fethiye'ye özel transferleri ve otobüsleri karşılaştırın, otelinizin konumunu kontrol edin, Telmessos ve Paspatur çevresinde ilk gününüzü planlayın.",
    "intro": "Fethiye'ye mi uçuyorsunuz? Dalaman Havalimanı (DLM) bu transferin varış havalimanıdır. Trafiğe ve bırakılacağınız yere göre özel araçla Fethiye merkezine yaklaşık 50 dakika ayırın. MUTTAŞ otobüsü Fethiye Otogarı'na gider. Transfer seçmeden önce otel adresinizi kontrol edin. Ölüdeniz için ayrı tatil beldesi tarifesini seçin.",
    "sections": [
      {
        "heading": "Dalaman Havalimanı'ndan Fethiye'ye ulaşım",
        "paragraphs": [
          "Fethiye güzergâh sayfamızda araç fiyatlarını karşılaştırın. Çalış'ta konaklıyorsanız ve oteliniz listede yoksa rezervasyondan önce doğru ücret için bize ulaşın.",
          "Güncel otobüs fiyatlarını ve kalkışları MUTTAŞ'tan kontrol edin ve otogardan otelinize ulaşımınızı planlayın.",
          "Fethiye'de verimli bir şehir günü farklı tarih katmanlarını birleştirir: modern sokakların üzerindeki Likya kaya mezarları, antik Telmessos kalıntıları, eski çarşı ve işleyen liman. Görülecek yerlerin listesini hızla tamamlamak yerine yamaçtan denize uzanan hikâyeyi izleyin."
        ]
      },
      {
        "heading": "Likya yamacından başlayın",
        "paragraphs": [
          "Fethiye'nin üzerindeki kayaya oyulmuş Amyntas Mezarı MÖ 4. yüzyıla tarihlenir. Tapınak benzeri cephesi, modern şehrin içinde varlığını sürdüren Likya geçmişini tanımak için en belirgin örneklerden biridir.",
          "Tırmanış diktir ve çok sayıda basamak içerir. Daha kolay bir gün istiyorsanız yamacı daha alçak bir seyir noktasından izleyin, şehir ve liman çevresine daha fazla zaman ayırın. Ziyaretten önce güncel erişim ve alan bilgilerini kontrol edin."
        ]
      },
      {
        "heading": "Eski Fethiye'de hikâyeyi takip edin",
        "bullets": [
          "Antik yamaçtan şehrin eski çarşı bölgesi Paspatur'a inin. Sokaklara ve dükkân cephelerine zaman ayırın; amaç acele etmek değil, eski merkezin yaşayan şehir içindeki yerini fark etmektir.",
          "Modern sokak planında Telmessos'un izlerini arayın. GoTürkiye, antik tiyatronun 1993 kazılarında bulunduğunu belirtir; antik şehrin önemli bölümünün bugünkü Fethiye'nin altında bulunduğunu hatırlatır.",
          "Günü limanda bitirin. Tekneler, yat limanı kıyısı ve tepelere doğru manzara Fethiye'nin tarihi ve kıyı kimliğini bir araya getirir."
        ]
      },
      {
        "heading": "Gününüz için sakin bir sıra",
        "bullets": [
          "Günün erken saatlerinde: yokuşlu basamaklar grubunuza uygunsa kaya mezarları seyir noktasına gidin.",
          "Kuşluk vakti: Paspatur'u keşfedin, bir içecek veya yerel öğle yemeği için mola verin.",
          "Sonrasında: sahilde yürüyün ve liman kenarında rahat bir mola için zaman bırakın.",
          "Sırayı esnek tutun. Alan erişimi, hava ve bireysel hareket kabiliyeti katı bir programı izlemekten daha önemlidir."
        ]
      },
      {
        "heading": "Sıkça sorulan sorular",
        "faqs": [
          {
            "question": "Amyntas Mezarı nedir?",
            "answer": "Fethiye'nin üzerinde kayaya oyulmuş bir Likya mezarıdır. GoTürkiye mezarı MÖ 4. yüzyıla tarihler ve tapınak tarzı cephesini tanımlar."
          },
          {
            "question": "Mezara tırmanış kolay mı?",
            "answer": "Dik ve basamaklı bir çıkıştır; her ziyaretçiye uygun olmayabilir. Gitmeden önce grubun hareket kabiliyetini ve alanın erişim durumunu göz önünde bulundurun."
          },
          {
            "question": "Paspatur'u hangi yerlerle birleştirebilirim?",
            "answer": "Eski çarşı bölgesi yakın liman ziyareti ve Fethiye'nin antik Telmessos mirasıyla birlikte gezilebilir."
          }
        ]
      }
    ]
  },
  "/guides/dalaman-airport-to-kalkan": {
    "category": "Havalimanı transferleri ve yerel ulaşım",
    "cardDescription": "Kalkan'da havalimanı karşılamanızı, villaya varışınızı ve dönüş yolculuğunuzu planlayın.",
    "title": "Dalaman Havalimanı'ndan Kalkan'a: Villa Varışı ve Transfer Rehberi",
    "description": "Dalaman Havalimanı'ndan Kalkan'a özel transferinizi yolculuk süresi, villa erişimi, geç varışlar ve dönüş alınışıyla birlikte planlayın.",
    "intro": "Trafik ve tam adrese bağlı olarak Dalaman Havalimanı'ndan Kalkan'a özel araçla yaklaşık 110 dakika ayırın. Seyahatten önce villa ev sahibinizden tam adresi, ulaşım talimatlarını ve anahtar teslim düzenini isteyin.",
    "sections": [
      {
        "heading": "Kalkan'a gitmeden önce",
        "paragraphs": [
          "Kalkan güzergâh sayfamızda araç başına güncel tek yön ve gidiş-dönüş fiyatlarını karşılaştırın. Yolcularınıza ve bagajınıza uygun araç seçin.",
          "Villanız Kalkan dışındaysa veya erişimi kısıtlı bir yoldaysa doğru varış noktası ve ücreti doğrulamak için rezervasyon öncesi bize ulaşın."
        ]
      },
      {
        "heading": "Hava karardıktan sonra villaya varmak",
        "bullets": [
          "Geç giriş ve anahtar teslimini ev sahibinizle doğrulayın.",
          "Tesis adını, adresini ve ev sahibinin ulaşım talimatlarını çevrim dışı erişebileceğiniz şekilde saklayın.",
          "Kararlaştırılan buluşma noktasını veya kısıtlı araç erişimini transfer ekibine bildirin."
        ]
      },
      {
        "heading": "Dalaman Havalimanı'na dönüşünüzü planlayın",
        "paragraphs": [
          "Yolculuk süresi ve havayolunuzun belirttiği havalimanı giriş işlemleri için yeterli zaman ayırın. Dönüş alınış adresini ve saatini geliş bilgilerinizden ayrı doğrulayın."
        ]
      },
      {
        "heading": "Sıkça sorulan sorular",
        "faqs": [
          {
            "question": "Kalkan'a transfer ne kadar sürer?",
            "answer": "Trafik ve tam varış noktasına bağlı olarak yaklaşık 110 dakika ayırın."
          },
          {
            "question": "Dönüş transferi düzenleyebilir miyim?",
            "answer": "Evet. Rezervasyon formunda Gidiş-Dönüş'ü seçin ve dönüş alınış bilgilerinizi girin."
          }
        ]
      }
    ]
  },
  "/guides/dalaman-airport-to-marmaris": {
    "category": "Havalimanı transferleri ve yerel ulaşım",
    "cardDescription": "Tüm grubunuz için maliyetleri karşılaştırın, otobüsün yönünü kontrol edin ve otelinize veya yat limanınıza son ulaşım etabını planlayın.",
    "title": "Dalaman Havalimanı'ndan Marmaris'e: Otobüs, Taksi veya Özel Transfer",
    "description": "Dalaman Havalimanı'ndan Marmaris'e otobüs, taksi ve özel transferleri karşılaştırın. Yolculuk sürelerini, otobüs kalkışlarını ve otelinize ya da yat limanına ulaşımı kontrol edin.",
    "intro": "Trafiğe ve varış noktanıza göre Dalaman Havalimanı'ndan (DLM) Marmaris'e özel transferle yaklaşık 90–115 dakika ayırın. Otobüs sizi Marmaris Otogarı'na götürür. Karar vermeden önce biletlerin ve sonraki ulaşımın maliyetini tüm grubunuz için taksi veya özel araçla karşılaştırın.",
    "sections": [
      {
        "heading": "Yolculuğunuza hangi seçenek uygun?",
        "bullets": [
          "Tek başınıza hafif bagajla mı seyahat ediyorsunuz? Bir sonraki otobüsü ve indikten sonra konaklama yerine uzaklığınızı kontrol edin.",
          "Aile veya arkadaşlarınızla mı geliyorsunuz? Bir araç ücretini her yolcu için bilet ve otogardan otele ulaşım ücretiyle karşılaştırın.",
          "Geç saatte mi iniyorsunuz? Uçmadan önce son uygun kalkışı ve alınış noktasını kontrol edin. Pasaport kontrolü ve bagaj alımı için zaman ayırın."
        ]
      },
      {
        "heading": "Havaş veya MUTTAŞ otobüsüyle ulaşım",
        "paragraphs": [
          "Havaş ve MUTTAŞ Marmaris Otogarı'na hizmet verir. Havaş havalimanı otoparkından hareket eder. Seyahat tarihinize göre aşağıdaki işletmeci bağlantılarını kontrol edin.",
          "MUTTAŞ 48-26 hattı için “Dalaman Havalimanı → Marmaris Otogar” yönüne bakın. Havalimanı kalkışları uçuş varışlarına bağlıdır. “Marmaris Otogar → Dalaman Havalimanı” altındaki sabit saatler havalimanına dönüş içindir.",
          "MUTTAŞ özellikle iç hat varışlarından söz eder. Birleşik Krallık'tan uçuyorsanız buna güvenmeden önce otobüsün uluslararası varışınıza uygunluğunu doğrulayın. Otogardan sonraki yolculuk için konaklama adresinizi saklayın."
        ]
      },
      {
        "heading": "Dalaman Havalimanı'nda taksiye binmek",
        "paragraphs": [
          "Şoföre tam varış noktanızı gösterin ve ücretin nasıl hesaplandığını sorun. Yola çıkmadan önce tahmini toplamı, para birimini ve ödeme yöntemini kontrol edin. Bebek arabanız veya birden fazla büyük valiziniz varsa tüm yolcularla birlikte araca sığıp sığmayacağını doğrulayın."
        ]
      },
      {
        "heading": "Otelinize, villanıza veya yat limanınıza özel transfer rezervasyonu",
        "paragraphs": [
          "Marmaris transfer sayfası araç başına GBP fiyatlarını gösterir. Yolcu ve bagaj sınırlarını birlikte kontrol edin. Dört kişilik aile için dört uygun otobüs bileti ve otogardan ulaşımın toplamını aynı yolculuğa uygun tek aracın fiyatıyla karşılaştırın.",
          "Varış noktasını düzenlerken otelin tam adını veya villa adresini verin. Tekneye katılıyorsanız kiralama şirketinden yat limanı adını ve girişini öğrenin. Yanlış kapıdaki buluşma noktası bagajlarla uzun yürüyüşe neden olabilir."
        ]
      },
      {
        "heading": "Sıkça sorulan sorular",
        "faqs": [
          {
            "question": "Marmaris'e ulaşmak ne kadar sürer?",
            "answer": "Özel transferle karayolunda yaklaşık 90–115 dakika ayırın. Otobüsle yolculuk için havalimanı beklemesini, durakları ve otogardan sonraki ulaşımı da hesaba katın."
          },
          {
            "question": "Havalimanı otobüsü otelimde durur mu?",
            "answer": "Marmaris Otogarı'nda inmeyi planlayın. Daha önceki bir durağı kullanmak istiyorsanız seyahatten önce işletmeciye danışın."
          },
          {
            "question": "Fiyat kişi başına mı, araç başına mı?",
            "answer": "Otobüs biletleri yolcu başınadır. DalamanWay araç başına fiyat verir. Her teklifin aynı yönü ve ihtiyaç duyduğunuz ek hizmetleri kapsadığından emin olun."
          },
          {
            "question": "Marmaris Kalesi yakınındaki konaklama yerine araç ulaşabilir mi?",
            "answer": "Eski şehirde bazı sokaklarda araç erişimi kısıtlıdır. Ev sahibinizden erişilebilir en yakın bırakılma noktasını ve bagajınıza yardımcı olup olamayacağını öğrenin. Marmaris Müzesi ve liman çevresinde yürüyüş için aşağıdaki yerel rehberimize bakın."
          },
          {
            "question": "Uçuşum gece yarısından sonra inerse ne olacak?",
            "answer": "Uçuş onayınızdaki yerel varış tarihini kullanın. Alınış saatini, buluşma noktasını ve uçuş gecikirse kime ulaşacağınızı kontrol edin. Otobüs için bir sonraki kalkışı işletmeciyle doğrudan doğrulayın."
          },
          {
            "question": "Çocuklarla seyahat ederken neleri kontrol etmeliyim?",
            "answer": "Uygun çocuk koltuklarını, varsa ek ücreti ve katlanmış bebek arabası alanını sorun. Rezervasyondan önce bu bilgileri doğrulayın."
          }
        ]
      }
    ]
  },
  "/guides/dalyan-kaunos-iztuzu": {
    "category": "Nehir manzarası ve antik tarih",
    "cardDescription": "Kaunos, kaya mezarları ve koruma altındaki İztuzu kıyısıyla nehir manzarasını tanıyın.",
    "title": "Dalyan, Kaunos ve İztuzu: Nehir Manzarası ve Antik Tarihle Bir Gün",
    "description": "Dalyan'da nehri, Kaunos ören yerini, kaya mezarlarını ve İztuzu'nun koruma altındaki kıyısını kapsayan bir gün planlayın.",
    "intro": "Dalyan tek bir turistik noktadan çok bir bütün olarak anlaşılır: nehir, eski liman şehri, kaya mezarları ve koruma altındaki plaj aynı hikâyenin parçalarıdır. Bu rehber her durağı aceleyle tamamlanacak bir listeye dönüştürmeden düşünülmüş bir ziyaret sırası seçmenize yardımcı olur.",
    "sections": [
      {
        "heading": "Kaya mezarları manzarasıyla başlayın",
        "paragraphs": [
          "Kaunos kaya mezarları kayalıklara oyulmuştur ve Dalyan'dan görülebilir. Türkiye Müzeleri bunları MÖ 4. yüzyıla tarihler ve Roma döneminde yeniden kullanıldıklarını belirtir. Ören yerine gitmeden önce nehir kıyısından görmek faydalı bir bağlam sağlar.",
          "Antik şehre yakından erişmek için resmî alan bilgilerini ve güncel ulaşım yolunu kontrol edin. Nehir geçişinin, alan erişiminin veya açılış düzeninin eski bir rehbere göre değişmediğini varsaymayın."
        ]
      },
      {
        "heading": "Kaunos'u bütün bir ören yeri olarak keşfedin",
        "paragraphs": [
          "Kaunos bir zamanlar ticari açıdan önemli bir limandı. Zamanla biriken tortu kıyı çizgisini değiştirdi ve şehir liman işlevini yitirdi. Kalıntılar arasında surlar, tiyatro, bazilika, hamam ve tapınak izleri vardır; sadece mezarlara değil bütün yerleşime bakmak ziyaretin değerini artırır.",
          "Alan yüksekçe bölümler içerir. Rahat ayakkabı giyin, su taşıyın ve gitmeden önce güncel ziyaretçi rehberini kontrol edin."
        ]
      },
      {
        "heading": "Kıyıya da zaman ayırın",
        "paragraphs": [
          "İztuzu koruma altındaki bir kıyıdır ve caretta caretta deniz kaplumbağalarının önemli yaşam alanıdır. Bunu bir doğa ziyareti olarak düşünün: yerel koruma uyarılarına ve mevsimsel kısıtlamalara uyun, hayvanları ve yuvalama alanlarını rahatsız etmeyin.",
          "Her olası durağı aynı güne sığdırmak zorunda değilsiniz. Grup yorgunsa veya hava sıcaksa sakin bir nehir ve ören yeri ziyareti plajı eklemekten daha keyifli olabilir."
        ]
      },
      {
        "heading": "Sıkça sorulan sorular",
        "faqs": [
          {
            "question": "Kaunos kaya mezarlarını Dalyan'dan görebilir miyim?",
            "answer": "Türkiye Müzeleri kaya mezarlarının Dalyan'dan görülebildiğini belirtir. Ören yerine erişim için güncel resmî ziyaretçi bilgilerini kontrol edin."
          },
          {
            "question": "Kaunos'un hikâyesi nedir?",
            "answer": "Bir zamanlar önemli bir liman şehriydi; tortu birikimiyle kıyı çizgisi değişti. Alanda farklı dönemlerin kalıntıları bulunur."
          },
          {
            "question": "İztuzu sadece sıradan bir plaj mı?",
            "answer": "Aynı zamanda caretta carettalarla ilişkili koruma altındaki bir alandır. Ziyaret sırasında yerel güncel koruma kurallarına ve mevsimsel uyarılara uyun."
          }
        ]
      }
    ]
  },
  "/guides/kayakoy-oludeniz-day-plan": {
    "category": "Kültürel miras ve kıyı",
    "cardDescription": "Kayaköy'ün sakin yamaç yerleşimini Ölüdeniz'in lagün manzarasıyla birleştirin.",
    "title": "Kayaköy ve Ölüdeniz: Fethiye'den Kültürel Miras ve Kıyı Gezisi",
    "description": "Kayaköy'ün yamaçtaki mirasını Ölüdeniz'in lagünü ve kıyı manzarasıyla birleştiren bir gün planlayın.",
    "intro": "Fethiye'nin çok farklı iki manzarası için bir gün: Kayaköy'ün taş yerleşimi ve Ölüdeniz'in mavi-yeşil lagünü. GoTürkiye de Fethiye'den Ölüdeniz'e giderken Kayaköy ziyaretini önerir; bu ikili tüm günü tek yerde geçirmek yerine doğal bir alternatiftir.",
    "sections": [
      {
        "heading": "Günün sakin bölümünü Kayaköy'e ayırın",
        "paragraphs": [
          "Kayaköy tarih katmanlarına sahip yamaçtaki bir arkeolojik yerleşimdir. Türkiye Müzeleri şapeller, kiliseler, okul ve diğer kalıntılar arasında yüzlerce iki katlı ev olduğunu belirtir. Çevre, tek bir yapı kadar önemlidir; evlerin yamacı nasıl izlediğini fark etmeye zaman ayırın.",
          "Rahat ayakkabı giyin ve korunan alanda izin verilen yollardan ayrılmayın. Zemin engebeli ve açık olabilir; su getirin ve seyahatten önce güncel açılış bilgilerini kontrol edin."
        ]
      },
      {
        "heading": "Sonra Ölüdeniz'de atmosferi değiştirin",
        "paragraphs": [
          "Taş sokaklar ve yamaç manzaralarından sonra gününüzü Ölüdeniz'de sürdürün. En bilinen özelliği plajın yanındaki korunan doğal lagündür; çamlarla kaplı yamaçlar, parlak su ve açık kıyı Kayaköy'den bambaşka bir his verir.",
          "Öğleden sonra için bir öncelik seçin: yüzmek, kıyıda vakit geçirmek veya manzaranın tadını çıkarmak. Erişim kuralları, plaj koşulları ve etkinliklerin uygunluğu değişebilir; her alanın veya etkinliğin açık olduğunu varsaymak yerine güncel yerel bilgileri kontrol edin."
        ]
      },
      {
        "heading": "İkili geziyi dengeli planlayın",
        "bullets": [
          "Grubunuz dinç ve alanı gezmek rahatken Kayaköy'den başlayın.",
          "Ölüdeniz'e devam etmeden önce acele etmeden bir mola verin; iki yer hızlı fotoğraf durakları değil, farklı deneyimlerdir.",
          "Tarihi yapılar arasında mı yoksa su kenarında mı daha çok zaman geçirmek istediğinize önceden karar verin. Bu seçim bir güne fazla şey sığdırmaya çalışmayı önler.",
          "Grubunuzda çocuklar, ileri yaştaki yolcular veya engebeli zeminde zorlanan biri varsa Kayaköy ziyaretini uyarlayın ve gününüzü esnek tutun."
        ]
      },
      {
        "heading": "Sıkça sorulan sorular",
        "faqs": [
          {
            "question": "Kayaköy ve Ölüdeniz aynı gün ziyaret edilebilir mi?",
            "answer": "Fethiye'den doğal bir ikili oluştururlar. GoTürkiye'nin resmî destinasyon sayfası Fethiye'den Ölüdeniz'e giderken Kayaköy ziyaretinden bahseder. Grubunuzun temposuna ve güncel alan koşullarına göre planlayın."
          },
          {
            "question": "Kayaköy'de beni ne bekliyor?",
            "answer": "Tarihi evler ve dini yapılar bulunan yamaçtaki bir arkeolojik alandır. Engebeli açık hava yollarına hazırlıklı olun ve güncel açılış bilgilerini kontrol edin."
          },
          {
            "question": "Ölüdeniz'in ayırt edici özelliği nedir?",
            "answer": "GoTürkiye, burayı korunan doğal lagünü ve kıyı manzarasıyla tanınan bir tatil bölgesi olarak tanımlar."
          }
        ]
      }
    ]
  },
  "/guides/marmaris-beyond-the-beach": {
    "category": "Yerel yaşam ve sakin köşeler",
    "cardDescription": "Plajın ötesinde sakin bir Marmaris günü: sabah pazarı alışkanlıkları, gölgeli sokaklar ve sahilde gün batımı.",
    "title": "Plajın Ötesinde Marmaris: Yerel Lezzetler ve Deniz Manzarasıyla Sakin Bir Gün",
    "description": "Marmaris'in otel şeridinin ötesini esnek, yerel bir günle keşfedin: kahvaltı, eski şehir sokakları, yöresel lezzetler ve deniz kenarında akşam.",
    "intro": "Marmaris'te unutulmaz bir gün için dolu bir gezi programı gerekmez. Sakin başlayın, eski limanın çevresindeki sokakları keşfedin, yöresel bir lezzet deneyin ve günün en güzel ışığını sahile saklayın. Bu, gizli yerler veya sabit açılış saatleri vadetmeyen, pratik ve acele etmeden gezilecek bir rotadır.",
    "sections": [
      {
        "heading": "Güne bir programla değil, Türk kahvaltısıyla başlayın",
        "paragraphs": [
          "En kalabalık sahil şeridinin dışında bir kafe seçin ve kendi temponuzda tadını çıkarabileceğiniz bir kahvaltı söyleyin. Domates, salatalık, zeytin, peynir ve taze ekmek tanıdık lezzetlerdir; menü kafeye ve mevsime göre değişir.",
          "Uçuş sonrasında vardığınızda her saati doldurma isteğine kapılmayın. Sakin bir kahvaltı ve kısa yürüyüş, doğrudan geziye koşmaktan daha iyi bir Marmaris başlangıcı olabilir."
        ]
      },
      {
        "heading": "Kale ve liman arasında şehri keşfedin",
        "paragraphs": [
          "Marmaris Kalesi çevresindeki tarihi mahalleye yürüyün. Dar sokaklar ve eski liman, uzun tatil promenadından farklı bir atmosfer sunar. Rotayı esnek tutun: kale çevresinde yokuş ve basamaklar, sahilde ise daha kolay bir alternatif vardır.",
          "Boyalı kapılar, taş işçiliği ve körfezdeki teknelerin değişen manzarası gibi küçük ayrıntıları fark edin. Keyif, mümkün olduğu kadar çok durağı tamamlamakta değil, yürüyüşün kendisindedir."
        ]
      },
      {
        "heading": "Öğle yemeğinde Ege sofrasına yer verin",
        "bullets": [
          "Yalnızca tanıdık uluslararası menülere yönelmek yerine mevsim sebzelerini, zeytinyağlıları ve yerel otları sorun.",
          "Deniz ürünü tercih ediyorsanız siparişten önce günün balığını ve fiyatını öğrenin; bulunabilirlik değişir.",
          "Sıcak havada yanınızda su bulundurun, uzun sahil yürüyüşünü günün daha serin bölümüne bırakın."
        ]
      },
      {
        "heading": "Akşamı denize saklayın",
        "paragraphs": [
          "Işık yumuşadığında limana veya sahilin rahat bir bölümüne dönün. Bir içecekle oturun, tekneleri izleyin ve hareketli öğleden sonranın sakin akşama dönüşmesinin tadını çıkarın.",
          "Çocuklarla, ileri yaştaki yakınlarınızla veya ağır bagajla mı seyahat ediyorsunuz? Önce havalimanı karşılaması ve otele ulaşımı düzenleyin; sonra yürüyüşü grubunuzun gücüne ve hareket kabiliyetine göre planlayın."
        ]
      },
      {
        "heading": "Gitmeden önce sorular",
        "faqs": [
          {
            "question": "Tekne turu olmadan Marmaris'in tadını çıkarabilir miyim?",
            "answer": "Evet. Eski şehir sokakları, liman ve sahil, bir gezi satın almadan da dolu dolu bir gün sağlayabilir."
          },
          {
            "question": "Eski şehirde yürümek kolay mı?",
            "answer": "Kale çevresinde bazı sokaklar dik veya engebelidir. Daha hafif bir yürüyüş için sahil genellikle daha rahat bir seçenektir."
          },
          {
            "question": "Sahil yürüyüşünü ne zaman planlamalıyım?",
            "answer": "Sıcak havalarda erken sabah veya öğleden sonranın ilerleyen saatleri günün en sıcak bölümünden genellikle daha rahattır."
          }
        ]
      }
    ]
  }
}

export const turkishGuideUi = {
  home: 'Ana sayfa', breadcrumb: 'Sayfa yolu', guides: 'Seyahat rehberleri', region: 'Dalaman ve Turkuaz Sahil',
  indexTitle: 'Turkuaz Sahil tatiliniz için seyahat rehberleri', indexIntro: 'Tarih, sahil ve yöresel yaşam hakkında özgün fikirler. Keşfetmek istediğiniz yeri seçin, sonra özel havalimanı transferinizi seyahatinize göre planlayın.',
  explore: 'Bu rehberi keşfet', ready: 'Keşfetmeye hazır mısınız?', readyIntro: 'Özel Dalaman Havalimanı transferi talep edin; seyahatinizin varış noktasını, uçuş ve grup bilgilerini paylaşın.', pickup: 'Transferinizi planlayın',
  updated: 'Güncellendi:', checkLocal: 'Ziyaret öncesinde güncel açılış bilgilerini ve yerel duyuruları kontrol edin.', moreTime: 'Tatil planlarınıza daha fazla zaman ayırın:', moreTimeIntro: 'Özel Dalaman Havalimanı transferinizi ayarlayın ve ilk gününüzü görmek istediğiniz yerlere göre planlayın.',
  privateTransfer: 'Özel transferleri inceleyin:', furtherReading: 'Ek kaynaklar', related: 'İlgili sayfalar', allGuides:'Tüm seyahat rehberlerini keşfet', transferDetails: 'transfer ayrıntıları', compareVehicles: 'Özel araçları karşılaştırın',
} as const

// Source URLs and publication dates remain on the original articles.
type GuideSourceLabel = (typeof travelGuides)[number]['sources'][number]['label']
export const turkishGuideSources: Record<GuideSourceLabel, string> = {
  'GoTürkiye: Marmaris': 'GoTürkiye – Marmaris',
  'Turkish Museums: Marmaris Castle and Museum': 'Türkiye Müzeleri – Marmaris Kalesi ve Müzesi',
  'Dalaman Airport public transport and pick-up points': 'Dalaman Havalimanı toplu taşıma ve yolcu alma noktaları',
  'MUTTAŞ route 48-26 and stops (in Turkish)': 'MUTTAŞ 48-26 hattı ve durakları',
  'MUTTAŞ fares (in Turkish)': 'MUTTAŞ ücret tarifeleri',
  'Havaş bus services by date': 'Tarihe göre Havaş otobüs seferleri',
  'Dalaman Airport taxi information': 'Dalaman Havalimanı taksi bilgileri',
  'Marmaris beyond the beach, from the old town to the waterfront': 'Plajın ötesinde Marmaris – Eski kentten sahile',
  'Dalaman Airport: Public transport': 'Dalaman Havalimanı – Toplu taşıma',
  'MUTTAŞ: Current fares': 'MUTTAŞ – Güncel ücretler',
  'GoTürkiye: Telmessos and the Amyntas Tomb': 'GoTürkiye – Telmessos ve Amintas Kaya Mezarı',
  'Turkish Museums: Amyntas Rock Tomb': 'Türkiye Müzeleri – Amintas Kaya Mezarı',
  'Fethiye Chamber of Commerce: town overview and Paspatur': 'Fethiye Ticaret ve Sanayi Odası – Fethiye ve Paspatur',
  'Dalaman to Kalkan and Kaş journey estimates': 'Dalaman’dan Kalkan ve Kaş’a tahmini yolculuk süreleri',
  'GoTürkiye: Ölüdeniz and the Kayaköy pairing': 'GoTürkiye – Ölüdeniz ve Kayaköy',
  'Turkish Museums: Kayaköy Archaeological Site': 'Türkiye Müzeleri – Kayaköy Ören Yeri',
  'GoTürkiye: Fethiye destination guide': 'GoTürkiye – Fethiye gezi rehberi',
  'Turkish Museums: Kaunos Archaeological Site': 'Türkiye Müzeleri – Kaunos Ören Yeri',
  'GoTürkiye: İztuzu Beach and Kaunos': 'GoTürkiye – İztuzu Plajı ve Kaunos',
  'GoTürkiye: The Caretta caretta season': 'GoTürkiye – Caretta caretta sezonu',
}

const guideMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const turkishMonth = new Intl.DateTimeFormat('tr-TR', { month: 'long', timeZone: 'UTC' })
export function turkishGuideDate(reviewed: string): string {
  const [day, month, year] = reviewed.split(' ')
  const index = guideMonths.indexOf(month)
  if (index < 0 || !year) return reviewed
  return `${day} ${turkishMonth.format(Date.UTC(2000, index, 1))} ${year}`
}
