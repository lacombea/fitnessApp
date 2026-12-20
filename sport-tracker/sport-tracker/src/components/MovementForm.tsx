import { useState } from 'react'
import { createFamily, deleteMovement, saveMovement } from '../lib/db'
import {
  EQUIPMENT_LABEL,
  EQUIPMENT_ORDER,
  FIELD_META,
  FIELD_ORDER,
  type EquipmentKey,
  type Family,
  type FieldKey,
  type Movement
} from '../lib/types'
import Sheet from './Sheet'

const NEW_FAMILY = '__new__'

function Chip({
  active,
  onClick,
  children
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-11 rounded-full border px-4 text-sm font-medium transition ${
        active
          ? 'border-sky-400 bg-sky-400/20 text-sky-200'
          : 'border-slate-700 bg-slate-800/60 text-slate-400'
      }`}
    >
      {children}
    </button>
  )
}

export default function MovementForm({
  movement,
  families,
  defaultFamilyId,
  onClose
}: {
  movement?: Movement
  families: Family[]
  defaultFamilyId?: string
  onClose: () => void
}) {
  const [name, setName] = useState(movement?.name ?? '')
  const [familyId, setFamilyId] = useState(movement?.familyId ?? defaultFamilyId ?? families[0]?.id ?? NEW_FAMILY)
  const [newFamily, setNewFamily] = useState('')
  const [fields, setFields] = useState<FieldKey[]>(movement?.fields ?? ['reps', 'load'])
  const [equipments, setEquipments] = useState<EquipmentKey[]>(movement?.equipments ?? [])
  const [defaultEq, setDefaultEq] = useState<EquipmentKey | undefined>(movement?.defaultEquipment)
  const [perHand, setPerHand] = useState(movement?.loadPerHand ?? false)
  const [notes, setNotes] = useState(movement?.notes ?? '')
  const [error, setError] = useState('')

  const toggle = <T,>(list: T[], v: T, set: (l: T[]) => void) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const onToggleEq = (e: EquipmentKey) => {
    toggle(equipments, e, setEquipments)
    if (defaultEq === e) setDefaultEq(undefined)
  }

  async function submit() {
    if (!name.trim()) return setError('Donne un nom au mouvement.')
    if (familyId === NEW_FAMILY && !newFamily.trim()) return setError('Choisis ou crée une famille.')
    if (fields.length === 0) return setError('Choisis au moins un champ de saisie.')
    if (equipments.length === 0) return setError('Choisis au moins un équipement.')
    const fid = familyId === NEW_FAMILY ? await createFamily(newFamily) : familyId
    await saveMovement({
      id: movement?.id,
      familyId: fid,
      name: name.trim(),
      fields: FIELD_ORDER.filter((f) => fields.includes(f)),
      equipments: EQUIPMENT_ORDER.filter((e) => equipments.includes(e)),
      defaultEquipment: defaultEq && equipments.includes(defaultEq) ? defaultEq : undefined,
      loadPerHand: fields.includes('load') && perHand ? true : undefined,
      notes: notes.trim() || undefined
    })
    onClose()
  }

  async function remove() {
    if (!movement) return
    if (confirm(`Supprimer « ${movement.name} » ?`)) {
      await deleteMovement(movement.id)
      onClose()
    }
  }

  const label = 'mb-2 block text-sm font-medium text-slate-400'
  const input =
    'h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 text-base outline-none focus:border-sky-400'

  return (
    <Sheet title={movement ? 'Modifier le mouvement' : 'Nouveau mouvement'} onClose={onClose}>
      <div className="space-y-6 px-4 py-5 pb-32">
        <div>
          <label className={label}>Nom</label>
          <input className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="ex. Fentes marchées" />
        </div>

        <div>
          <label className={label}>Famille</label>
          <select className={input} value={familyId} onChange={(e) => setFamilyId(e.target.value)}>
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
            <option value={NEW_FAMILY}>+ Nouvelle famille…</option>
          </select>
          {familyId === NEW_FAMILY && (
            <input
              className={`${input} mt-2`}
              value={newFamily}
              onChange={(e) => setNewFamily(e.target.value)}
              placeholder="Nom de la nouvelle famille"
            />
          )}
        </div>

        <div>
          <label className={label}>Champs à saisir</label>
          <div className="flex flex-wrap gap-2">
            {FIELD_ORDER.map((f) => (
              <Chip key={f} active={fields.includes(f)} onClick={() => toggle(fields, f, setFields)}>
                {FIELD_META[f].label}
              </Chip>
            ))}
          </div>
          {fields.includes('level') && (
            <p className="mt-2 text-xs text-slate-500">Vitesse : de 0 à 20 (échelle à vérifier sur la machine).</p>
          )}
        </div>

        <div>
          <label className={label}>Équipements possibles</label>
          <div className="flex flex-wrap gap-2">
            {EQUIPMENT_ORDER.map((e) => (
              <Chip key={e} active={equipments.includes(e)} onClick={() => onToggleEq(e)}>
                {EQUIPMENT_LABEL[e]}
              </Chip>
            ))}
          </div>
        </div>

        {equipments.length > 1 && (
          <div>
            <label className={label}>Équipement proposé par défaut</label>
            <div className="flex flex-wrap gap-2">
              {equipments.map((e) => (
                <Chip key={e} active={defaultEq === e} onClick={() => setDefaultEq(defaultEq === e ? undefined : e)}>
                  {EQUIPMENT_LABEL[e]}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">En séance, l'app proposera le dernier équipement utilisé.</p>
          </div>
        )}

        {fields.includes('load') && (
          <div>
            <label className={label}>Charge</label>
            <Chip active={perHand} onClick={() => setPerHand(!perHand)}>
              Toujours notée par main
            </Chip>
            <p className="mt-2 text-xs text-slate-500">
              Sinon : « par KB » pour les kettlebells, « par haltère » pour les haltères, « total » pour le reste.
            </p>
          </div>
        )}

        <div>
          <label className={label}>Notes (optionnel)</label>
          <textarea
            className={`${input} h-24 py-3`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Consignes d'exécution, réglages machine…"
          />
        </div>

        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 flex gap-3 border-t border-slate-800 bg-slate-900 p-4">
        {movement && (
          <button onClick={remove} className="h-12 rounded-xl border border-red-500/40 px-4 font-medium text-red-300 active:bg-red-500/10">
            Supprimer
          </button>
        )}
        <button onClick={submit} className="h-12 flex-1 rounded-xl bg-sky-500 font-semibold text-slate-950 active:bg-sky-400">
          Enregistrer
        </button>
      </div>
    </Sheet>
  )
}
