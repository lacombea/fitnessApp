import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { AppDB, deleteMovement, exportAll, importAll, saveMovement, seedIfNeeded } from './db'
import { SEED_CATALOG } from './catalog'
import { loadLabel } from './loadLabel'

let n = 0
const fresh = () => new AppDB(`test-${n++}`)

describe('catalogue', () => {
  it('seed une seule fois', async () => {
    const d = fresh()
    await seedIfNeeded(d)
    await seedIfNeeded(d)
    const total = SEED_CATALOG.reduce((s, f) => s + f.movements.length, 0)
    expect(await d.movements.count()).toBe(total)
    expect(await d.families.count()).toBe(SEED_CATALOG.length)
  })

  it('chaque mouvement a des champs et des équipements cohérents', () => {
    for (const f of SEED_CATALOG)
      for (const m of f.movements) {
        expect(m.fields.length).toBeGreaterThan(0)
        expect(m.equipments.length).toBeGreaterThan(0)
        if (m.defaultEquipment) expect(m.equipments).toContain(m.defaultEquipment)
      }
  })

  it('respecte les champs demandés', () => {
    const get = (name: string) =>
      SEED_CATALOG.flatMap((f) => f.movements).find((m) => m.name === name)!
    expect(get('Rameur').fields).toEqual(['distance', 'time', 'pace500'])
    expect(get('Assault bike').fields).toEqual(['distance', 'time', 'watts'])
    expect(get('Assault bike').fields).not.toContain('pace500')
    expect(get('Burpee broad jumps').fields).not.toContain('load')
    expect(get('Step up').fields).toContain('boxHeight')
    expect(get('Machine à monter les marches').fields).toEqual(['time', 'level'])
    expect(get('Farmer carry').loadPerHand).toBe(true)
  })
})

describe('libellé de charge', () => {
  it('par KB / par haltère / par main / total', () => {
    expect(loadLabel({}, 'kb')).toBe('par KB')
    expect(loadLabel({}, 'db')).toBe('par haltère')
    expect(loadLabel({}, 'barbell')).toBe('total')
    expect(loadLabel({ loadPerHand: true }, 'kb')).toBe('par main')
  })
})

describe('sauvegarde', () => {
  it('suppression logique + export/import avec fusion par date', async () => {
    const a = fresh()
    const b = fresh()
    await seedIfNeeded(a)
    const fam = (await a.families.toArray())[0]
    const id = await saveMovement(
      { familyId: fam.id, name: 'Test', fields: ['reps'], equipments: ['bodyweight'] },
      a
    )
    const backup = await exportAll(a)
    const r = await importAll(JSON.parse(JSON.stringify(backup)), b)
    expect(r.movements).toBe(backup.movements.length)
    // ré-import : rien de nouveau
    expect((await importAll(backup, b)).movements).toBe(0)
    // la suppression se propage
    await deleteMovement(id, a)
    await importAll(await exportAll(a), b)
    expect((await b.movements.get(id))?.deleted).toBe(true)
    // une base restaurée n'est pas re-seedée
    await seedIfNeeded(b)
    expect(await b.families.count()).toBe(SEED_CATALOG.length)
  })

  it('refuse un fichier invalide', async () => {
    await expect(importAll({ foo: 1 }, fresh())).rejects.toThrow()
  })
})
