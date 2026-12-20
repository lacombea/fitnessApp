import { parseNumber } from '../lib/format'
import ValueInput from './ValueInput'

/** Gros boutons − / + pour ajuster reps et charge d'une main en salle. */
export default function Stepper({
  value,
  step,
  onChange,
  suffix
}: {
  value: number | undefined
  step: number
  onChange: (v: number | undefined) => void
  suffix?: string
}) {
  const bump = (d: number) => onChange(Math.max(0, Math.round(((value ?? 0) + d) * 100) / 100))
  const btn = 'h-12 w-14 shrink-0 rounded-xl border border-slate-700 bg-slate-800 text-2xl text-slate-200 active:bg-slate-700'
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="Moins" className={btn} onClick={() => bump(-step)}>
        −
      </button>
      <ValueInput
        className="min-w-0 flex-1"
        value={value}
        parse={parseNumber}
        format={(v) => (v === undefined ? '' : String(v).replace('.', ','))}
        suffix={suffix}
        placeholder="—"
        onChange={onChange}
      />
      <button type="button" aria-label="Plus" className={btn} onClick={() => bump(step)}>
        +
      </button>
    </div>
  )
}
