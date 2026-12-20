import { formatInput, isTimeField, parseInput, parseNumber } from '../lib/format'
import { describeTarget, resolveTarget, varMap } from '../lib/targets'
import { BOX_HEIGHT_LABEL, FIELD_META, type BoxHeight, type FieldKey, type Target, type Variable } from '../lib/types'
import ValueInput from './ValueInput'

const BOX: BoxHeight[] = ['low', 'medium', 'high']

const unitOf = (f: FieldKey) => (isTimeField(f) ? 's' : FIELD_META[f].unit)

const parseDelta = (s: string) => parseNumber(s.trim().replace(/^\+/, ''))
const fmtDelta = (v: number | undefined) => (v === undefined ? '' : String(v).replace('.', ','))

export default function TargetInput({
  field,
  label,
  target,
  onChange,
  variables
}: {
  field: FieldKey
  label?: string
  target: Target | undefined
  onChange: (t: Target | undefined) => void
  variables: Variable[]
}) {
  const vars = variables.filter((v) => !v.deleted).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const compatible = vars.filter((v) => v.field === field)
  const vm = varMap(vars)
  const isVar = target?.kind === 'var'
  const canFormula = field !== 'boxHeight' && compatible.length > 0

  function toggleMode() {
    if (isVar) {
      const r = resolveTarget(target, vm)
      onChange(r === undefined ? undefined : { kind: 'fixed', value: r })
    } else if (compatible[0]) {
      onChange({ kind: 'var', varId: compatible[0].id, mult: 1, add: 0 })
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-800/30 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium text-slate-300">{label ?? FIELD_META[field].label}</span>
        {field !== 'boxHeight' && (isVar || canFormula) && (
          <button
            type="button"
            onClick={toggleMode}
            className={`h-9 rounded-full border px-3 text-xs font-medium ${
              isVar ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-700 text-slate-400'
            }`}
          >
            {isVar ? 'Formule' : 'Valeur fixe'}
          </button>
        )}
      </div>

      {field === 'boxHeight' ? (
        <div className="flex gap-2">
          {BOX.map((b, i) => {
            const active = target?.kind === 'fixed' && target.value === i
            return (
              <button
                key={b}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(active ? undefined : { kind: 'fixed', value: i })}
                className={`h-11 flex-1 rounded-xl border text-sm font-medium ${
                  active ? 'border-sky-400 bg-sky-400/20 text-sky-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                {BOX_HEIGHT_LABEL[b]}
              </button>
            )
          })}
        </div>
      ) : isVar ? (
        <div className="space-y-2">
          <select
            value={target.varId}
            onChange={(e) => onChange({ ...target, varId: e.target.value })}
            className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3"
          >
            {compatible.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
            {!compatible.some((v) => v.id === target.varId) && <option value={target.varId}>(variable supprimée)</option>}
          </select>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">×</span>
            <ValueInput
              className="w-24"
              value={target.mult}
              parse={parseNumber}
              format={fmtDelta}
              onChange={(v) => onChange({ ...target, mult: v ?? 1 })}
            />
            <span className="text-slate-500">+</span>
            <ValueInput
              className="flex-1"
              value={target.add}
              parse={parseDelta}
              format={fmtDelta}
              suffix={unitOf(field)}
              placeholder="0"
              onChange={(v) => onChange({ ...target, add: v ?? 0 })}
            />
          </div>
          <p className="text-sm text-amber-200">= {describeTarget(field, target, vm)}</p>
        </div>
      ) : (
        <ValueInput
          value={target?.kind === 'fixed' ? target.value : undefined}
          parse={(s) => parseInput(field, s)}
          format={(v) => formatInput(field, v)}
          suffix={unitOf(field)}
          placeholder={isTimeField(field) ? 'm:ss' : '—'}
          onChange={(v) => onChange(v === undefined ? undefined : { kind: 'fixed', value: v })}
        />
      )}
    </div>
  )
}
