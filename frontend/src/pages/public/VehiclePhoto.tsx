import { fleetCatalogue } from '../../features/vehicle-type/fleetCatalogue'
import imageVariants from '../../features/vehicle-type/imageVariants.json'
import { useState, type ReactNode } from 'react'
import { useLanguage } from '../../shared/localization/language'

const variants: Record<string, { src: string; width: number }[]> = imageVariants
function responsiveSources(src: string, width: number | undefined) {
  const candidates = variants[src]
  if (!width || !candidates?.length) return undefined
  return [...candidates.map(item => `${item.src} ${item.width}w`), `${src} ${width}w`].join(', ')
}

const photoCopy = {
  en: {
    interior: 'Interior',
    exterior: 'Exterior',
    showInterior: (name: string) => `Show ${name} interior`,
    showExterior: (name: string) => `Show ${name} exterior`,
    interiorAlt: (name: string) => `${name} interior`,
    exteriorAlt: (name: string) => `${name} exterior`,
  },
  de: {
    interior: 'Innenraum',
    exterior: 'Außenansicht',
    showInterior: (name: string) => `Innenraum von ${name} anzeigen`,
    showExterior: (name: string) => `Außenansicht von ${name} anzeigen`,
    interiorAlt: (name: string) => `${name} – Innenraum`,
    exteriorAlt: (name: string) => `${name} – Außenansicht`,
  },
  ru: {
    interior: 'Салон',
    exterior: 'Внешний вид',
    showInterior: (name: string) => `Показать салон ${name}`,
    showExterior: (name: string) => `Показать внешний вид ${name}`,
    interiorAlt: (name: string) => `${name} — салон`,
    exteriorAlt: (name: string) => `${name} — внешний вид`,
  },
  tr: {
    interior: "İç Mekân",
    exterior: "Dış Görünüm",
    showInterior: (name: string) => `${name} iç mekânını göster`,
    showExterior: (name: string) => `${name} dış görünümünü göster`,
    interiorAlt: (name: string) => `${name} iç mekânı`,
    exteriorAlt: (name: string) => `${name} dış görünümü`,
  },
  lt: {
    interior: "Salonas",
    exterior: "Išorė",
    showInterior: (name: string) => `Rodyti ${name} saloną`,
    showExterior: (name: string) => `Rodyti ${name} išorę`,
    interiorAlt: (name: string) => `${name} salonas`,
    exteriorAlt: (name: string) => `${name} išorė`,
  },
}

export type VehicleView = 'exterior' | 'interior'

export function VehicleViewSwitch({ view, onChange }: { view: VehicleView; onChange: (view: VehicleView) => void }) {
  const { language } = useLanguage()
  return (
    <div className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto" data-vehicle-views>
      {(['exterior', 'interior'] as const).map(side => (
        <button key={side} type="button" aria-controls="booking-vehicles" aria-pressed={view === side}
          onClick={() => onChange(side)}
          className={`min-h-11 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary sm:px-4 ${
            view === side ? 'bg-white text-admin-primary shadow-sm' : 'text-slate-600 hover:text-admin-primary'
          }`}>
          {photoCopy[language][side]}
        </button>
      ))}
    </div>
  )
}

