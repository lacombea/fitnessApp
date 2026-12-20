import { formatTime } from './format'
import { formatActual } from './workout'
import type { EquipmentKey, Workout, WorkoutStep } from './types'

// ---------- regroupement : une "entrée" = un mouvement dans une séance terminée ----------

export interface MovementEntry {
  workoutId: string
  date: number
  sessionName: string
  movementId: string
  equipment?: EquipmentKey
  sets: WorkoutStep[]
}

/** Entrées des séances terminées, de la plus ancienne à la plus récente. */
export function collectEntries(workouts: Workout[], movementId?: string): MovementEntry[] {
  const out: MovementEntry[] = []
  for (const w of workouts) {
    if (!w.finishedAt || w.deleted) continue
    const groups = new Map<string, MovementEntry>()
    for (const s of w.steps) {
      if (!s.movementId || !s.done || s.skipped) continue
      if (movementId && s.movementId !== movementId) continue
      const key = `${s.movementId}|${s.equipment ?? ''}`
      let e = groups.get(key)
      if (!e) {
        e = { workoutId: w.id, date: w.startedAt, sessionName: w.sessionName, movementId: s.movementId, equipment: s.equipment, sets: [] }
        groups.set(key, e)
      }
      e.sets.push(s)
    }
    out.push(...groups.values())
  }
  return out.sort((a, b) => a.date - b.date)
}

// ---------- métriques ----------

export type Unit = 'kg' | 'reps' | 'm' | 'time' | 'pace' | 'W' | 'rpe' | 'level'
export type MetricKey =
  | 'avgPace'
  | 'bestPace'
  | 'avgWatts'
  | 'topLoad'
  | 'e1rm'
  | 'volume'
  | 'totalReps'
  | 'maxReps'
  | 'totalDistance'
  | 'totalTime'
  | 'level'
  | 'avgRpe'

export interface Metric {
  key: MetricKey
  label: string
  unit: Unit
  /** true : une valeur plus basse est meilleure (allure) */
  lowerIsBetter?: boolean
  value: (e: MovementEntry) => number | undefined
}

const defined = (x: number | undefined): x is number => x !== undefined && Number.isFinite(x)
const nums = (sets: WorkoutStep[], f: keyof WorkoutStep['actual']) => sets.map((s) => s.actual[f]).filter(defined)
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const r1 = (x: number) => Math.round(x * 10) / 10

const paceOf = (s: WorkoutStep): number | undefined => {
  const { pace500, time, distance } = s.actual
  if (pace500 !== undefined) return pace500
  return time && distance ? r1((time / distance) * 500) : undefined
}

export const METRICS: Metric[] = [
  {
    key: 'avgPace',
    label: 'Allure moyenne',
    unit: 'pace',
    lowerIsBetter: true,
    value: (e) => {
      const withBoth = e.sets.filter((s) => s.actual.time && s.actual.distance)
      if (withBoth.length) return r1((sum(withBoth.map((s) => s.actual.time!)) / sum(withBoth.map((s) => s.actual.distance!))) * 500)
      const p = e.sets.map(paceOf).filter(defined)
      return p.length ? r1(sum(p) / p.length) : undefined
    }
  },
  {
    key: 'bestPace',
    label: 'Meilleure allure',
    unit: 'pace',
    lowerIsBetter: true,
    value: (e) => {
      const p = e.sets.map(paceOf).filter(defined)
      return p.length ? Math.min(...p) : undefined
    }
  },
  {
    key: 'avgWatts',
    label: 'Puissance moyenne',
    unit: 'W',
    value: (e) => {
      const w = nums(e.sets, 'watts')
      return w.length ? Math.round(sum(w) / w.length) : undefined
    }
  },
  {
    key: 'topLoad',
    label: 'Charge max',
    unit: 'kg',
    value: (e) => {
      const l = nums(e.sets, 'load').filter((x) => x > 0)
      return l.length ? Math.max(...l) : undefined
    }
  },
  {
    key: 'e1rm',
    label: '1RM estimé',
    unit: 'kg',
    value: (e) => {
      // formule d'Epley, fiable jusqu'à ~12 reps
      const v = e.sets
        .filter((s) => (s.actual.load ?? 0) > 0 && (s.actual.reps ?? 0) >= 1 && s.actual.reps! <= 12)
        .map((s) => s.actual.load! * (1 + s.actual.reps! / 30))
      return v.length ? r1(Math.max(...v)) : undefined
    }
  },
  {
    key: 'volume',
    label: 'Volume (reps × kg)',
    unit: 'kg',
    value: (e) => {
      const v = e.sets.filter((s) => (s.actual.load ?? 0) > 0 && s.actual.reps).map((s) => s.actual.reps! * s.actual.load!)
      return v.length ? Math.round(sum(v)) : undefined
    }
  },
  {
    key: 'maxReps',
    label: 'Reps max (par série)',
    unit: 'reps',
    value: (e) => {
      const r = nums(e.sets, 'reps')
      return r.length ? Math.max(...r) : undefined
    }
  },
  {
    key: 'totalReps',
    label: 'Reps totales',
    unit: 'reps',
    value: (e) => {
      const r = nums(e.sets, 'reps')
      return r.length ? sum(r) : undefined
    }
  },
  {
    key: 'totalDistance',
    label: 'Distance totale',
    unit: 'm',
    value: (e) => {
      const d = nums(e.sets, 'distance')
      return d.length ? sum(d) : undefined
    }
  },
  {
    key: 'totalTime',
    label: 'Temps total',
    unit: 'time',
    value: (e) => {
      const t = nums(e.sets, 'time')
      return t.length ? r1(sum(t)) : undefined
    }
  },
  {
    key: 'level',
    label: 'Vitesse max',
    unit: 'level',
    value: (e) => {
      const l = nums(e.sets, 'level')
      return l.length ? Math.max(...l) : undefined
    }
  },
  {
    key: 'avgRpe',
    label: 'Ressenti moyen',
    unit: 'rpe',
    value: (e) => {
      const r = e.sets.map((s) => s.rpe).filter(defined)
      return r.length ? r1(sum(r) / r.length) : undefined
    }
  }
]

