import Dexie, { type Table } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'
import { SEED_CATALOG } from './catalog'
import { DATABASE_URL } from './syncConfig'
import type { Family, Movement, Session, Variable, Workout } from './types'

interface Meta {
  key: string
  value: unknown
}

export class AppDB extends Dexie {
  families!: Table<Family, string>
  movements!: Table<Movement, string>
  /** données locales à l'appareil (jamais synchronisées : le préfixe $ l'indique à Dexie Cloud) */
  $local!: Table<Meta, string>
  variables!: Table<Variable, string>
  sessions!: Table<Session, string>
  workouts!: Table<Workout, string>

  constructor(name = 'sport-tracker', cloud = false) {
    super(name, cloud ? { addons: [dexieCloud] } : {})
    this.version(1).stores({
      families: 'id, order, updatedAt',
      movements: 'id, familyId, name, updatedAt',
      meta: 'key'
    })
    this.version(2).stores({
      families: 'id, order, updatedAt',
      movements: 'id, familyId, name, updatedAt',
      meta: 'key',
      variables: 'id, field, updatedAt',
      sessions: 'id, updatedAt'
    })
    this.version(3).stores({
      families: 'id, order, updatedAt',
      movements: 'id, familyId, name, updatedAt',
      meta: 'key',
      variables: 'id, field, updatedAt',
      sessions: 'id, updatedAt',
      workouts: 'id, sessionId, startedAt, finishedAt, updatedAt'
    })
    // v4 : les drapeaux locaux passent dans une table $local, exclue de la synchro
    this.version(4)
      .stores({
        families: 'id, order, updatedAt',
        movements: 'id, familyId, name, updatedAt',
        meta: 'key',
        $local: 'key',
        variables: 'id, field, updatedAt',
        sessions: 'id, updatedAt',
        workouts: 'id, sessionId, startedAt, finishedAt, updatedAt'
      })
      .upgrade(async (tx) => {
        const old = await tx.table('meta').toArray()
        if (old.length) await tx.table('$local').bulkPut(old)
      })
    this.version(5).stores({
      families: 'id, order, updatedAt',
      movements: 'id, familyId, name, updatedAt',
      meta: null,
      $local: 'key',
      variables: 'id, field, updatedAt',
      sessions: 'id, updatedAt',
      workouts: 'id, sessionId, startedAt, finishedAt, updatedAt'
    })
  }
}

// La synchro n'existe que dans le navigateur ; les tests utilisent une base sans addon.
export const db = new AppDB('sport-tracker', typeof window !== 'undefined')
// requireAuth:false => l'app marche hors ligne et sans compte ; on se connecte quand on veut.
if (typeof window !== 'undefined') db.cloud.configure({ databaseUrl: DATABASE_URL, requireAuth: false })

export const newId = () => crypto.randomUUID()

/**
 * Remplit le catalogue de départ. Sans `force`, seulement s'il n'a jamais été chargé.
 * N'est plus appelé automatiquement : avec la synchro, un nouvel appareil recevrait des
 * doublons. L'utilisateur le déclenche lui-même (voir loadStarter).
 */
export async function seedIfNeeded(d: AppDB = db, force = false): Promise<void> {
  await d.transaction('rw', d.families, d.movements, d.$local, async () => {
    if (!force && (await d.$local.get('seeded'))) return
    const now = Date.now()
    let order = 0
    for (const fam of SEED_CATALOG) {
      const familyId = newId()
      await d.families.add({ id: familyId, name: fam.name, order: order++, updatedAt: now })
      for (const m of fam.movements) {
        await d.movements.add({ id: newId(), familyId, updatedAt: now, ...m })
      }
    }
    await d.$local.put({ key: 'seeded', value: true })
  })
}

export async function saveMovement(
  m: Omit<Movement, 'id' | 'updatedAt'> & { id?: string },
  d: AppDB = db
): Promise<string> {
  const id = m.id ?? newId()
  await d.movements.put({ ...m, id, updatedAt: Date.now() })
  return id
}

export async function deleteMovement(id: string, d: AppDB = db): Promise<void> {
  await d.movements.update(id, { deleted: true, updatedAt: Date.now() })
}

export async function createFamily(name: string, d: AppDB = db): Promise<string> {
  const id = newId()
  const last = await d.families.orderBy('order').last()
  await d.families.add({ id, name: name.trim(), order: (last?.order ?? -1) + 1, updatedAt: Date.now() })
  return id
}

export async function renameFamily(id: string, name: string, d: AppDB = db): Promise<void> {
  await d.families.update(id, { name: name.trim(), updatedAt: Date.now() })
}

// --- Variables de référence ---

/** Variables proposées au premier lancement (valeurs vides, à renseigner). */
const DEFAULT_VARIABLES: Array<Pick<Variable, 'name' | 'field'>> = [
  { name: 'Poids de corps', field: 'load' },
  { name: 'Allure de course rameur', field: 'pace500' },
  { name: 'Allure de course ski', field: 'pace500' }
]

