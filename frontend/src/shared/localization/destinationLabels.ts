// Display text only. Never pass these labels to a fare lookup or booking API.
export const turkishDestinationLabels = new Map<string, string>([
  ["Marmaris(Any Hotel)","Marmaris (Herhangi bir otel)"],
  ["Icmeler(Any Hotel)","İçmeler (Herhangi bir otel)"],
  ["Netsel Marina","Netsel Marina"],
  ["Albatros Marina","Albatros Marina"],
  ["Yacht Marina","Yacht Marina"],
  ["Cook's Club Adakoy&Adakoy Marina","Cook's Club Adaköy & Adaköy Marina"],
  ["Turunc","Turunç"],
  ["D Maris Bay","D Maris Bay"],
  ["Sarigerme","Sarıgerme"],
  ["Gocek","Göcek"],
  ["Dalyan","Dalyan"],
  ["Fethiye City Center(Any Hotel)","Fethiye Şehir Merkezi (Herhangi bir otel)"],
  ["Fethiye Liberty Fabay , Liberty Signa","Fethiye Liberty Fabay, Liberty Signa"],
  ["Fethiye Sensatori Barut Akra, XO Arnna","Fethiye Sensatori Barut Akra, XO Arnna"],
  ["Oludeniz(Any Hotel)","Ölüdeniz (Herhangi bir otel)"],
  ["Kalkan","Kalkan"],
  ["Kas","Kaş"],
  ["Akyaka","Akyaka"],
  ["Datça","Datça"],
  ["Bozburun / Sogut","Bozburun / Söğüt"],
  ["Selimiye","Selimiye"],
  ["Angels Marmaris Hotel","Angels Marmaris Hotel"],
  ["Fethiye Kayakoy","Fethiye Kayaköy"],
  ["Kabak","Kabak"],
  ["Faralya","Faralya"],
  ["Bozburun","Bozburun"],
  ["Sogut","Söğüt"],
  ["Marmaris Cruise Port","Marmaris Kruvaziyer Limanı"],
  ["Turunc Kumlubuk","Turunç Kumlubük"],
  ["Orhaniye","Orhaniye"],
  ["Marmaris Hisaronu","Marmaris Hisarönü"],
  ["Antalya City Center","Antalya Şehir Merkezi"],
  ["Lara","Lara"],
  ["Belek","Belek"],
  ["Side","Side"],
  ["Kemer","Kemer"],
  ["Kundu","Kundu"],
  ["Manavgat","Manavgat"],
  ["Muratpasa","Muratpaşa"],
  ["Alanya","Alanya"],
  ["Avsallar","Avsallar"],
  ["Konyaalti","Konyaaltı"],
  ["Mahmutlar","Mahmutlar"],
  ["Akyarlar","Akyarlar"],
  ["Bitez","Bitez"],
  ["Gulluk","Güllük"],
  ["Gumbet","Gümbet"],
  ["Gundogan","Gündoğan"],
  ["Güvercinlik","Güvercinlik"],
  ["Kaynar","Kaynar"],
  ["Konacik","Konacık"],
  ["Torba","Torba"],
  ["Turgutreis","Turgutreis"],
  ["Turkbuku","Türkbükü"],
  ["Yalikavak","Yalıkavak"],
  ["Yaliciftlik","Yalıçiftlik"],
  ["Oren","Ören"],
  ["Kusadasi","Kuşadası"],
  ["Didim","Didim"],
  ["Dalaman Airport", "Dalaman Havalimanı"],
])
export const turkishDestinationGroupLabels = new Map<string, string>([
  ["MARMARIS DESTINATIONS","MARMARİS BÖLGESİ"],
  ["FETHIYE DESTINATIONS","FETHİYE BÖLGESİ"],
  ["DALAMAN & ORTACA DESTINATIONS","DALAMAN VE ORTACA BÖLGESİ"],
  ["GOCEK DESTINATIONS","GÖCEK BÖLGESİ"],
  ["KAS & KALKAN DESTINATIONS","KAŞ VE KALKAN BÖLGESİ"],
  ["MUGLA & DATCA DESTINATIONS","MUĞLA VE DATÇA BÖLGESİ"],
  ["BODRUM & MILAS DESTINATIONS","BODRUM VE MİLAS BÖLGESİ"],
  ["ANTALYA DESTINATIONS","ANTALYA BÖLGESİ"],
  ["AYDIN DESTINATIONS","AYDIN BÖLGESİ"],
])
export function destinationLabel(value: string, language: string) {
  if (language === 'lt') {
    if (value === 'Dalaman Airport') return 'Dalamano oro uostas'
    if (value === 'Marmaris Cruise Port') return 'Marmario kruizinių laivų uostas'
    return value.replace('City Center', 'centras').replace(/\s*\(Any Hotel\)/, ' (bet kuris viešbutis)')
  }
  return language === 'tr' ? turkishDestinationLabels.get(value) ?? value : value
}
export function destinationGroupLabel(value: string, language: string) {
  if (language === 'lt') return value.replace(/ DESTINATIONS$/, ' – KRYPTYS')
  return language === 'tr' ? turkishDestinationGroupLabels.get(value) ?? value : value
}
