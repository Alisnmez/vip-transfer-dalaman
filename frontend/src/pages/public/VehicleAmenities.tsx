import { complimentaryDrinks } from '../../features/vehicle-type/fleetCatalogue'
import { useLanguage } from '../../shared/localization/language'

const included = {
  en: 'Included in the fare',
  tr: 'Fiyata dahil',
  de: 'Im Preis enthalten',
  ru: 'Включено в стоимость',
  lt: 'Įskaičiuota į kainą',
} as const

const confirmedAmenities = {
  tr: ['Ücretsiz Wi-Fi', 'Klima', 'USB şarj', null, 'TV ve eğlence', 'Deri koltuklar', 'Talep üzerine çocuk koltuğu'],
  en: ['Free Wi-Fi', 'Air conditioning', 'USB charging', null, 'TV & entertainment', 'Leather seating', 'Child seats on request'],
  de: ['Kostenloses WLAN', 'Klimaanlage', 'USB-Lademöglichkeit', null, 'TV & Unterhaltung', 'Ledersitze', 'Kindersitze auf Anfrage'],
  ru: ['Бесплатный Wi-Fi', 'Кондиционер', 'USB-зарядка', null, 'ТВ и развлечения', 'Кожаные сиденья', 'Детские кресла по запросу'],
  lt: ["Nemokamas belaidis internetas", "Oro kondicionierius", "USB įkrovimas", null, "Televizija ir pramogos", "Odinės sėdynės", "Vaikiškos kėdutės pagal pageidavimą"],
} as const

const amenityIcons = ['wifi', 'ac_unit', 'usb', 'water_drop', 'tv', 'airline_seat_recline_extra', 'child_care'] as const

export function VehicleAmenities({ vehicle, booking = false }: {
  vehicle: { includesDrinks: boolean }
  booking?: boolean
}) {
  const { language } = useLanguage()
  const refreshments = complimentaryDrinks(vehicle, language)
  const items = confirmedAmenities[language].map((label, index) => {
    const amenity = label ?? (booking ? null : refreshments)
    if (!amenity) return null
    if (!booking) {
      return (
        <li className="flex items-center gap-2" key={amenity}>
          <span aria-hidden="true" className="material-symbols-outlined text-lg text-secondary">{amenityIcons[index]}</span>
          <span>{amenity}</span>
        </li>
      )
    }
    return (
      <span data-vehicle-feature key={amenity} className="flex min-w-0 items-start gap-1.5">
        <span aria-hidden="true" className="material-symbols-outlined w-4 shrink-0 overflow-hidden text-base leading-5 text-secondary">{amenityIcons[index]}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{amenity}</span>
      </span>
    )
  })
  if (!booking) {
    return <ul className="grid grid-cols-1 gap-2 text-sm text-on-surface-variant sm:grid-cols-2">{items}</ul>
  }
  return (
    <span data-booking-amenities className="mb-3 block w-full border-t border-slate-200 pt-2 text-xs leading-5 text-slate-700">
      <span className="mb-1.5 block font-semibold text-admin-primary">{included[language]}</span>
      <span className="grid grid-cols-2 gap-x-2 gap-y-1.5">{items}</span>
      {refreshments && (
        <span className="mt-2 flex items-center gap-1.5 rounded-lg bg-teal-50 px-2 py-1 font-semibold text-teal-800">
          <span aria-hidden="true" className="material-symbols-outlined w-4 shrink-0 overflow-hidden text-base">water_drop</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{refreshments}</span>
        </span>
      )}
    </span>
  )
}
