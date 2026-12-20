import { formatDuration, formatTime } from './format'
import { describeTarget, type VarMap } from './targets'
import {
  EQUIPMENT_LABEL,
  FIELD_ORDER,
  type Block,
  type BlockKind,
  type Movement,
  type Session,
  type SessionItem
} from './types'

export const uid = () => crypto.randomUUID()

export function newBlock(kind: BlockKind): Block {
  const base = { id: uid(), kind, items: [] as SessionItem[] }
  if (kind === 'sets') return { ...base, sets: 4, restSec: 90 }
  if (kind === 'circuit') return { ...base, rounds: 3, restSec: 120 }
  return { ...base, timeCapSec: 600 }
}

export function newItem(m: Movement): SessionItem {
  return { id: uid(), movementId: m.id, equipment: m.defaultEquipment ?? m.equipments[0], targets: {} }
}

export function newSession(): Session {
  return { id: uid(), name: '', blocks: [], updatedAt: Date.now() }
}

/** "Rameur (Ergo) : 500 m · 2:05 /500 m (Allure course +5 s)" */
export function describeItem(item: SessionItem, movements: Map<string, Movement>, vars: VarMap): string {
  const m = movements.get(item.movementId)
  if (!m) return 'Mouvement supprimé'
  const showEq = m.equipments.length > 1 && item.equipment
  const head = showEq ? `${m.name} (${EQUIPMENT_LABEL[item.equipment!]})` : m.name
  const parts: string[] = []
  for (const f of FIELD_ORDER) {
    if (!m.fields.includes(f) && !(item.maxReps && f === 'time')) continue
    if (f === 'reps' && item.maxReps) {
      parts.push('max reps')
      continue
    }
    const d = describeTarget(f, item.targets[f], vars)
    if (d) parts.push(d)
  }
  return parts.length ? `${head} : ${parts.join(' · ')}` : head
}

export function describeBlockHeader(b: Block): string {
  const rest = b.restSec ? ` · repos ${formatTime(b.restSec)}` : ''
  if (b.kind === 'sets') return `${b.sets ?? 1} séries${rest}`
  if (b.kind === 'circuit') return `Circuit ${b.rounds ?? 1} tours${rest}`
  return `AMRAP ${formatDuration(b.timeCapSec ?? 0)}`
}

export function move<T>(list: T[], index: number, dir: -1 | 1): T[] {
  const j = index + dir
  if (j < 0 || j >= list.length) return list
  const out = [...list]
  ;[out[index], out[j]] = [out[j], out[index]]
  return out
}
