import { useMemo, useState } from 'react'
import { EQUIPMENT_LABEL, type Family, type Movement } from '../lib/types'
import Sheet from './Sheet'

/** Choix en deux temps : on filtre par famille, puis on prend le mouvement. */
export default function MovementPicker({
  families,
  movements,
  onPick,
  onClose
}: {
  families: Family[]
  movements: Movement[]
  onPick: (m: Movement) => void
  onClose: () => void
}) {
  const [familyId, setFamilyId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return movements
      .filter((m) => !m.deleted && (!familyId || m.familyId === familyId) && (!q || m.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [movements, familyId, query])

  const famName = (id: string) => families.find((f) => f.id === id)?.name ?? ''
  const chip = (active: boolean) =>
    `h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
      active ? 'border-sky-400 bg-sky-400/20 text-sky-200' : 'border-slate-700 text-slate-400'
    }`

  return (
    <Sheet title="Choisir un mouvement" onClose={onClose}>
      <div className="sticky top-0 space-y-3 border-b border-slate-800 bg-slate-900 px-4 py-3">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          <button className={chip(familyId === null)} onClick={() => setFamilyId(null)}>
            Toutes
          </button>
          {families
            .filter((f) => !f.deleted)
            .map((f) => (
              <button key={f.id} className={chip(familyId === f.id)} onClick={() => setFamilyId(f.id)}>
                {f.name}
              </button>
            ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher"
          className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 outline-none focus:border-sky-400"
        />
      </div>
      <ul className="space-y-2 px-4 py-3">
        {list.map((m) => (
          <li key={m.id}>
            <button
              onClick={() => onPick(m)}
              className="w-full rounded-xl border border-slate-800 bg-slate-800/50 px-4 py-3 text-left active:bg-slate-800"
            >
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-slate-500">
                {famName(m.familyId)} · {m.equipments.map((e) => EQUIPMENT_LABEL[e]).join(', ')}
              </div>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="py-8 text-center text-slate-500">Aucun mouvement.</li>}
      </ul>
    </Sheet>
  )
}
