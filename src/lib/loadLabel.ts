import type { EquipmentKey, Movement } from './types'

/**
 * Libellé affiché à côté de la charge, pour ne jamais avoir à calculer en séance :
 * - doubles KB / haltères : par KB / par haltère
 * - farmer carry : par main
 * - le reste : total
 */
export function loadLabel(m: Pick<Movement, 'loadPerHand'>, equipment?: EquipmentKey): string {
  if (m.loadPerHand) return 'par main'
  if (equipment === 'kb') return 'par KB'
  if (equipment === 'db') return 'par haltère'
  return 'total'
}
