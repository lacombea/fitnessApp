import { useEffect, useRef, useState } from 'react'
import { saveWorkout } from '../lib/db'
import { formatInput, isTimeField, parseInput } from '../lib/format'
import { uid } from '../lib/session'
import { applyEdit, formatActual, formatPrevious, hasTriple, stepTitle } from '../lib/workout'
import {
  BOX_HEIGHT_LABEL,
  FIELD_META,
  type BoxHeight,
  type FieldKey,
  type Workout,
  type WorkoutStep
} from '../lib/types'
import MovementProgress from './MovementProgress'
import Sheet from './Sheet'
import Stepper from './Stepper'
import ValueInput from './ValueInput'

const BOX: BoxHeight[] = ['low', 'medium', 'high']
const unitOf = (f: FieldKey) => (isTimeField(f) ? undefined : FIELD_META[f].unit)

function Rpe({ value, onChange }: { value?: number; onChange: (v: number | undefined) => void }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm font-medium text-slate-400">Ressenti</span>
        <span className="text-xs text-slate-500">1 = très facile · 10 = max</span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(value === n ? undefined : n)}
            className={`h-12 rounded-xl border text-lg font-semibold ${
              value === n ? 'border-sky-400 bg-sky-400/25 text-sky-100' : 'border-slate-700 text-slate-400 active:bg-slate-800'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

function Comment({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  return (
    <textarea
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      placeholder="Commentaire (sensations, réglages, douleur…)"
      className="h-20 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 outline-none focus:border-sky-400"
    />
  )
}

function FieldRow({ step, field, onEdit }: { step: WorkoutStep; field: FieldKey; onEdit: (v: number | undefined) => void }) {
  const v = step.actual[field]
  const planned = step.planned[field]
  const derived = hasTriple(step.fields) && step.recency?.[2] === field && v !== undefined
  let label: string = FIELD_META[field].label
  if (field === 'time') label = step.maxReps ? 'Durée' : 'Temps / durée'
  if (field === 'load' && step.loadLabel && step.loadLabel !== 'total') label = `Charge (${step.loadLabel})`

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-medium text-slate-300">
          {label}
          {derived && <span className="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-200">calculé</span>}
        </span>
        {planned !== undefined && v !== planned && (
          <button
            type="button"
            className="text-xs text-slate-500 underline"
            onClick={() => onEdit(planned)}
          >
            remettre le prévu
          </button>
        )}
      </div>
      {field === 'boxHeight' ? (
        <div className="flex gap-2">
          {BOX.map((b, i) => (
            <button
              key={b}
              type="button"
              aria-pressed={v === i}
              onClick={() => onEdit(v === i ? undefined : i)}
              className={`h-12 flex-1 rounded-xl border text-sm font-medium ${
                v === i ? 'border-sky-400 bg-sky-400/20 text-sky-200' : 'border-slate-700 text-slate-400'
              }`}
            >
              {BOX_HEIGHT_LABEL[b]}
            </button>
          ))}
        </div>
      ) : field === 'reps' ? (
        <Stepper value={v} step={1} onChange={onEdit} />
      ) : field === 'load' ? (
        <Stepper value={v} step={2.5} suffix="kg" onChange={onEdit} />
      ) : (
        <ValueInput
          value={v}
          parse={(s) => parseInput(field, s)}
          format={(x) => formatInput(field, x)}
          suffix={unitOf(field)}
          placeholder={isTimeField(field) ? 'm:ss' : '—'}
          onChange={onEdit}
        />
      )}
    </div>
  )
}

export default function WorkoutPlayer({ initial, onClose }: { initial: Workout; onClose: () => void }) {
  const [w, setW] = useState(initial)
  const [overview, setOverview] = useState(false)
  const [historyFor, setHistoryFor] = useState<string | null>(null)
  const latest = useRef(w)
  latest.current = w

  // sauvegarde au fil de l'eau : on peut quitter l'app et reprendre plus tard
  useEffect(() => {
    const t = setTimeout(() => void saveWorkout(w), 250)
    return () => clearTimeout(t)
  }, [w])
  useEffect(() => () => void saveWorkout(latest.current), [])

  const n = w.steps.length
  const atSummary = w.cursor >= n
  const step = w.steps[w.cursor]

  const goto = (i: number) => setW((p) => ({ ...p, cursor: Math.max(0, Math.min(p.steps.length, i)) }))
  const patchStep = (i: number, fn: (s: WorkoutStep) => WorkoutStep) =>
    setW((p) => ({ ...p, steps: p.steps.map((s, k) => (k === i ? fn(s) : s)) }))

  const validate = () => {
    patchStep(w.cursor, (s) => ({ ...s, done: true, skipped: false }))
    goto(w.cursor + 1)
  }
  const skip = () => {
    patchStep(w.cursor, (s) => ({ ...s, skipped: true, done: false }))
    goto(w.cursor + 1)
  }
  const extraSet = () =>
    setW((p) => {
      const cur = p.steps[p.cursor]
      const copy: WorkoutStep = {
        ...cur,
        id: uid(),
        label: 'Série en plus',
        index: cur.index + 1,
        rpe: undefined,
        comment: undefined,
        done: false,
        skipped: false
      }
      const steps = [...p.steps]
      steps.splice(p.cursor + 1, 0, copy)
      return { ...p, steps, cursor: p.cursor + 1 }
    })

  function abandon() {
    if (!confirm('Abandonner cette séance ? Les saisies seront perdues.')) return
    latest.current = { ...latest.current, deleted: true }
    onClose()
  }
  function finish() {
    latest.current = { ...latest.current, finishedAt: Date.now() }
    onClose()
  }

  const doneCount = w.steps.filter((s) => s.done).length
  const rpes = w.steps.map((s) => s.rpe).filter((x): x is number => x !== undefined)
  const avgRpe = rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : undefined

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-900">
      <header className="border-b border-slate-800 px-2 pt-2">
        <div className="flex items-center justify-between">
          <button onClick={onClose} aria-label="Mettre en pause" className="h-11 w-11 rounded-full text-2xl text-slate-400 active:bg-slate-800">
            ×
          </button>
          <div className="text-center">
            <div className="text-xs text-slate-500">{w.sessionName}</div>
            <div className="text-sm font-semibold">{atSummary ? 'Bilan' : `Étape ${w.cursor + 1} / ${n}`}</div>
          </div>
          <button onClick={() => setOverview(true)} aria-label="Plan de la séance" className="h-11 w-11 rounded-full text-xl text-slate-400 active:bg-slate-800">
            ☰
          </button>
        </div>
        <div className="mx-2 mt-1 h-1 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-sky-400 transition-all" style={{ width: `${(Math.min(w.cursor, n) / Math.max(n, 1)) * 100}%` }} />
        </div>
      </header>

      {!atSummary && step ? (
        <>
          <main className="flex-1 space-y-5 overflow-y-auto px-4 py-5 pb-6">
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-300">
                {step.blockTitle && <span>{step.blockTitle} ·</span>}
                <span>{step.label}</span>
                {step.done && <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-emerald-300">✓ validé</span>}
                {step.skipped && <span className="rounded-full bg-slate-700 px-2 py-0.5 text-slate-300">passé</span>}
              </div>
              <h2 className="text-2xl font-bold leading-tight">{stepTitle(step)}</h2>
              {step.equipmentLabel && <div className="text-sm text-slate-400">{step.equipmentLabel}</div>}
            </div>

            <div className="space-y-2 rounded-2xl border border-slate-700 bg-slate-800/40 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Prévu</div>
              {step.amrap ? (
                <ul className="space-y-1 text-sm">
                  {step.amrap.items.map((t, i) => (
                    <li key={i}>• {t}</li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm">{step.plannedText}</div>
              )}
              {step.coachNote && <div className="text-sm italic text-amber-200">Coach : {step.coachNote}</div>}
              {formatPrevious(step) && (
                <div className="border-t border-slate-700 pt-2 text-sm text-slate-400">
                  <span className="text-slate-500">Dernière fois · </span>
                  {formatPrevious(step)}
                </div>
              )}
              {step.movementId && (
                <button onClick={() => setHistoryFor(step.movementId!)} className="text-sm text-sky-300 active:text-sky-200">
                  Voir l'évolution ›
                </button>
              )}
            </div>

            {step.amrap ? (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 text-sm font-medium text-slate-300">Tours complets</div>
                  <Stepper
                    value={step.amrap.rounds}
                    step={1}
                    onChange={(v) => patchStep(w.cursor, (s) => ({ ...s, amrap: { ...s.amrap!, rounds: v } }))}
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-sm font-medium text-slate-300">Reps en plus (tour entamé)</div>
                  <Stepper
                    value={step.amrap.extraReps}
                    step={1}
                    onChange={(v) => patchStep(w.cursor, (s) => ({ ...s, amrap: { ...s.amrap!, extraReps: v } }))}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {step.fields.map((f) => (
                  <FieldRow key={f} step={step} field={f} onEdit={(v) => patchStep(w.cursor, (s) => applyEdit(s, f, v))} />
                ))}
              </div>
            )}

            <Rpe value={step.rpe} onChange={(rpe) => patchStep(w.cursor, (s) => ({ ...s, rpe }))} />
            <Comment value={step.comment} onChange={(comment) => patchStep(w.cursor, (s) => ({ ...s, comment }))} />

            {!step.amrap && (
              <button onClick={extraSet} className="h-11 w-full rounded-xl border border-dashed border-slate-700 text-sm text-slate-400 active:bg-slate-800">
                + Une série en plus
              </button>
            )}
          </main>
          <footer className="flex gap-2 border-t border-slate-800 bg-slate-900 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              onClick={() => goto(w.cursor - 1)}
              disabled={w.cursor === 0}
              aria-label="Étape précédente"
              className="h-14 w-14 rounded-xl border border-slate-700 text-xl text-slate-300 active:bg-slate-800 disabled:opacity-25"
            >
              ‹
            </button>
            <button onClick={skip} className="h-14 rounded-xl border border-slate-700 px-4 text-sm text-slate-300 active:bg-slate-800">
              Passer
            </button>
            <button onClick={validate} className="h-14 flex-1 rounded-xl bg-sky-500 text-lg font-semibold text-slate-950 active:bg-sky-400">
              {w.cursor === n - 1 ? 'Valider · bilan' : 'Valider · suite'}
            </button>
          </footer>
        </>
      ) : (
        <>
          <main className="flex-1 space-y-5 overflow-y-auto px-4 py-5">
            <div>
              <h2 className="text-2xl font-bold">Séance terminée ?</h2>
              <p className="text-sm text-slate-400">
                {doneCount}/{n} étapes validées{avgRpe !== undefined ? ` · ressenti moyen ${String(avgRpe).replace('.', ',')}/10` : ''}
              </p>
            </div>
            <ul className="space-y-1.5">
              {w.steps.map((s, i) => (
                <li key={s.id}>
                  <button onClick={() => goto(i)} className="w-full rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2 text-left text-sm active:bg-slate-800">
                    <span className={s.done ? 'text-emerald-300' : 'text-slate-500'}>{s.done ? '✓' : s.skipped ? '–' : '○'}</span>{' '}
                    <span className="font-medium">{stepTitle(s)}</span> <span className="text-slate-500">{s.label}</span>
                    <div className="text-slate-400">{formatActual(s) || '—'}{s.rpe ? ` · ressenti ${s.rpe}/10` : ''}</div>
                  </button>
                </li>
              ))}
            </ul>
            <Rpe value={w.rpe} onChange={(rpe) => setW((p) => ({ ...p, rpe }))} />
            <Comment value={w.comment} onChange={(comment) => setW((p) => ({ ...p, comment }))} />
            <button onClick={abandon} className="h-11 w-full rounded-xl border border-red-500/40 text-sm text-red-300 active:bg-red-500/10">
              Abandonner la séance
            </button>
          </main>
          <footer className="flex gap-2 border-t border-slate-800 bg-slate-900 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button onClick={() => goto(n - 1)} className="h-14 rounded-xl border border-slate-700 px-5 text-slate-300 active:bg-slate-800">
              ‹ Retour
            </button>
            <button onClick={finish} className="h-14 flex-1 rounded-xl bg-emerald-500 text-lg font-semibold text-slate-950 active:bg-emerald-400">
              Terminer la séance
            </button>
          </footer>
        </>
      )}

      {historyFor && <MovementProgress movementId={historyFor} onClose={() => setHistoryFor(null)} />}
      {overview && (
        <Sheet title="Plan de la séance" onClose={() => setOverview(false)}>
          <ul className="space-y-1.5 px-4 py-4">
            {w.steps.map((s, i) => (
              <li key={s.id}>
                <button
                  onClick={() => {
                    goto(i)
                    setOverview(false)
                  }}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm active:bg-slate-800 ${
                    i === w.cursor ? 'border-sky-400 bg-sky-400/10' : 'border-slate-800 bg-slate-800/40'
                  }`}
                >
                  <span className={s.done ? 'text-emerald-300' : 'text-slate-500'}>{s.done ? '✓' : s.skipped ? '–' : '○'}</span>{' '}
                  <span className="font-medium">{stepTitle(s)}</span> <span className="text-slate-500">{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  )
}