export const metricByKey = (k: MetricKey) => METRICS.find((m) => m.key === k)!

export function availableMetrics(entries: MovementEntry[]): Metric[] {
  return METRICS.filter((m) => entries.some((e) => m.value(e) !== undefined))
}

/** Métrique proposée par défaut : reps max pour un "max reps", sinon la première pertinente. */
export function defaultMetric(entries: MovementEntry[]): Metric | undefined {
  const avail = availableMetrics(entries)
  if (entries.some((e) => e.sets.some((s) => s.maxReps))) {
    const m = avail.find((x) => x.key === 'maxReps')
    if (m) return m
  }
  return avail[0]
}

// ---------- affichage ----------

const n = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',')

export function formatValue(unit: Unit, v: number): string {
  switch (unit) {
    case 'kg':
      return `${n(v)} kg`
    case 'reps':
      return `${n(v)} reps`
    case 'm':
      return `${n(v)} m`
    case 'time':
      return formatTime(v)
    case 'pace':
      return `${formatTime(v)} /500 m`
    case 'W':
      return `${n(v)} W`
    case 'rpe':
      return `${n(v)}/10`
    case 'level':
      return n(v)
  }
}

/** Valeur courte pour les axes. */
export const formatShort = (unit: Unit, v: number) => (unit === 'pace' || unit === 'time' ? formatTime(v) : n(v))

export function formatDeltaValue(unit: Unit, d: number): string {
  const sign = d > 0 ? '+' : d < 0 ? '−' : '±'
  const a = Math.abs(d)
  switch (unit) {
    case 'kg':
      return `${sign}${n(a)} kg`
    case 'reps':
      return `${sign}${n(a)}`
    case 'm':
      return `${sign}${n(a)} m`
    case 'time':
    case 'pace':
      return `${sign}${n(a)} s`
    case 'W':
      return `${sign}${n(a)} W`
    default:
      return `${sign}${n(a)}`
  }
}

export const dateShort = (t: number) => {
  const d = new Date(t)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('fr-FR', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: '2-digit' })
}

/** "3 × 15 reps · 30 kg" : regroupe les séries identiques consécutives. */
export function summarizeSets(sets: WorkoutStep[]): string {
  const lines = sets.map((s) => formatActual(s) || '—')
  const out: string[] = []
  for (let i = 0; i < lines.length; ) {
    let j = i
    while (j + 1 < lines.length && lines[j + 1] === lines[i]) j++
    out.push(j > i ? `${j - i + 1} × ${lines[i]}` : lines[i])
    i = j + 1
  }
  return out.join(' / ')
}

export const entryRpe = (e: MovementEntry) => metricByKey('avgRpe').value(e)

// ---------- indication pour la charge ----------

export interface Hint {
  tone: 'up' | 'hold' | 'neutral'
  text: string
}

/**
 * Indication sobre pour décider de la charge suivante, d'après la dernière séance :
 * séries prévues réussies + ressenti. Ce n'est qu'un repère, jamais une consigne.
 */
export function progressionHint(entries: MovementEntry[]): Hint | undefined {
  const last = entries[entries.length - 1]
  if (!last) return undefined
  const loaded = last.sets.filter((s) => (s.actual.load ?? 0) > 0 && (s.actual.reps ?? 0) > 0)
  if (!loaded.length) return undefined
  const load = Math.max(...loaded.map((s) => s.actual.load!))
  const unit = last.sets[0].loadLabel && last.sets[0].loadLabel !== 'total' ? ` (${last.sets[0].loadLabel})` : ''
  const planned = loaded.filter((s) => s.planned.reps !== undefined && !s.maxReps)
  const allHit = planned.length > 0 && planned.every((s) => s.actual.reps! >= s.planned.reps!)
  const missed = planned.some((s) => s.actual.reps! < s.planned.reps!)
  const rpe = entryRpe(last)

  if (missed) return { tone: 'hold', text: `Des reps prévues n'ont pas été atteintes à ${n(load)} kg${unit} : garde cette charge.` }
  if (rpe !== undefined && rpe >= 9) return { tone: 'hold', text: `Ressenti moyen ${n(rpe)}/10 à ${n(load)} kg${unit} : garde cette charge.` }
  if (rpe !== undefined && rpe <= 7 && (allHit || planned.length === 0)) {
    return {
      tone: 'up',
      text: `${allHit ? 'Toutes les reps prévues faites' : 'Séries terminées'}, ressenti moyen ${n(rpe)}/10 à ${n(load)} kg${unit} : tu peux tenter ${n(load + 2.5)} kg.`
    }
  }
  return {
    tone: 'neutral',
    text: rpe === undefined
      ? `Dernière fois à ${n(load)} kg${unit}, sans ressenti noté : à toi de juger.`
      : `Dernière fois à ${n(load)} kg${unit}, ressenti moyen ${n(rpe)}/10 : à toi de juger.`
  }
}
