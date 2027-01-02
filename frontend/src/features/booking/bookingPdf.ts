import { vehicleLabel } from './bookingVehicles.ts'
import { adminBookingStatusLabel, bookingStatusMessage } from './formatters.ts'
import { destinationLabel } from '../../shared/localization/destinationLabels.ts'
import { turkishBookingCopy } from '../../shared/localization/turkishBookingCopy.ts'
import type { Language } from '../../shared/localization/language'
import type { PublicBookingView } from './types'

// Helvetica's Turkish glyph names at their Windows-1254 byte positions. Octal
// escapes keep stream lengths and cross-reference offsets byte-accurate.
const glyphs = new Map([
  ['Ğ', 208], ['İ', 221], ['Ş', 222], ['ğ', 240], ['ı', 253], ['ş', 254],
  ['–', 150], ['—', 151], ['’', 146], ['…', 133], ['€', 128],
])
const encoding = '/Encoding << /BaseEncoding /WinAnsiEncoding /Differences [208 /Gbreve 221 /Idotaccent /Scedilla 240 /gbreve 253 /dotlessi /scedilla] >>'

function pdfText(text: string) {
  return Array.from(text, char => {
    const code = char.charCodeAt(0)
    if (code >= 32 && code <= 126) return /[\\()]/.test(char) ? '\\' + char : char
    // Do not display unrelated Latin-1 characters as Turkish letters.
    const byte = glyphs.get(char) ?? (code >= 160 && code <= 255 && !'ÐÝÞðýþ'.includes(char) ? code : null)
    return byte == null ? '?' : '\\' + byte.toString(8).padStart(3, '0')
  }).join('')
}

// Wrap before escaping so a long address never cuts a PDF escape or loses its end.
function wrapRow(row: string) {
  let remaining = row.normalize('NFC').replace(/\s+/gu, ' ').trim()
  const lines: string[] = []
  while (remaining) {
    let width = 0
    let end = 0
    for (const char of remaining) {
      // Conservative upper bounds for Helvetica at 10 pt, with 45 pt margins.
      width += /[a-zçğıöşü0-9 ]/u.test(char) && !'mw'.includes(char) ? 6 : 10.2
      if (width > 500) break
      end += char.length
    }
    const space = remaining.lastIndexOf(' ', end)
    if (end < remaining.length && space > 0) end = space
    lines.push(remaining.slice(0, end))
    remaining = remaining.slice(end).trimStart()
  }
  return lines.length ? lines : ['']
}

/** Offline booking summary. No font downloads or customer data uploads. */
export function bookingPdfBytes(booking: PublicBookingView, language: Language = 'en'): Uint8Array {
  const tr = language === 'tr'
  const copy = (en: string, turkish: string) => tr ? turkish : en
  const localTime = (value: string) => tr
    ? value.replace(/^(\d{4})-(\d{2})-(\d{2})T/, '$3.$2.$1 ')
    : value.replace('T', ' ')
  const status = adminBookingStatusLabel(booking.status)
  const message = bookingStatusMessage(booking.status)
  const trip = booking.tripType === 'round-trip' ? 'Gidiş dönüş'
    : !booking.tripType || booking.tripType === 'one-way' ? 'Tek yön' : 'Belirtilmedi'
  const fare = booking.price == null ? copy('To be confirmed', 'Henüz kesinleşmedi')
    : tr ? booking.price.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' GBP'
    : 'GBP ' + booking.price.toFixed(2)
  const rows = [
    copy('DALAMANWAY - PRIVATE AIRPORT TRANSFERS', 'DALAMANWAY - ÖZEL HAVALİMANI TRANSFERLERİ'),
    copy('BOOKING SUMMARY - NOT A PAYMENT RECEIPT', 'REZERVASYON ÖZETİ - ÖDEME MAKBUZU DEĞİLDİR'),
    '',
    copy('Reference: ', 'Rezervasyon kodu: ') + booking.reference,
    copy('Status: ' + status, 'Durum: ' + (turkishBookingCopy.get(status) ?? 'Belirtilmedi')),
    copy('Passenger: ', 'Yolcu: ') + booking.customerName,
    copy('Passengers: ', 'Yolcu sayısı: ') + booking.passengerCount,
    copy('Pickup: ', 'Alış noktası: ') + destinationLabel(booking.pickUpLocation, language),
    copy('Destination: ', 'Varış noktası: ') + destinationLabel(booking.dropOffLocation, language),
    copy('Pickup date/time (Turkey): ', 'Alış tarihi ve saati (Türkiye saati): ') + localTime(booking.transferDateTime),
    ...(booking.returnDateTime ? [copy('Return date/time (Turkey): ', 'Dönüş tarihi ve saati (Türkiye saati): ') + localTime(booking.returnDateTime)] : []),
    copy('Vehicle: ', 'Araç: ') + (booking.vehicleId ? vehicleLabel(booking.vehicleId).replaceAll('–', '-') : copy('To be assigned', 'Henüz atanmadı')),
    copy('Trip: ' + (booking.tripType || 'One way'), 'Yolculuk türü: ' + trip),
    copy('Price: ', 'Ücret: ') + fare,
    ...(booking.flightNumber ? [copy('Flight: ', 'Uçuş numarası: ') + booking.flightNumber] : []),
    ...(booking.hotelName ? [copy('Hotel: ', 'Otel: ') + booking.hotelName] : []),
    ...(booking.transferAddress ? [copy('Transfer address: ', 'Transfer adresi: ') + booking.transferAddress] : []),
    '',
    copy(message, turkishBookingCopy.get(message) ?? 'Rezervasyon durumu belirtilmedi.'),
    copy('Changes and cancellations require written confirmation.', 'Değişiklik ve iptal talepleri yazılı onay gerektirir.'),
    'dalamanway.com',
  ]
  const lines = rows.flatMap(wrapRow)
  const perPage = 33
  const pageCount = Math.ceil(lines.length / perPage)
  const kids = Array.from({ length: pageCount }, (_, i) => `${4 + i * 2} 0 R`)
  const objects = [
    `<< /Type /Catalog /Lang (${tr ? 'tr-TR' : 'en-GB'}) /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageCount} >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica ${encoding} >>`,
  ]
  for (let start = 0; start < lines.length; start += perPage) {
    const commands = lines.slice(start, start + perPage).map((line, index) =>
      `BT /F1 ${start + index < 2 ? 13 : 10} Tf 45 ${795 - index * 23} Td (${pdfText(line)}) Tj ET`
    ).join('\n')
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`,
    )
  }
  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`
  }
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets.slice(1)) pdf += String(offset).padStart(10, '0') + ' 00000 n \n'
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(pdf)
}

export function downloadBookingPdf(booking: PublicBookingView, language: Language = 'en') {
  const bytes = bookingPdfBytes(booking, language)
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = `DalamanWay-Booking-${booking.reference}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
