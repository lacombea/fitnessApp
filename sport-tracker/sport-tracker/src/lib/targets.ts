import { formatDelta, formatField } from './format'
import type { FieldKey, Target, Variable } from './types'

export type VarMap = Map<string, Variable>

export const varMap = (vars: Variable[]): VarMap => new Map(vars.map((v) => [v.id, v]))

/** Valeur numérique d'une cible, ou undefined si la variable n'est pas renseignée. */
export function resolveTarget(t: Target | undefined, vars: VarMap): number | undefined {
  if (!t) return undefined
  if (t.kind === 'fixed') return t.value
  const v = vars.get(t.varId)
  if (!v || v.deleted || v.value === undefined) return undefined
  const r = v.value * t.mult + t.add
  return Math.round(r * 1000) / 1000
}

/** Texte de la formule, ex. "Allure course rameur +5 s" ou "2 × Poids de corps". */
export function describeFormula(field: FieldKey, t: Extract<Target, { kind: 'var' }>, vars: VarMap): string {
  const name = vars.get(t.varId)?.name ?? 'variable supprimée'
  const mult = t.mult === 1 ? name : `${String(t.mult).replace('.', ',')} × ${name}`
  return t.add === 0 ? mult : `${mult} ${formatDelta(field, t.add)}`
}

/**
 * Ce qui est affiché en séance : toujours la valeur calculée en premier,
 * pour ne jamais avoir à faire le calcul. La formule suit entre parenthèses.
 */
export function describeTarget(field: FieldKey, t: Target | undefined, vars: VarMap): string | undefined {
  if (!t) return undefined
  if (t.kind === 'fixed') return formatField(field, t.value)
  const r = resolveTarget(t, vars)
  const formula = describeFormula(field, t, vars)
  return r === undefined ? `${formula} (à renseigner)` : `${formatField(field, r)} (${formula})`
}
