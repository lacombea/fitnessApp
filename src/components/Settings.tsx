import { useRef, useState } from 'react'
import { exportAll, importAll } from '../lib/db'
import MovementsScreen from '../screens/MovementsScreen'
import Sheet from './Sheet'
import SyncPanel from './SyncPanel'
import VariablesSheet from './VariablesSheet'

export default function Settings({ onClose }: { onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [panel, setPanel] = useState<'movements' | 'variables' | null>(null)

  async function doExport() {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sauvegarde-seances-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Sauvegarde téléchargée.')
  }

  async function doImport(file: File) {
    try {
      const r = await importAll(JSON.parse(await file.text()))
      setMsg(`Importé : ${r.sessions} séance(s), ${r.workouts} séance(s) réalisée(s), ${r.movements} mouvement(s), ${r.families} famille(s), ${r.variables} référence(s) mis à jour.`)
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Import impossible.')
    }
  }

  const btn = 'h-12 w-full rounded-xl border border-slate-700 bg-slate-800 font-medium active:bg-slate-700'
  return (
    <Sheet title="Données" onClose={onClose}>
      <div className="space-y-4 px-4 py-5">
        <SyncPanel />
        <div className="space-y-2 pt-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Personnalisation</div>
          <button className={btn} onClick={() => setPanel('movements')}>
            Catalogue de mouvements et familles
          </button>
          <button className={btn} onClick={() => setPanel('variables')}>
            Références (poids de corps, allures…)
          </button>
        </div>
        <div className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Sauvegarde</div>
        <p className="text-sm text-slate-400">
          Une sauvegarde de secours en fichier, indépendante de la synchronisation : utile avant de changer
          d'appareil ou de vider les données du navigateur.
        </p>
        <button className={btn} onClick={doExport}>
          Exporter une sauvegarde
        </button>
        <button className={btn} onClick={() => fileRef.current?.click()}>
          Importer une sauvegarde
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) doImport(f)
            e.target.value = ''
          }}
        />
        {msg && <p className="rounded-lg bg-slate-800 px-3 py-2 text-sm">{msg}</p>}
      </div>
      {panel === 'movements' && (
        <div className="fixed inset-0 z-40 bg-slate-900">
          <MovementsScreen onBack={() => setPanel(null)} />
        </div>
      )}
      {panel === 'variables' && <VariablesSheet onClose={() => setPanel(null)} />}
    </Sheet>
  )
}
