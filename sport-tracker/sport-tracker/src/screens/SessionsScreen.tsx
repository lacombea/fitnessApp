import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import SessionEditor from '../components/SessionEditor'
import VariablesSheet from '../components/VariablesSheet'
import WorkoutPlayer from '../components/WorkoutPlayer'
import { db, saveWorkout } from '../lib/db'
import { describeBlockHeader, describeItem, newSession } from '../lib/session'
import { varMap } from '../lib/targets'
import { buildWorkout } from '../lib/workout'
import type { Session, Workout } from '../lib/types'

export default function SessionsScreen({ onSettings }: { onSettings: () => void }) {
  const sessions = useLiveQuery(() => db.sessions.filter((s) => !s.deleted).toArray(), [])
  const movements = useLiveQuery(() => db.movements.toArray(), []) ?? []
  const families = useLiveQuery(() => db.families.orderBy('order').toArray(), []) ?? []
  const variables = useLiveQuery(() => db.variables.toArray(), []) ?? []
  const [editing, setEditing] = useState<{ id: string; isNew: boolean } | null>(null)
  const [draftNew, setDraftNew] = useState(() => newSession())
  const [showVars, setShowVars] = useState(false)
  const [playing, setPlaying] = useState<Workout | null>(null)
  const inProgress = useLiveQuery(
    () => db.workouts.filter((w) => !w.finishedAt && !w.deleted).toArray().then((l) => l.sort((a, b) => b.updatedAt - a.updatedAt)[0]),
    []
  )

  async function start(s: Session) {
    if (s.blocks.every((b) => b.items.length === 0)) return alert('Cette séance ne contient aucun exercice.')
    if (inProgress && !confirm('Une séance est déjà en cours. L’abandonner et démarrer celle-ci ?')) return
    if (inProgress) await db.workouts.update(inProgress.id, { deleted: true, updatedAt: Date.now() })
    const history = await db.workouts.toArray()
    const w = buildWorkout(s, movements, variables, history)
    await saveWorkout(w)
    setPlaying(w)
  }

  const mvMap = new Map(movements.map((m) => [m.id, m]))
  const vm = varMap(variables)
  const list = [...(sessions ?? [])].sort((a, b) => b.updatedAt - a.updatedAt)
  const current = editing && (editing.isNew ? draftNew : list.find((s) => s.id === editing.id))

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-4 py-4 backdrop-blur">
        <div>
          <h1 className="text-xl font-bold">Séances</h1>
          <p className="text-xs text-slate-500">{list.length} séance(s)</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowVars(true)}
            className="h-11 rounded-full border border-slate-700 px-4 text-sm text-slate-300 active:bg-slate-800"
          >
            Références
          </button>
          <button onClick={onSettings} aria-label="Données" className="h-11 w-11 rounded-full text-xl text-slate-400 active:bg-slate-800">
            ⚙
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-4 pb-40 pt-3">
        {inProgress && (
          <button
            onClick={() => setPlaying(inProgress)}
            className="mb-3 w-full rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-left active:bg-emerald-400/20"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Séance en cours</div>
            <div className="font-semibold">{inProgress.sessionName}</div>
            <div className="text-sm text-slate-400">
              Étape {Math.min(inProgress.cursor + 1, inProgress.steps.length)} / {inProgress.steps.length} · Reprendre
            </div>
          </button>
        )}
        {sessions && list.length === 0 && (
          <div className="py-16 text-center text-slate-500">
            <p className="mb-1 text-slate-300">Aucune séance pour l'instant.</p>
            <p className="text-sm">Crée celle du coach pour la retrouver prête à saisir en salle.</p>
          </div>
        )}
        <ul className="space-y-3">
          {list.map((s) => (
            <li key={s.id} className="rounded-2xl border border-slate-800 bg-slate-800/50">
              <button
                onClick={() => setEditing({ id: s.id, isNew: false })}
                className="w-full rounded-t-2xl p-4 pb-2 text-left active:bg-slate-800"
              >
                <div className="font-semibold">{s.name}</div>
                {s.coachNotes && <div className="mt-1 text-xs italic text-slate-500">{s.coachNotes}</div>}
                <div className="mt-2 space-y-2">
                  {s.blocks.map((b) => (
                    <div key={b.id} className="text-sm">
                      <div className="text-xs font-semibold uppercase tracking-wide text-sky-300">
                        {b.title ? `${b.title} · ` : ''}
                        {describeBlockHeader(b)}
                      </div>
                      {b.items.map((i) => (
                        <div key={i.id} className="text-slate-300">
                          {describeItem(i, mvMap, vm)}
                        </div>
                      ))}
                    </div>
                  ))}
                  {s.blocks.length === 0 && <div className="text-sm text-slate-600">Séance vide</div>}
                </div>
              </button>
              <div className="px-4 pb-4 pt-2">
                <button
                  onClick={() => start(s)}
                  className="h-12 w-full rounded-xl bg-emerald-500 font-semibold text-slate-950 active:bg-emerald-400"
                >
                  ▶ Démarrer
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>

      <button
        onClick={() => {
          setDraftNew(newSession())
          setEditing({ id: '', isNew: true })
        }}
        className="fixed bottom-24 right-6 z-20 h-14 rounded-full bg-sky-500 px-6 text-base font-semibold text-slate-950 shadow-lg shadow-sky-500/20 active:bg-sky-400"
      >
        + Séance
      </button>

      {editing && current && (
        <SessionEditor
          key={current.id}
          session={current}
          isNew={editing.isNew}
          movements={movements}
          families={families}
          variables={variables}
          onClose={() => setEditing(null)}
        />
      )}
      {showVars && <VariablesSheet onClose={() => setShowVars(false)} />}
      {playing && <WorkoutPlayer key={playing.id} initial={playing} onClose={() => setPlaying(null)} />}
    </div>
  )
}
