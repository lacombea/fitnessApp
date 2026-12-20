// Modèle de données — pensé "sync-ready" : ids uuid, updatedAt, suppression logique.

export type FieldKey =
  | 'reps'
  | 'load'
  | 'distance'
  | 'time'
  | 'pace500'
  | 'watts'
  | 'boxHeight'
  | 'level'

export type EquipmentKey =
  | 'barbell'
  | 'kb'
  | 'db'
  | 'sandbag'
  | 'bodyweight'
  | 'machine'
  | 'wallball'
  | 'sled'
  | 'ergo'

export type BoxHeight = 'low' | 'medium' | 'high'

export interface Family {
  id: string
  name: string
  order: number
  updatedAt: number
  deleted?: boolean
}

export interface Movement {
  id: string
  familyId: string
  name: string
  /** Champs de saisie affichés pour ce mouvement */
  fields: FieldKey[]
  /** Équipements possibles, choisis à la saisie */
  equipments: EquipmentKey[]
  defaultEquipment?: EquipmentKey
  /** true => la charge est toujours notée "par main" (ex. farmer carry) */
  loadPerHand?: boolean
  notes?: string
  updatedAt: number
  deleted?: boolean
}

export interface FieldMeta {
  label: string
  unit?: string
  hint?: string
}

export const FIELD_META: Record<FieldKey, FieldMeta> = {
  reps: { label: 'Répétitions' },
  load: { label: 'Charge', unit: 'kg' },
  distance: { label: 'Distance', unit: 'm' },
  time: { label: 'Temps' },
  pace500: { label: 'Allure /500 m' },
  watts: { label: 'Puissance', unit: 'W' },
  boxHeight: { label: 'Hauteur de box', hint: 'basse / moyenne / grande' },
  level: { label: 'Vitesse', hint: 'de 0 à 20 (à vérifier)' }
}

export const FIELD_ORDER: FieldKey[] = [
  'reps',
  'load',
  'distance',
  'time',
  'pace500',
  'watts',
  'boxHeight',
  'level'
]

export const EQUIPMENT_LABEL: Record<EquipmentKey, string> = {
  barbell: 'Barre',
  kb: 'Kettlebell',
  db: 'Haltère',
  sandbag: 'Sac',
  bodyweight: 'Poids de corps',
  machine: 'Machine',
  wallball: 'Ballon',
  sled: 'Sled',
  ergo: 'Ergo'
}

export const EQUIPMENT_ORDER = Object.keys(EQUIPMENT_LABEL) as EquipmentKey[]

export const BOX_HEIGHT_LABEL: Record<BoxHeight, string> = {
  low: 'Basse',
  medium: 'Moyenne',
  high: 'Grande'
}

// ---------- Séances ----------

/** Variable de référence personnelle (poids de corps, allure de course rameur…). */
export interface Variable {
  id: string
  name: string
  /** Type de valeur : détermine où la variable peut servir comme cible */
  field: FieldKey
  value?: number
  updatedAt: number
  deleted?: boolean
}

/**
 * Cible d'un champ : valeur fixe, ou formule  variable × mult + add
 * ex. « allure de course + 5 s » = { varId, mult: 1, add: 5 }
 *     « 2 × poids de corps »     = { varId, mult: 2, add: 0 }
 */
export type Target =
  | { kind: 'fixed'; value: number }
  | { kind: 'var'; varId: string; mult: number; add: number }

export interface SessionItem {
  id: string
  movementId: string
  equipment?: EquipmentKey
  targets: Partial<Record<FieldKey, Target>>
  /** Max de reps sur la durée donnée (au lieu d'un nombre de reps imposé) */
  maxReps?: boolean
  note?: string
}

export type BlockKind = 'sets' | 'circuit' | 'amrap'

export interface Block {
  id: string
  kind: BlockKind
  title?: string
  /** sets : nombre de séries */
  sets?: number
  /** circuit : nombre de tours */
  rounds?: number
  /** amrap : durée en secondes */
  timeCapSec?: number
  /** repos entre séries / entre tours, en secondes */
  restSec?: number
  items: SessionItem[]
  note?: string
}

export interface Session {
  id: string
  name: string
  coachNotes?: string
  blocks: Block[]
  updatedAt: number
  deleted?: boolean
}

export const BLOCK_LABEL: Record<BlockKind, string> = {
  sets: 'Séries',
  circuit: 'Circuit',
  amrap: 'AMRAP'
}
export const BLOCK_HELP: Record<BlockKind, string> = {
  sets: 'Un exercice, plusieurs séries',
  circuit: 'Plusieurs exercices, plusieurs tours',
  amrap: 'Plusieurs exercices, un maximum de tours en un temps donné'
}

// ---------- Exécution d'une séance ----------

export interface PreviousResult {
  date: number
  actual: Partial<Record<FieldKey, number>>
  rpe?: number
}

export interface WorkoutStep {
  id: string
  blockId: string
  blockKind: BlockKind
  blockTitle?: string
  /** "Série 2/3", "Tour 1/3", "AMRAP 10 min" */
  label: string
  /** numéro de série / de tour (sert à retrouver la même série la fois d'avant) */
  index: number
  movementId?: string
  /** noms figés au démarrage : l'historique reste lisible si le catalogue change */
  movementName?: string
  equipment?: EquipmentKey
  equipmentLabel?: string
  loadLabel?: string
  /** champs à renseigner pour cette étape */
  fields: FieldKey[]
  maxReps?: boolean
  /** cibles résolues au démarrage (figées) */
  planned: Partial<Record<FieldKey, number>>
  plannedText: string
  coachNote?: string
  previous?: PreviousResult
  /** valeurs réellement faites (pré-remplies avec le prévu) */
  actual: Partial<Record<FieldKey, number>>
  /** ordre de saisie, du plus récent au plus ancien : sert au calcul distance/temps/allure */
  recency?: FieldKey[]
  rpe?: number
  comment?: string
  done?: boolean
  skipped?: boolean
  amrap?: { capSec: number; items: string[]; rounds?: number; extraReps?: number }
}

export interface Workout {
  id: string
  sessionId: string
  sessionName: string
  startedAt: number
  finishedAt?: number
  /** étape affichée (reprise après fermeture) */
  cursor: number
  steps: WorkoutStep[]
  rpe?: number
  comment?: string
  updatedAt: number
  deleted?: boolean
}
