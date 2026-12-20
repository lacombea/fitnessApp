import { formatDuration, formatField } from './format'
import { loadLabel } from './loadLabel'
import { describeItem, uid } from './session'
import { resolveTarget, varMap } from './targets'
import {
  EQUIPMENT_LABEL,
  FIELD_ORDER,
  type FieldKey,
  type Movement,
  type PreviousResult,
  type Session,
  type SessionItem,
  type Variable,
  type Workout,
  type WorkoutStep
} from './types'

// ---------- distance / temps / allure /500 m : deux valeurs donnent la troisième ----------

const TRIPLE: FieldKey[] = ['distance', 'time', 'pace500']
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d

export const hasTriple = (fields: FieldKey[]) => TRIPLE.every((f) => fields.includes(f))

/** Calcule le champ le moins récemment saisi à partir des deux autres. */
export function completeTriple(
  actual: Partial<Record<FieldKey, number>>,
  recency: FieldKey[]
): Partial<Record<FieldKey, number>> {
  const derived = recency[2]
  if (!derived || !TRIPLE.includes(derived)) return actual
  const d = actual.distance
  const t = actual.time
  const p = actual.pace500
  const out = { ...actual }
  if (derived === 'pace500' && d && t) out.pace500 = round((t / d) * 500)
  else if (derived === 'distance' && t && p) out.distance = Math.round((t / p) * 500)
  else if (derived === 'time' && d && p) out.time = round((p * d) / 500)
  return out
}

/** Ordre initial : les valeurs connues d'abord (le temps en priorité), la manquante en dernier. */
export function initialRecency(actual: Partial<Record<FieldKey, number>>): FieldKey[] {
  const known = (['time', 'pace500', 'distance'] as FieldKey[]).filter((f) => actual[f] !== undefined)
  const unknown = (['distance', 'pace500', 'time'] as FieldKey[]).filter((f) => actual[f] === undefined)
  return [...known, ...unknown]
}

/** Applique une saisie ; recalcule le troisième champ si l'exercice a distance+temps+allure. */
export function applyEdit(step: WorkoutStep, field: FieldKey, value: number | undefined): WorkoutStep {
  const actual = { ...step.actual }
  if (value === undefined) delete actual[field]
  else actual[field] = value
  if (!hasTriple(step.fields) || !TRIPLE.includes(field)) return { ...step, actual }
  const recency = [field, ...(step.recency ?? initialRecency(step.actual)).filter((f) => f !== field)]
  return { ...step, actual: value === undefined ? actual : completeTriple(actual, recency), recency }
}

// ---------- dernière performance ----------

export function findPrevious(
  history: Workout[],
  movementId: string,
  equipment: string | undefined,
  index: number
): PreviousResult | undefined {
  const finished = history.filter((w) => w.finishedAt && !w.deleted).sort((a, b) => b.startedAt - a.startedAt)
  for (const w of finished) {
    let cands = w.steps.filter((s) => s.movementId === movementId && s.done && !s.skipped)
    const sameEq = cands.filter((s) => s.equipment === equipment)
    if (sameEq.length) cands = sameEq
    if (!cands.length) continue
    const s = cands.find((c) => c.index === index) ?? cands[cands.length - 1]
    return { date: w.startedAt, actual: s.actual, rpe: s.rpe }
  }
  return undefined
}

// ---------- génération des étapes ----------

