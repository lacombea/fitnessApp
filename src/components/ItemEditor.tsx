import { useState } from 'react'
import { newItem } from '../lib/session'
import {
  EQUIPMENT_LABEL,
  FIELD_META,
  FIELD_ORDER,
  type Family,
  type FieldKey,
  type Movement,
  type SessionItem,
  type Target,
  type Variable
} from '../lib/types'
import MovementInsight from './MovementInsight'
import MovementPicker from './MovementPicker'
import MovementProgress from './MovementProgress'
import Sheet from './Sheet'
import TargetInput from './TargetInput'

export default function ItemEditor({
  item: initial,
  movements,
  families,
  variables,
  onSave,
  onClose
}: {
  item: SessionItem
  movements: Movement[]
  families: Family[]
  variables: Variable[]
  onSave: (i: SessionItem) => void
  onClose: () => void
}) {
  const [item, setItem] = useState(initial)
  const [changing, setChanging] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const movement = movements.find((m) => m.id === item.movementId)

  if (changing || !movement) {
    return (
      <MovementPicker
        families={families}
        movements={movements}
        onClose={() => (movement ? setChanging(false) : onClose())}
        onPick={(m) => {
          setItem({ ...newItem(m), id: item.id })
          setChanging(false)
        }}
      />
    )
  }

  const setTarget = (f: FieldKey, t: Target | undefined) => {
    const targets = { ...item.targets }
    if (t) targets[f] = t
    else delete targets[f]
    setItem({ ...item, targets })
  }

  const canMax = movement.fields.includes('reps')
  const max = canMax && !!item.maxReps
  // en mode max reps, la durée devient la consigne, même si le mouvement n'a pas de champ temps
  const fields = FIELD_ORDER.filter(
    (f) => (movement.fields.includes(f) || (max && f === 'time')) && !(max && f === 'reps')
  )

  return (
    <Sheet title="Exercice" onClose={onClose}>
      <div className="space-y-5 px-4 py-5 pb-32">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{movement.name}</div>
            <div className="text-xs text-slate-500">
              {families.find((f) => f.id === movement.familyId)?.name}
            </div>
          </div>
          <button
            onClick={() => setChanging(true)}
            className="h-11 rounded-xl border border-slate-700 px-4 text-sm text-slate-300 active:bg-slate-800"
          >
            Changer
          </button>
        </div>

        {movement.equipments.length > 1 && (
          <div>
            <div className="mb-2 text-sm font-medium text-slate-400">Équipement</div>
            <div className="flex flex-wrap gap-2">
              {movement.equipments.map((e) => (
                <button
                  key={e}
                  aria-pressed={item.equipment === e}
                  onClick={() => setItem({ ...item, equipment: e })}
                  className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
                    item.equipment === e
                      ? 'border-sky-400 bg-sky-400/20 text-sky-200'
                      : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {EQUIPMENT_LABEL[e]}
                </button>
              ))}
            </div>
          </div>
        )}

        <MovementInsight movementId={movement.id} equipment={item.equipment} onOpen={() => setShowHistory(true)} />

        {canMax && (
          <button
            aria-pressed={max}
            onClick={() => {
              const targets = { ...item.targets }
              if (!max) delete targets.reps
              setItem({ ...item, maxReps: !max, targets })
            }}
            className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 text-left ${
              max ? 'border-sky-400 bg-sky-400/15' : 'border-slate-700'
            }`}
          >
            <span>
              <span className="block font-medium">Max reps sur une durée</span>
              <span className="block text-xs text-slate-500">La consigne est un temps, pas un nombre de reps</span>
            </span>
            <span className="text-lg">{max ? '✓' : ''}</span>
          </button>
        )}

        <div className="space-y-3">
          {fields.map((f) => (
            <TargetInput
              key={f}
              field={f}
              label={max && f === 'time' ? 'Durée' : FIELD_META[f].label}
              target={item.targets[f]}
              onChange={(t) => setTarget(f, t)}
              variables={variables}
            />
          ))}
          <p className="text-xs text-slate-500">
            Laisse vide ce que le coach ne précise pas. Utilise « Formule » pour « allure de course + 5 s » ou « 2 × poids
            de corps » (variables à renseigner dans « Références »).
          </p>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-slate-400">Consigne / note</label>
          <textarea
            value={item.note ?? ''}
            onChange={(e) => setItem({ ...item, note: e.target.value || undefined })}
            className="h-20 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 outline-none focus:border-sky-400"
            placeholder="ex. tempo lent à la descente"
          />
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-900 p-4">
        <button
          onClick={() => onSave(item)}
          className="h-12 w-full rounded-xl bg-sky-500 font-semibold text-slate-950 active:bg-sky-400"
        >
          Valider l'exercice
        </button>
      </div>
      {showHistory && <MovementProgress movementId={movement.id} onClose={() => setShowHistory(false)} />}
    </Sheet>
  )
}
