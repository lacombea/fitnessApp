import { describe, expect, it } from 'vitest'
import { availableMetrics, collectEntries, defaultMetric, metricByKey, progressionHint, summarizeSets } from './progress'
import type { Workout, WorkoutStep } from './types'

let id = 0
const step = (movementId: string, actual: WorkoutStep['actual'], extra: Partial<WorkoutStep> = {}): WorkoutStep => ({
  id: String(id++),
  blockId: 'b',
  blockKind: 'sets',
  label: 'Série',
  index: 1,
  movementId,
  movementName: movementId,
  fields: ['reps', 'load'],
  planned: {},
  plannedText: '',
  actual,
  done: true,
  ...extra
})
const wk = (date: number, steps: WorkoutStep[], finished = true): Workout => ({
  id: `w${date}`,
  sessionId: 's',
  sessionName: 'S',
  startedAt: date,
  finishedAt: finished ? date + 1 : undefined,
  cursor: 0,
  steps,
  updatedAt: date
})

describe('entrées', () => {
  it('ignore les séances non terminées, les étapes non faites ; trie par date', () => {
    const w = [
      wk(200, [step('hip', { reps: 15, load: 32.5 })]),
      wk(100, [step('hip', { reps: 15, load: 30 }), step('hip', { reps: 1 }, { done: false })]),
      wk(300, [step('hip', { reps: 15, load: 40 })], false)
    ]
    const e = collectEntries(w, 'hip')
    expect(e.map((x) => x.date)).toEqual([100, 200])
    expect(e[0].sets).toHaveLength(1)
  })
})

describe('métriques', () => {
  const hip = collectEntries([wk(1, [step('hip', { reps: 15, load: 30 }), step('hip', { reps: 12, load: 35 })])], 'hip')[0]
  it('charge max, 1RM estimé (Epley), volume, reps', () => {
    expect(metricByKey('topLoad').value(hip)).toBe(35)
    expect(metricByKey('e1rm').value(hip)).toBe(49) // 35 × (1 + 12/30)
    expect(metricByKey('volume').value(hip)).toBe(15 * 30 + 12 * 35)
    expect(metricByKey('totalReps').value(hip)).toBe(27)
    expect(metricByKey('maxReps').value(hip)).toBe(15)
  })
  it('allure moyenne pondérée par la distance', () => {
    const row = collectEntries(
      [wk(1, [step('r', { distance: 1000, time: 300 }), step('r', { distance: 500, time: 160 })])],
      'r'
    )[0]
    // 460 s pour 1500 m => 153,3 s / 500 m
    expect(metricByKey('avgPace').value(row)).toBe(153.3)
    expect(metricByKey('bestPace').value(row)).toBe(150)
  })
  it('métriques proposées selon les données', () => {
    const keys = availableMetrics([hip]).map((m) => m.key)
    expect(keys).toContain('topLoad')
    expect(keys).not.toContain('avgPace')
    expect(defaultMetric([hip])!.key).toBe('topLoad')
    const gob = collectEntries([wk(1, [step('g', { reps: 12, load: 16 }, { maxReps: true })])], 'g')
    expect(defaultMetric(gob)!.key).toBe('maxReps')
  })
  it('sépare les équipements d’un même mouvement', () => {
    const e = collectEntries(
      [wk(1, [step('l', { reps: 10 }, { equipment: 'kb' }), step('l', { reps: 10 }, { equipment: 'db' })])],
      'l'
    )
    expect(e).toHaveLength(2)
  })
})

describe('résumé de séries', () => {
  it('regroupe les séries identiques', () => {
    const s = [1, 2, 3].map(() => step('hip', { reps: 15, load: 30 })).concat(step('hip', { reps: 12, load: 30 }))
    expect(summarizeSets(s)).toBe('3 × 15 reps · 30 kg / 12 reps · 30 kg')
  })
})

describe('indication de charge', () => {
  const run = (acts: Array<{ reps: number; rpe?: number }>, planned = 15) =>
    collectEntries([wk(1, acts.map((a) => step('hip', { reps: a.reps, load: 30 }, { planned: { reps: planned }, rpe: a.rpe })))], 'hip')
  it('monte quand tout est réussi et facile', () => {
    const h = progressionHint(run([{ reps: 15, rpe: 6 }, { reps: 15, rpe: 7 }, { reps: 15, rpe: 7 }]))!
    expect(h.tone).toBe('up')
    expect(h.text).toContain('32,5 kg')
  })
  it('garde si des reps manquent ou si c’est dur', () => {
    expect(progressionHint(run([{ reps: 15, rpe: 6 }, { reps: 12, rpe: 6 }]))!.tone).toBe('hold')
    expect(progressionHint(run([{ reps: 15, rpe: 9 }]))!.tone).toBe('hold')
  })
  it('reste neutre sans ressenti, et muet sans historique', () => {
    expect(progressionHint(run([{ reps: 15 }]))!.tone).toBe('neutral')
    expect(progressionHint([])).toBeUndefined()
  })
})