export function buildWorkout(
  session: Session,
  movements: Movement[],
  variables: Variable[],
  history: Workout[]
): Workout {
  const mv = new Map(movements.map((m) => [m.id, m]))
  const vm = varMap(variables)
  const steps: WorkoutStep[] = []

  const makeStep = (block: Session['blocks'][number], item: SessionItem, label: string, index: number) => {
    const m = mv.get(item.movementId)
    if (!m) return
    const fields = FIELD_ORDER.filter((f) => m.fields.includes(f) || f === 'time')
    const planned: WorkoutStep['planned'] = {}
    for (const f of fields) {
      if (f === 'reps' && item.maxReps) continue
      const v = resolveTarget(item.targets[f], vm)
      if (v !== undefined) planned[f] = v
    }
    const previous = findPrevious(history, m.id, item.equipment, index)
    const actual: WorkoutStep['actual'] = { ...planned }
    // pas de consigne : on repart de la dernière charge (jamais des reps/temps)
    for (const f of ['load', 'boxHeight', 'level'] as FieldKey[]) {
      if (fields.includes(f) && actual[f] === undefined && previous?.actual[f] !== undefined) {
        actual[f] = previous.actual[f]
      }
    }
    const step: WorkoutStep = {
      id: uid(),
      blockId: block.id,
      blockKind: block.kind,
      blockTitle: block.title,
      label,
      index,
      movementId: m.id,
      movementName: m.name,
      equipment: item.equipment,
      equipmentLabel: item.equipment && m.equipments.length > 1 ? EQUIPMENT_LABEL[item.equipment] : undefined,
      loadLabel: loadLabel(m, item.equipment),
      fields,
      maxReps: item.maxReps,
      planned,
      plannedText: describeItem(item, mv, vm),
      coachNote: item.note,
      previous,
      actual,
      done: false
    }
    if (hasTriple(fields)) {
      step.recency = initialRecency(actual)
      step.actual = completeTriple(actual, step.recency)
    }
    steps.push(step)
  }

  for (const b of session.blocks) {
    if (b.kind === 'sets') {
      const n = b.sets ?? 1
      for (let s = 1; s <= n; s++) for (const it of b.items) makeStep(b, it, `Série ${s}/${n}`, s)
    } else if (b.kind === 'circuit') {
      const n = b.rounds ?? 1
      for (let r = 1; r <= n; r++) for (const it of b.items) makeStep(b, it, `Tour ${r}/${n}`, r)
    } else {
      steps.push({
        id: uid(),
        blockId: b.id,
        blockKind: 'amrap',
        blockTitle: b.title,
        label: `AMRAP ${formatDuration(b.timeCapSec ?? 0)}`,
        index: 1,
        fields: [],
        planned: {},
        plannedText: b.items.map((i) => describeItem(i, mv, vm)).join('\n'),
        actual: {},
        amrap: { capSec: b.timeCapSec ?? 0, items: b.items.map((i) => describeItem(i, mv, vm)) },
        done: false
      })
    }
  }

  return {
    id: uid(),
    sessionId: session.id,
    sessionName: session.name,
    startedAt: Date.now(),
    cursor: 0,
    steps,
    updatedAt: Date.now()
  }
}

// ---------- affichage d'un résultat ----------

export function formatActual(step: WorkoutStep): string {
  if (step.amrap) {
    const parts = [
      step.amrap.rounds !== undefined ? `${step.amrap.rounds} tours` : undefined,
      step.amrap.extraReps ? `+ ${step.amrap.extraReps} reps` : undefined
    ].filter(Boolean)
    return parts.join(' ')
  }
  return FIELD_ORDER.filter((f) => step.fields.includes(f) && step.actual[f] !== undefined)
    .map((f) => {
      const txt = formatField(f, step.actual[f]!)
      return f === 'load' && step.loadLabel && step.loadLabel !== 'total' ? `${txt} (${step.loadLabel})` : txt
    })
    .join(' · ')
}

export function formatPrevious(step: WorkoutStep): string | undefined {
  const p = step.previous
  if (!p) return undefined
  const parts = FIELD_ORDER.filter((f) => step.fields.includes(f) && p.actual[f] !== undefined).map((f) =>
    formatField(f, p.actual[f]!)
  )
  if (p.rpe) parts.push(`ressenti ${p.rpe}/10`)
  const date = new Date(p.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  return `${date} : ${parts.join(' · ') || '—'}`
}

export const stepTitle = (s: WorkoutStep) => s.movementName ?? s.blockTitle ?? 'AMRAP'