export async function seedVariablesIfNeeded(d: AppDB = db, force = false): Promise<void> {
  await d.transaction('rw', d.variables, d.$local, async () => {
    if (!force && (await d.$local.get('seeded-variables'))) return
    const now = Date.now()
    for (const v of DEFAULT_VARIABLES) await d.variables.add({ id: newId(), updatedAt: now, ...v })
    await d.$local.put({ key: 'seeded-variables', value: true })
  })
}

export async function saveVariable(
  v: Omit<Variable, 'id' | 'updatedAt'> & { id?: string },
  d: AppDB = db
): Promise<string> {
  const id = v.id ?? newId()
  await d.variables.put({ ...v, id, updatedAt: Date.now() })
  return id
}

export async function deleteVariable(id: string, d: AppDB = db): Promise<void> {
  await d.variables.update(id, { deleted: true, updatedAt: Date.now() })
}

// --- Séances ---

export async function saveSession(s: Session, d: AppDB = db): Promise<void> {
  await d.sessions.put({ ...s, updatedAt: Date.now() })
}

export async function deleteSession(id: string, d: AppDB = db): Promise<void> {
  await d.sessions.update(id, { deleted: true, updatedAt: Date.now() })
}

export async function duplicateSession(id: string, d: AppDB = db): Promise<string | undefined> {
  const s = await d.sessions.get(id)
  if (!s) return
  const copy: Session = {
    ...structuredClone(s),
    id: newId(),
    name: `${s.name} (copie)`,
    updatedAt: Date.now()
  }
  copy.blocks.forEach((b) => {
    b.id = newId()
    b.items.forEach((i) => (i.id = newId()))
  })
  await d.sessions.add(copy)
  return copy.id
}

/** Bouton « Charger le catalogue de départ » : uniquement sur une base vide. */
export async function loadStarter(d: AppDB = db): Promise<'loaded' | 'not-empty'> {
  const [fams, vars] = await Promise.all([d.families.count(), d.variables.count()])
  if (fams > 0) return 'not-empty'
  await seedIfNeeded(d, true)
  if (vars === 0) await seedVariablesIfNeeded(d, true)
  return 'loaded'
}

// --- Séances réalisées ---

export async function saveWorkout(w: Workout, d: AppDB = db): Promise<void> {
  await d.workouts.put({ ...w, updatedAt: Date.now() })
}

export async function deleteWorkout(id: string, d: AppDB = db): Promise<void> {
  await d.workouts.update(id, { deleted: true, updatedAt: Date.now() })
}

// --- Sauvegarde / restauration (en attendant la sync) ---

export interface Backup {
  app: 'sport-tracker'
  version: 3
  exportedAt: number
  families: Family[]
  movements: Movement[]
  variables: Variable[]
  sessions: Session[]
  workouts: Workout[]
}

export async function exportAll(d: AppDB = db): Promise<Backup> {
  return {
    app: 'sport-tracker',
    version: 3,
    exportedAt: Date.now(),
    families: await d.families.toArray(),
    movements: await d.movements.toArray(),
    variables: await d.variables.toArray(),
    sessions: await d.sessions.toArray(),
    workouts: await d.workouts.toArray()
  }
}

/** Fusion : pour chaque id, la version la plus récente (updatedAt) gagne. */
export async function importAll(data: unknown, d: AppDB = db): Promise<{ families: number; movements: number; sessions: number; variables: number; workouts: number }> {
  const b = data as Partial<Backup>
  if (!b || b.app !== 'sport-tracker' || !Array.isArray(b.families) || !Array.isArray(b.movements)) {
    throw new Error('Fichier de sauvegarde invalide')
  }
  let f = 0
  let m = 0
  let ses = 0
  let vr = 0
  let wk = 0
  await d.transaction('rw', [d.families, d.movements, d.$local, d.variables, d.sessions, d.workouts], async () => {
    for (const fam of b.families!) {
      const cur = await d.families.get(fam.id)
      if (!cur || cur.updatedAt < fam.updatedAt) {
        await d.families.put(fam)
        f++
      }
    }
    for (const mov of b.movements!) {
      const cur = await d.movements.get(mov.id)
      if (!cur || cur.updatedAt < mov.updatedAt) {
        await d.movements.put(mov)
        m++
      }
    }
    for (const v of b.variables ?? []) {
      const cur = await d.variables.get(v.id)
      if (!cur || cur.updatedAt < v.updatedAt) {
        await d.variables.put(v)
        vr++
      }
    }
    for (const x of b.sessions ?? []) {
      const cur = await d.sessions.get(x.id)
      if (!cur || cur.updatedAt < x.updatedAt) {
        await d.sessions.put(x)
        ses++
      }
    }
    for (const x of b.workouts ?? []) {
      const cur = await d.workouts.get(x.id)
      if (!cur || cur.updatedAt < x.updatedAt) {
        await d.workouts.put(x)
        wk++
      }
    }
    // une base restaurée ne doit pas être re-remplie par le catalogue de départ
    await d.$local.put({ key: 'seeded', value: true })
    await d.$local.put({ key: 'seeded-variables', value: true })
  })
  return { families: f, movements: m, sessions: ses, variables: vr, workouts: wk }
}
