import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SEED_CATALOG } from './catalog'
import { AppDB, saveWorkout } from './db'
import { applyEdit, buildWorkout, findPrevious, formatActual, formatPrevious } from './workout'
import type { Movement, Session, Variable, Workout } from './types'

const mk = (name: string): Movement => {
  const f = SEED_CATALOG.flatMap((x) => x.movements).find((m) => m.name === name)!
  return { id: name, familyId: 'f', updatedAt: 1, ...f }
}
const movements = ['Rameur', 'Hip thrust', 'Goblet squat'].map(mk)
const vars: Variable[] = []

// La séance de l'exemple : rameur 10 min à 2:40 + 3×15 hip thrust 30 kg + 8 × 25 s de goblet squat
const session: Session = {
  id: 's',
  name: 'Test',
  updatedAt: 1,
  blocks: [
    {
      id: 'b1',
      kind: 'sets',
      sets: 1,
      items: [{ id: 'i1', movementId: 'Rameur', targets: { time: { kind: 'fixed', value: 600 }, pace500: { kind: 'fixed', value: 160 } } }]
    },
    {
      id: 'b2',
      kind: 'sets',
      sets: 3,
      items: [{ id: 'i2', movementId: 'Hip thrust', targets: { reps: { kind: 'fixed', value: 15 }, load: { kind: 'fixed', value: 30 } } }]
    },
    {
      id: 'b3',
      kind: 'sets',
      sets: 8,
      items: [{ id: 'i3', movementId: 'Goblet squat', equipment: 'kb', maxReps: true, targets: { time: { kind: 'fixed', value: 25 } } }]
    }
  ]
}

describe('génération des étapes', () => {
  const w = buildWorkout(session, movements, vars, [])
  it('1 rameur + 3 hip thrust + 8 goblet', () => {
    expect(w.steps.map((s) => s.movementName)).toEqual([
      'Rameur',
      ...Array(3).fill('Hip thrust'),
      ...Array(8).fill('Goblet squat')
    ])
    expect(w.steps[1].label).toBe('Série 1/3')
    expect(w.steps[3].label).toBe('Série 3/3')
  })
  it('pré-remplit le prévu et calcule la distance du rameur', () => {
    // 10 min à 2:40 /500 m => 1875 m
    expect(w.steps[0].actual).toMatchObject({ time: 600, pace500: 160, distance: 1875 })
    expect(w.steps[1].actual).toMatchObject({ reps: 15, load: 30 })
  })
  it('max reps : durée prévue, reps à saisir', () => {
    const g = w.steps[4]
    expect(g.actual.time).toBe(25)
    expect(g.actual.reps).toBeUndefined()
    expect(g.maxReps).toBe(true)
  })
})

describe('allure calculée', () => {
  const rameur = buildWorkout(session, movements, vars, []).steps[0]
  it('je saisis la distance faite : l’allure suit', () => {
    const s = applyEdit(rameur, 'distance', 1900)
    expect(s.actual.time).toBe(600)
    expect(s.actual.pace500).toBe(157.9) // 2:37.9 /500 m
  })
  it('je change le temps : l’allure suit, la distance reste', () => {
    const s = applyEdit(applyEdit(rameur, 'distance', 2000), 'time', 570)
    expect(s.actual.distance).toBe(2000)
    expect(s.actual.pace500).toBe(142.5)
  })
  it('je saisis l’allure faite : le temps suit (distance fixée)', () => {
    const s = applyEdit(applyEdit(rameur, 'distance', 2000), 'pace500', 150)
    expect(s.actual.distance).toBe(2000)
    expect(s.actual.time).toBe(600)
  })
  it('un champ vidé ne casse rien', () => {
    const s = applyEdit(rameur, 'distance', undefined)
    expect(s.actual.distance).toBeUndefined()
    expect(s.actual.time).toBe(600)
  })
  it('hors rameur : pas de calcul', () => {
    const hip = buildWorkout(session, movements, vars, []).steps[1]
    expect(applyEdit(hip, 'load', 35).actual).toMatchObject({ reps: 15, load: 35 })
  })
})

describe('dernière performance', () => {
  it('retrouve la même série la fois d’avant et préremplit la charge sans consigne', async () => {
    const d = new AppDB('t-workout')
    const first = buildWorkout(session, movements, vars, [])
    first.steps[1] = { ...first.steps[1], done: true }
    first.steps[2] = { ...first.steps[2], actual: { reps: 15, load: 35 }, rpe: 7, done: true }
    first.finishedAt = Date.now()
    await saveWorkout(first, d)
    const history = await d.workouts.toArray()
    const p = findPrevious(history, 'Hip thrust', undefined, 2)!
    expect(p.actual.load).toBe(35)
    expect(p.rpe).toBe(7)

    const noLoad: Session = {
      ...session,
      blocks: [{ id: 'b', kind: 'sets', sets: 3, items: [{ id: 'i', movementId: 'Hip thrust', targets: { reps: { kind: 'fixed', value: 12 } } }] }]
    }
    const next = buildWorkout(noLoad, movements, vars, history)
    expect(next.steps[1].actual.load).toBe(35) // série 2 : dernière charge reprise
    expect(next.steps[0].actual.load).toBe(30) // série 1 : celle de la dernière fois
    expect(formatPrevious(next.steps[1])).toContain('35 kg')
    expect(formatActual(next.steps[1])).toBe('12 reps · 35 kg')
  })
  it('ignore les séances non terminées', () => {
    const w: Workout = { ...buildWorkout(session, movements, vars, []) }
    w.steps[1] = { ...w.steps[1], done: true }
    expect(findPrevious([w], 'Hip thrust', undefined, 1)).toBeUndefined()
  })
})
