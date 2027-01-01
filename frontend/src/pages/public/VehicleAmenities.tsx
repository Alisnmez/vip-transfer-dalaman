import { complimentaryDrinks } from '../../features/vehicle-type/fleetCatalogue'
import { useLanguage } from '../../shared/localization/language'

const included = {
  en: 'Included with every vehicle',
  tr: 'Tüm araçlarda fiyata dahil',
  de: 'In jedem Fahrzeug inklusive',
  ru: 'В каждом автомобиле включено',
  lt: 'Visuose automobiliuose įskaičiuota',
} as const

const confirmedAmenities = {
  tr: ['Ücretsiz Wi-Fi', 'Klima', 'USB şarj', null, 'TV ve eğlence', 'Deri koltuklar', 'Talep üzerine çocuk koltuğu'],
  en: ['Free Wi-Fi', 'Air conditioning', 'USB charging', null, 'TV & entertainment', 'Leather seating', 'Child seats on request'],
  de: ['Kostenloses WLAN', 'Klimaanlage', 'USB-Lademöglichkeit', null, 'TV & Unterhaltung', 'Ledersitze', 'Kindersitze auf Anfrage'],
  ru: ['Бесплатный Wi-Fi', 'Кондиционер', 'USB-зарядка', null, 'ТВ и развлечения', 'Кожаные сиденья', 'Детские кресла по запросу'],
  lt: ["Nemokamas belaidis internetas", "Oro kondicionierius", "USB įkrovimas", null, "Televizija ir pramogos", "Odinės sėdynės", "Vaikiškos kėdutės pagal pageidavimą"],
} as const

const amenityIcons = ['wifi', 'ac_unit', 'usb', 'water_drop', 'tv', 'airline_seat_recline_extra', 'child_care'] as const

// In the booking comparison, list the common features once and put extras on each eligible card.
export function VehicleAmenities({ vehicle }: { vehicle?: { includesDrinks: boolean } }) {
  const { language } = useLanguage()
  const refreshments = vehicle && complimentaryDrinks(vehicle, language)
  const items = confirmedAmenities[language].map((label, index) => {
    const amenity = label ?? refreshments
    return amenity && (
      <li className="flex min-w-0 items-center gap-2" key={amenity}>
        <span aria-hidden="true" className="material-symbols-outlined w-5 shrink-0 overflow-hidden text-lg leading-5 text-secondary">{amenityIcons[index]}</span>
        <span className="min-w-0 [overflow-wrap:anywhere]">{amenity}</span>
      </li>
    )
  })
  if (vehicle) {
    return <ul className="grid grid-cols-1 gap-2 text-sm text-on-surface-variant sm:grid-cols-2">{items}</ul>
  }
  return (
    <div data-booking-amenities className="rounded-xl bg-slate-50 px-3 py-3 sm:px-4">
      <p className="mb-2 text-sm font-bold text-admin-primary">{included[language]}</p>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs leading-5 text-slate-700 sm:grid-cols-3 sm:text-[13px]">
        {items}
      </ul>
    </div>
  )
}
