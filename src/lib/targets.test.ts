import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { formatDelta, formatTime, parseTime } from './format'
import { describeBlockHeader, describeItem, move, newBlock } from './session'
import { describeTarget, resolveTarget, varMap } from './targets'
import { AppDB, duplicateSession, exportAll, importAll, saveSession, saveVariable, seedVariablesIfNeeded } from './db'
import type { Movement, Session, Variable } from './types'

const pdc: Variable = { id: 'pdc', name: 'Poids de corps', field: 'load', value: 80, updatedAt: 1 }
const course: Variable = { id: 'c', name: 'Allure course rameur', field: 'pace500', value: 120, updatedAt: 1 }
const vars = varMap([pdc, course])

describe('temps', () => {
  it('parse et formate', () => {
    expect(parseTime('2:05')).toBe(125)
    expect(parseTime('125')).toBe(125)
    expect(parseTime('1:02:03')).toBe(3723)
    expect(parseTime('2:75')).toBeUndefined()
    expect(parseTime('abc')).toBeUndefined()
    expect(formatTime(125)).toBe('2:05')
    expect(formatTime(125.5)).toBe('2:05.5')
    expect(formatTime(3723)).toBe('1:02:03')
  })
})

describe('cibles avec formule', () => {
  it('allure de course + 5 s', () => {
    const t = { kind: 'var', varId: 'c', mult: 1, add: 5 } as const
    expect(resolveTarget(t, vars)).toBe(125)
    expect(describeTarget('pace500', t, vars)).toBe('2:05 /500 m (Allure course rameur +5 s)')
  })
  it('2 × poids de corps', () => {
    const t = { kind: 'var', varId: 'pdc', mult: 2, add: 0 } as const
    expect(resolveTarget(t, vars)).toBe(160)
    expect(describeTarget('load', t, vars)).toBe('160 kg (2 × Poids de corps)')
  })
  it('variable non renseignée => à renseigner, jamais de faux calcul', () => {
    const v = varMap([{ ...pdc, value: undefined }])
    const t = { kind: 'var', varId: 'pdc', mult: 2, add: 0 } as const
    expect(resolveTarget(t, v)).toBeUndefined()
    expect(describeTarget('load', t, v)).toContain('à renseigner')
  })
  it('valeur fixe et delta', () => {
    expect(describeTarget('distance', { kind: 'fixed', value: 500 }, vars)).toBe('500 m')
    expect(formatDelta('pace500', -3)).toBe('-3 s')
  })
})

describe('séance', () => {
  const rameur: Movement = { id: 'r', familyId: 'f', name: 'Rameur', fields: ['distance', 'time', 'pace500'], equipments: ['ergo'], updatedAt: 1 }
  const lunges: Movement = { id: 'l', familyId: 'f', name: 'Fentes avant', fields: ['reps', 'load'], equipments: ['kb', 'db'], updatedAt: 1 }
  const mv = new Map([rameur, lunges].map((m) => [m.id, m]))

  it('décrit un exercice avec cible calculée', () => {
    const d = describeItem(
      { id: 'i', movementId: 'r', targets: { distance: { kind: 'fixed', value: 500 }, pace500: { kind: 'var', varId: 'c', mult: 1, add: 5 } } },
      mv,
      vars
    )
    expect(d).toBe('Rameur : 500 m · 2:05 /500 m (Allure course rameur +5 s)')
  })
  it('max reps sur une durée', () => {
    const d = describeItem(
      { id: 'i', movementId: 'l', equipment: 'kb', maxReps: true, targets: { time: { kind: 'fixed', value: 60 }, load: { kind: 'fixed', value: 16 } } },
      mv,
      vars
    )
    expect(d).toBe('Fentes avant (Kettlebell) : max reps · 16 kg · 1:00')
  })
  it('en-têtes de blocs et réordonnancement', () => {
    expect(describeBlockHeader({ ...newBlock('sets'), sets: 5, restSec: 90 })).toBe('5 séries · repos 1:30')
    expect(describeBlockHeader({ ...newBlock('amrap'), timeCapSec: 600 })).toBe('AMRAP 10 min')
    expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
  })
})

describe('persistance séances', () => {
  it('sauvegarde, duplique, exporte et réimporte séances et variables', async () => {
    const a = new AppDB('t-sess-a')
    const b = new AppDB('t-sess-b')
    await seedVariablesIfNeeded(a)
    await seedVariablesIfNeeded(a)
    expect(await a.variables.count()).toBe(3)
    await saveVariable({ name: 'Watts ref', field: 'watts', value: 250 }, a)
    const s: Session = { id: 's1', name: 'Jeudi', blocks: [{ ...newBlock('sets'), items: [{ id: 'x', movementId: 'm', targets: {} }] }], updatedAt: 1 }
    await saveSession(s, a)
    const copyId = (await duplicateSession('s1', a))!
    const copy = (await a.sessions.get(copyId))!
    expect(copy.name).toBe('Jeudi (copie)')
    expect(copy.blocks[0].id).not.toBe(s.blocks[0].id)
    expect(copy.blocks[0].items[0].id).not.toBe('x')
    const r = await importAll(JSON.parse(JSON.stringify(await exportAll(a))), b)
    expect(r.sessions).toBe(2)
    expect(r.variables).toBe(4)
    await seedVariablesIfNeeded(b) // ne re-seed pas une base restaurée
    expect(await b.variables.count()).toBe(4)
  })
})