// Keep preview state on the card. Hovering must never select a vehicle or reset the form.
export function BookingVehicleCard({ vehicleId, name, view, selected, onSelect, className, children }: {
  vehicleId: string
  name: string
  view: VehicleView
  selected: boolean
  onSelect: () => void
  className: string
  children: ReactNode
}) {
  const { language } = useLanguage()
  const copy = photoCopy[language]
  const vehicle = fleetCatalogue.find(item => item.bookingVehicleId === vehicleId)
  const [hovered, setHovered] = useState(false)
  const [exteriorFailed, setExteriorFailed] = useState(false)
  const [cabinUrl, setCabinUrl] = useState<string>()
  const [cabinFailed, setCabinFailed] = useState(false)
  const wantsCabin = (view === 'interior') !== hovered
  const showingCabin = wantsCabin && Boolean(cabinUrl) && !cabinFailed
  const sizes = 'auto, (max-width: 639px) 100vw, 360px'

  return (
    <button className={className} type="button" aria-pressed={selected} onClick={onSelect}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={() => setHovered(false)} onPointerCancel={() => setHovered(false)}>
      {vehicle && (
        <span data-booking-photo={showingCabin ? 'interior' : 'exterior'}
          className="relative block w-full shrink-0 overflow-hidden rounded-lg bg-slate-100"
          style={{ aspectRatio: vehicle.exteriorWidth + ' / ' + vehicle.exteriorHeight }}>
          {!exteriorFailed ? (
            <img src={vehicle.exteriorPhoto} srcSet={responsiveSources(vehicle.exteriorPhoto, vehicle.exteriorWidth)}
              sizes={sizes} width={vehicle.exteriorWidth} height={vehicle.exteriorHeight}
              loading="lazy" decoding="async" alt={copy.exteriorAlt(name)} aria-hidden={showingCabin}
              className="absolute inset-0 h-full w-full object-contain" onError={() => setExteriorFailed(true)} />
          ) : <span className="absolute inset-0 grid place-items-center text-sm text-slate-600">{name}</span>}
          {/* A loaded cabin fades over the exterior without moving the card or cutting off portrait photos. */}
          {vehicle.interiorPhoto && !cabinFailed && (wantsCabin || cabinUrl) && (
            <span aria-hidden={!showingCabin} className={`pointer-events-none absolute inset-0 overflow-hidden bg-slate-900 transition-opacity duration-200 motion-reduce:transition-none ${showingCabin ? 'opacity-100' : 'opacity-0'}`}>
              {cabinUrl && <span aria-hidden="true" className="absolute -inset-4 bg-cover bg-center opacity-60 blur-lg"
                style={{ backgroundImage: 'url("' + cabinUrl + '")' }} />}
              <img src={vehicle.interiorPhoto} srcSet={responsiveSources(vehicle.interiorPhoto, vehicle.interiorWidth)}
                sizes={sizes} width={vehicle.interiorWidth} height={vehicle.interiorHeight}
                loading="lazy" decoding="async" alt={copy.interiorAlt(name)} aria-hidden={!showingCabin}
                className="relative h-full w-full object-contain" onLoad={event => setCabinUrl(event.currentTarget.currentSrc)}
                onError={() => setCabinFailed(true)} />
            </span>
          )}
        </span>
      )}
      {children}
    </button>
  )
}

export function VehiclePhoto({ vehicleId, name, className = 'h-56', showToggle = true, exteriorOnly = false }: { vehicleId: string; name: string; className?: string; showToggle?: boolean; exteriorOnly?: boolean }) {
  const { language } = useLanguage()
  const copy = photoCopy[language]
  const [showInterior, setShowInterior] = useState(false)
  const [previewInterior, setPreviewInterior] = useState(false)
  const [interiorRequested, setInteriorRequested] = useState(false)
  const [exteriorFailed, setExteriorFailed] = useState(false)
  const [interiorFailed, setInteriorFailed] = useState(false)
  const vehicle = fleetCatalogue.find(item => item.bookingVehicleId === vehicleId)
  const exterior = vehicle?.exteriorPhoto
  const interior = exteriorOnly ? undefined : vehicle?.interiorPhoto
  const interiorVisible = Boolean(interior && !interiorFailed && (showInterior || previewInterior))
  return (
    <div className={`relative w-full overflow-hidden bg-slate-100 ${className}`}
      onPointerEnter={event => { if (interior && event.pointerType === 'mouse') { setInteriorRequested(true); setPreviewInterior(true) } }}
      onPointerLeave={() => setPreviewInterior(false)}>
      {exterior && !exteriorFailed ? (
        <img src={exterior} srcSet={responsiveSources(exterior, vehicle?.exteriorWidth)} sizes="auto, (max-width: 767px) 100vw, 50vw" width={vehicle?.exteriorWidth} height={vehicle?.exteriorHeight} alt={copy.exteriorAlt(name)} aria-hidden={interiorVisible} loading="lazy" decoding="async"
          onError={() => setExteriorFailed(true)} className="h-full w-full object-cover" />
      ) : <div className="flex h-full items-center justify-center text-sm text-slate-500">{name}</div>}
      {interior && !interiorFailed && interiorRequested && <img src={interior} srcSet={responsiveSources(interior, vehicle?.interiorWidth)} sizes="auto, (max-width: 767px) 100vw, 50vw" width={vehicle?.interiorWidth} height={vehicle?.interiorHeight} alt={copy.interiorAlt(name)} aria-hidden={!interiorVisible} loading="lazy" decoding="async"
        onError={() => setInteriorFailed(true)}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${interiorVisible ? 'opacity-100' : 'opacity-0'}`} />}
      {interior && !interiorFailed && showToggle && <button type="button" aria-label={showInterior ? copy.showExterior(name) : copy.showInterior(name)}
        aria-pressed={showInterior} onClick={() => { setInteriorRequested(true); setPreviewInterior(false); setShowInterior(value => !value) }}
        className="absolute bottom-2 right-2 rounded-md bg-black/70 px-3 py-2 text-xs font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
        {showInterior ? copy.exterior : copy.interior}
      </button>}
    </div>
  )
}
