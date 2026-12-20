import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, loadStarter } from '../lib/db'
import { useSyncStatus } from '../lib/useSync'
import { EQUIPMENT_LABEL, FIELD_META, type Movement } from '../lib/types'
import MovementForm from '../components/MovementForm'

type Editing = { movement?: Movement; familyId?: string } | null

export default function MovementsScreen({ onBack }: { onBack: () => void }) {
  const families = useLiveQuery(() => db.families.orderBy('order').filter((f) => !f.deleted).toArray(), [])
  const movements = useLiveQuery(() => db.movements.filter((m) => !m.deleted).toArray(), [])
  const sync = useSyncStatus()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Editing>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const groups = useMemo(() => {
    if (!families || !movements) return []
    const q = query.trim().toLowerCase()
    return families
      .map((f) => ({
        family: f,
        items: movements
          .filter((m) => m.familyId === f.id && (!q || m.name.toLowerCase().includes(q) || f.name.toLowerCase().includes(q)))
          .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      }))
      .filter((g) => g.items.length > 0 || !q)
  }, [families, movements, query])

  const toggleFamily = (id: string) =>
    setCollapsed((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const total = movements?.length ?? 0

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900/95 px-4 pb-3 pt-4 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <button onClick={onBack} aria-label="Retour" className="-ml-2 mr-1 h-11 w-11 rounded-full text-2xl text-slate-400 active:bg-slate-800">
            ‹
          </button>
          <div className="mr-auto">
            <h1 className="text-xl font-bold">Catalogue de mouvements</h1>
            <p className="text-xs text-slate-500">{total} mouvements · {families?.length ?? 0} familles</p>
          </div>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un mouvement ou une famille"
          className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 outline-none focus:border-sky-400"
        />
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-28 pt-3">
        {!families || !movements ? (
          <p className="py-10 text-center text-slate-500">Chargement…</p>
        ) : families.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-dashed border-slate-700 p-5 text-center">
            <p className="font-medium">Ton catalogue est vide.</p>
            {sync.loggedIn && sync.label !== 'in-sync' ? (
              <p className="text-sm text-slate-400">Synchronisation en cours : tes mouvements vont arriver.</p>
            ) : (
              <>
                <p className="text-sm text-slate-400">
                  {sync.loggedIn
                    ? 'Rien à récupérer depuis tes autres appareils. '
                    : 'Si tu as déjà un compte de synchro, connecte-toi d’abord depuis ⚙ pour récupérer tes mouvements. '}
                  Sinon, tu peux partir d’un catalogue d’exemple, modifiable librement.
                </p>
                <button
                  onClick={() => loadStarter()}
                  className="h-12 w-full rounded-xl bg-sky-500 font-semibold text-slate-950 active:bg-sky-400"
                >
                  Charger le catalogue de départ
                </button>
              </>
            )}
          </div>
        ) : groups.length === 0 ? (
          <p className="py-10 text-center text-slate-500">Aucun résultat.</p>
        ) : (
          groups.map(({ family, items }) => {
            const open = !collapsed.has(family.id) || query.trim() !== ''
            return (
              <section key={family.id} className="mb-3">
                <button
                  onClick={() => toggleFamily(family.id)}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl px-2 text-left active:bg-slate-800"
                >
                  <span className="text-sm font-semibold uppercase tracking-wide text-sky-300">
                    {family.name} <span className="font-normal text-slate-500">· {items.length}</span>
                  </span>
                  <span className="text-slate-500">{open ? '▾' : '▸'}</span>
                </button>
                {open && (
                  <ul className="space-y-2">
                    {items.map((m) => (
                      <li key={m.id}>
                        <button
                          onClick={() => setEditing({ movement: m })}
                          className="w-full rounded-xl border border-slate-800 bg-slate-800/50 px-4 py-3 text-left active:bg-slate-800"
                        >
                          <div className="font-medium">{m.name}</div>
                          <div className="mt-1 text-xs text-slate-400">
                            {m.fields.map((f) => FIELD_META[f].label).join(' · ')}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            {m.equipments.map((e) => EQUIPMENT_LABEL[e]).join(', ')}
                            {m.loadPerHand ? ' · charge par main' : ''}
                          </div>
                        </button>
                      </li>
                    ))}
                    {items.length === 0 && <li className="px-2 text-sm text-slate-600">Aucun mouvement.</li>}
                    <li>
                      <button
                        onClick={() => setEditing({ familyId: family.id })}
                        className="h-11 w-full rounded-xl border border-dashed border-slate-700 text-sm text-slate-500 active:bg-slate-800"
                      >
                        + Ajouter dans {family.name}
                      </button>
                    </li>
                  </ul>
                )}
              </section>
            )
          })
        )}
      </main>

      <button
        onClick={() => setEditing({})}
        aria-label="Nouveau mouvement"
        className="fixed bottom-6 right-6 z-20 h-14 rounded-full bg-sky-500 px-6 text-base font-semibold text-slate-950 shadow-lg shadow-sky-500/20 active:bg-sky-400"
      >
        + Mouvement
      </button>

      {editing && families && (
        <MovementForm
          key={editing.movement?.id ?? 'new'}
          movement={editing.movement}
          defaultFamilyId={editing.familyId}
          families={families}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
