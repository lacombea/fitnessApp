import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Sparkline } from '../components/LineChart'
import MovementProgress from '../components/MovementProgress'
import { db } from '../lib/db'
import {
  collectEntries,
  dateShort,
  defaultMetric,
  formatDeltaValue,
  formatValue,
  summarizeSets,
  type MovementEntry
} from '../lib/progress'
import WorkoutHistory from './HistoryScreen'

type View = 'movements' | 'workouts'

const seg = (active: boolean) =>
  `h-10 flex-1 rounded-lg text-sm font-medium ${active ? 'bg-slate-700 text-slate-100' : 'text-slate-400'}`
const chip = (active: boolean) =>
  `h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
    active ? 'border-sky-400 bg-sky-400/20 text-sky-200' : 'border-slate-700 text-slate-400 active:bg-slate-800'
  }`

export default function ProgressScreen({ onSettings }: { onSettings: () => void }) {
  const [view, setView] = useState<View>('movements')
  const [familyId, setFamilyId] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const workouts = useLiveQuery(() => db.workouts.toArray(), [])
  const movements = useLiveQuery(() => db.movements.toArray(), [])
  const families = useLiveQuery(() => db.families.orderBy('order').toArray(), [])

  const rows = useMemo(() => {
    if (!workouts || !movements) return []
    const all = collectEntries(workouts)
    const by = new Map<string, MovementEntry[]>()
    for (const e of all) by.set(e.movementId, [...(by.get(e.movementId) ?? []), e])
    return movements
      .filter((m) => !m.deleted && by.has(m.id))
      .map((m) => {
        const entries = by.get(m.id)!
        const metric = defaultMetric(entries)
        const values = metric ? entries.flatMap((e) => (metric.value(e) === undefined ? [] : [metric.value(e)!])) : []
        return { m, entries, metric, values, last: entries[entries.length - 1] }
      })
      .sort((a, b) => b.last.date - a.last.date)
  }, [workouts, movements])

  const famWithData = (families ?? []).filter((f) => !f.deleted && rows.some((r) => r.m.familyId === f.id))
  const shown = rows.filter((r) => !familyId || r.m.familyId === familyId)

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-900/95 px-4 pb-3 pt-4 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-xl font-bold">Progression</h1>
          <button onClick={onSettings} aria-label="Paramètres" className="h-11 w-11 rounded-full text-xl text-slate-400 active:bg-slate-800">
            ⚙
          </button>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-800 p-1">
          <button className={seg(view === 'movements')} onClick={() => setView('movements')}>
            Par mouvement
          </button>
          <button className={seg(view === 'workouts')} onClick={() => setView('workouts')}>
            Séances
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-28 pt-3">
        {view === 'workouts' ? (
          <WorkoutHistory onOpenMovement={setOpen} />
        ) : (
          <>
            {famWithData.length > 1 && (
              <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4">
                <button className={chip(!familyId)} onClick={() => setFamilyId(null)}>
                  Toutes
                </button>
                {famWithData.map((f) => (
                  <button key={f.id} className={chip(familyId === f.id)} onClick={() => setFamilyId(f.id)}>
                    {f.name}
                  </button>
                ))}
              </div>
            )}
            {workouts && rows.length === 0 && (
              <p className="py-16 text-center text-slate-500">
                Ta progression apparaîtra ici dès ta première séance terminée.
              </p>
            )}
            <ul className="space-y-2">
              {shown.map(({ m, entries, metric, values, last }) => {
                const delta = values.length > 1 && metric ? values[values.length - 1] - values[values.length - 2] : undefined
                return (
                  <li key={m.id}>
                    <button onClick={() => setOpen(m.id)} className="flex w-full items-center gap-3 rounded-2xl border border-slate-800 bg-slate-800/50 p-3.5 text-left active:bg-slate-800">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{m.name}</div>
                        <div className="truncate text-xs text-slate-400">
                          {dateShort(last.date)} · {summarizeSets(last.sets)}
                        </div>
                        {metric && values.length > 0 && (
                          <div className="mt-1 text-sm">
                            <span className="text-slate-500">{metric.label} : </span>
                            {formatValue(metric.unit, values[values.length - 1])}
                            {delta !== undefined && delta !== 0 && (
                              <span className="text-slate-400"> ({formatDeltaValue(metric.unit, delta)})</span>
                            )}
                          </div>
                        )}
                        <div className="text-xs text-slate-600">{entries.length} séance(s)</div>
                      </div>
                      {metric && <Sparkline values={values} lowerIsBetter={metric.lowerIsBetter} />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </main>
      {open && <MovementProgress key={open} movementId={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
