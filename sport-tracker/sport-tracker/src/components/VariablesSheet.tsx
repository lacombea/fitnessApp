import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, deleteVariable, saveVariable } from '../lib/db'
import { formatInput, isTimeField, parseInput } from '../lib/format'
import { FIELD_META, type FieldKey, type Variable } from '../lib/types'
import Sheet from './Sheet'
import ValueInput from './ValueInput'

const KINDS: FieldKey[] = ['load', 'pace500', 'time', 'distance', 'watts', 'reps']
const KIND_LABEL: Record<string, string> = {
  load: 'Poids (kg)',
  pace500: 'Allure /500 m',
  time: 'Temps',
  distance: 'Distance (m)',
  watts: 'Puissance (W)',
  reps: 'Répétitions'
}

function Row({ v }: { v: Variable }) {
  return (
    <li className="rounded-xl border border-slate-800 bg-slate-800/40 p-3">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <div className="font-medium">{v.name}</div>
          <div className="text-xs text-slate-500">{KIND_LABEL[v.field] ?? FIELD_META[v.field].label}</div>
        </div>
        <button
          onClick={() => confirm(`Supprimer « ${v.name} » ?`) && deleteVariable(v.id)}
          aria-label="Supprimer"
          className="h-10 w-10 rounded-full text-slate-500 active:bg-slate-800"
        >
          🗑
        </button>
      </div>
      <ValueInput
        value={v.value}
        parse={(s) => parseInput(v.field, s)}
        format={(x) => formatInput(v.field, x)}
        placeholder={isTimeField(v.field) ? 'm:ss — à renseigner' : 'à renseigner'}
        onChange={(value) => saveVariable({ ...v, value })}
      />
    </li>
  )
}

/** Valeurs de référence personnelles, utilisées par les formules des séances. */
export default function VariablesSheet({ onClose }: { onClose: () => void }) {
  const variables = (useLiveQuery(() => db.variables.filter((v) => !v.deleted).toArray(), []) ?? [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const [name, setName] = useState('')
  const [field, setField] = useState<FieldKey>('load')

  async function add() {
    if (!name.trim()) return
    await saveVariable({ name: name.trim(), field })
    setName('')
  }

  return (
    <Sheet title="Références" onClose={onClose}>
      <div className="space-y-5 px-4 py-5">
        <p className="text-sm text-slate-400">
          Tes valeurs de référence (poids de corps, allure de course…). Les consignes du coach s'y rattachent : en
          séance, tu vois directement la valeur calculée. Si tu changes une référence, toutes tes séances suivent.
        </p>
        <ul className="space-y-3">
          {variables.map((v) => (
            <Row key={v.id} v={v} />
          ))}
        </ul>
        <div className="space-y-3 rounded-xl border border-dashed border-slate-700 p-3">
          <div className="text-sm font-medium text-slate-300">Nouvelle référence</div>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. Watts assault bike"
            className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 outline-none focus:border-sky-400"
          />
          <select
            value={field}
            onChange={(e) => setField(e.target.value as FieldKey)}
            className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
          <button onClick={add} className="h-12 w-full rounded-xl bg-sky-500 font-semibold text-slate-950 active:bg-sky-400">
            Ajouter
          </button>
        </div>
      </div>
    </Sheet>
  )
}
