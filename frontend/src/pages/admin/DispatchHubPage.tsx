import { useAdminCopy } from '../../shared/localization/adminCopy'
export function DispatchHubPage() {
  const t = useAdminCopy()
  return (
    <section className="p-8 space-y-6">
      <div>
        <h1 className="font-title-lg text-title-lg text-on-surface">{t("Dispatch Hub")} </h1>
        <p className="text-on-surface-variant mt-1">{t("Assign drivers and monitor active transfer operations.")} </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-xl p-5">
          <h2 className="font-title-md text-title-md mb-4">{t("Waiting Assignment")}</h2>
          <div className="space-y-3">
            <div className="p-4 rounded-lg bg-error/5 border border-error/20">
              <p className="font-bold">{t("Göcek Marina → DLM Airport")}</p>
              <p className="text-label-sm text-on-surface-variant">{t("Driver assignment required.")} </p>
            </div>
            <div className="p-4 rounded-lg bg-error/5 border border-error/20">
              <p className="font-bold">Dalaman → Marmaris</p>
              <p className="text-label-sm text-on-surface-variant">{t("Vehicle confirmation required.")} </p>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-5">
          <h2 className="font-title-md text-title-md mb-4">{t("Drivers On Duty")}</h2>
          <div className="space-y-3">
            {['Mehmet T.', 'Burak Y.', 'Can K.'].map((driver) => (
              <div
                className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low"
                key={driver}
              >
                <span>{driver}</span>
                <span className="text-status-closed text-label-sm font-bold">{t("Available")} </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
