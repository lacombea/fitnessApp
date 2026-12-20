import { useState } from 'react'

/** Champ texte qui accepte une saisie partielle ("2:", "12,") sans casser la valeur. */
export default function ValueInput({
  value,
  onChange,
  parse,
  format,
  placeholder,
  suffix,
  className = ''
}: {
  value: number | undefined
  onChange: (v: number | undefined) => void
  parse: (s: string) => number | undefined
  format: (v: number | undefined) => string
  placeholder?: string
  suffix?: string
  className?: string
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const shown = editing ?? format(value)
  const invalid = editing !== null && editing.trim() !== '' && parse(editing) === undefined

  return (
    <div className={`relative ${className}`}>
      <input
        inputMode="decimal"
        value={shown}
        placeholder={placeholder}
        onFocus={(e) => {
          setEditing(format(value))
          e.currentTarget.select()
        }}
        onBlur={() => setEditing(null)}
        onChange={(e) => {
          const t = e.target.value
          setEditing(t)
          if (t.trim() === '') onChange(undefined)
          else {
            const p = parse(t)
            if (p !== undefined) onChange(p)
          }
        }}
        className={`h-12 w-full rounded-xl border bg-slate-800 px-3 text-base outline-none focus:border-sky-400 ${
          invalid ? 'border-red-400' : 'border-slate-700'
        } ${suffix ? 'pr-12' : ''}`}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">
          {suffix}
        </span>
      )}
    </div>
  )
}
