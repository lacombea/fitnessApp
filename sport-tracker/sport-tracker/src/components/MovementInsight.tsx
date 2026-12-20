import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { collectEntries, dateShort, entryRpe, progressionHint, summarizeSets } from '../lib/progress'
import type { EquipmentKey } from '../lib/types'

/** Aperçu compact de l'historique d'un mouvement, pour décider de la charge en créant la séance. */
export default function MovementInsight({
  movementId,
  equipment,
  onOpen
}: {
  movementId: string
  equipment?: EquipmentKey
  onOpen: () => void
}) {
  const workouts = useLiveQuery(() => db.workouts.toArray(), [])
  if (!workouts) return null
  let entries = collectEntries(workouts, movementId)
  const sameEq = entries.filter((e) => e.equipment === equipment)
  if (sameEq.length) entries = sameEq
  const recent = entries.slice(-3).reverse()
  const hint = progressionHint(entries)

  return (
    <div className="space-y-2 rounded-2xl border border-slate-700 bg-slate-800/40 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Historique récent</span>
        {recent.length > 0 && (
          <button onClick={onOpen} className="text-sm text-sky-300 active:text-sky-200">
            Tout voir ›
          </button>
        )}
      </div>
      {recent.length === 0 ? (
        <p className="text-sm text-slate-500">Pas encore de séance enregistrée avec ce mouvement.</p>
      ) : (
        <ul className="space-y-1.5">
          {recent.map((e, i) => {
            const rpe = entryRpe(e)
            return (
              <li key={i} className="text-sm">
                <span className="text-slate-500">{dateShort(e.date)} · </span>
                {summarizeSets(e.sets)}
                {rpe !== undefined && <span className="text-slate-500"> · ressenti {String(rpe).replace('.', ',')}/10</span>}
              </li>
            )
          })}
        </ul>
      )}
      {hint && (
        <p
          className={`rounded-lg px-3 py-2 text-sm ${
            hint.tone === 'up' ? 'bg-sky-400/10 text-sky-100' : 'bg-slate-700/40 text-slate-300'
          }`}
        >
          {hint.tone === 'up' ? '↗ ' : ''}
          {hint.text}
        </p>
      )}
    </div>
  )
}
