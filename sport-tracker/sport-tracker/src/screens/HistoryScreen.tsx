import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import Sheet from '../components/Sheet'
import { db, deleteWorkout } from '../lib/db'
import { formatActual, stepTitle } from '../lib/workout'
import type { Workout } from '../lib/types'

const dateLabel = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

function avgRpe(w: Workout) {
  const r = w.steps.map((s) => s.rpe).filter((x): x is number => x !== undefined)
  return r.length ? Math.round((r.reduce((a, b) => a + b, 0) / r.length) * 10) / 10 : undefined
}

function Detail({ w, onClose, onOpenMovement }: { w: Workout; onClose: () => void; onOpenMovement: (id: string) => void }) {
  const mins = w.finishedAt ? Math.round((w.finishedAt - w.startedAt) / 60000) : undefined
  return (
    <Sheet title={w.sessionName} onClose={onClose}>
      <div className="space-y-4 px-4 py-5 pb-24">
        <p className="text-sm text-slate-400">
          {dateLabel(w.startedAt)}
          {mins !== undefined ? ` · ${mins} min` : ''}
          {w.rpe ? ` · ressenti global ${w.rpe}/10` : ''}
        </p>
        {w.comment && <p className="rounded-xl bg-slate-800/60 px-3 py-2 text-sm italic">{w.comment}</p>}
        <ul className="space-y-2">
          {w.steps.map((s) => (
            <li key={s.id} className={`rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5 ${s.done ? '' : 'opacity-50'}`}>
              <div className="text-sm">
                <span className="font-medium">{stepTitle(s)}</span> <span className="text-slate-500">{s.label}</span>
                {!s.done && <span className="text-slate-500"> · {s.skipped ? 'passé' : 'non fait'}</span>}
              </div>
              {s.done && (
                <div className="text-sm text-slate-300">
                  {formatActual(s) || '—'}
                  {s.rpe ? ` · ressenti ${s.rpe}/10` : ''}
                </div>
              )}
              {s.comment && <div className="mt-1 text-xs italic text-slate-500">{s.comment}</div>}
              {s.movementId && s.done && (
                <button onClick={() => onOpenMovement(s.movementId!)} className="mt-1 text-sm text-sky-300 active:text-sky-200">
                  Voir l'évolution ›
                </button>
              )}
            </li>
          ))}
        </ul>
        <button
          onClick={async () => {
            if (confirm('Supprimer cette séance de l’historique ?')) {
              await deleteWorkout(w.id)
              onClose()
            }
          }}
          className="h-11 w-full rounded-xl border border-red-500/40 text-sm text-red-300 active:bg-red-500/10"
        >
          Supprimer
        </button>
      </div>
    </Sheet>
  )
}

export default function WorkoutHistory({ onOpenMovement }: { onOpenMovement: (id: string) => void }) {
  const all = useLiveQuery(() => db.workouts.toArray(), [])
  const [openId, setOpenId] = useState<string | null>(null)
  const list = (all ?? []).filter((w) => w.finishedAt && !w.deleted).sort((a, b) => b.startedAt - a.startedAt)
  const open = list.find((w) => w.id === openId)

  return (
    <>
      {all && list.length === 0 && <p className="py-16 text-center text-slate-500">Tes séances terminées apparaîtront ici.</p>}
      <ul className="space-y-3">
        {list.map((w) => {
          const done = w.steps.filter((s) => s.done).length
          const r = avgRpe(w)
          return (
            <li key={w.id}>
              <button onClick={() => setOpenId(w.id)} className="w-full rounded-2xl border border-slate-800 bg-slate-800/50 p-4 text-left active:bg-slate-800">
                <div className="text-xs text-slate-500">{dateLabel(w.startedAt)}</div>
                <div className="font-semibold">{w.sessionName}</div>
                <div className="mt-1 text-sm text-slate-400">
                  {done}/{w.steps.length} étapes{r !== undefined ? ` · ressenti moyen ${String(r).replace('.', ',')}/10` : ''}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
      {open && <Detail w={open} onClose={() => setOpenId(null)} onOpenMovement={onOpenMovement} />}
    </>
  )
}
