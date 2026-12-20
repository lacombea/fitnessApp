import { useState } from 'react'
import { deleteSession, duplicateSession, saveSession } from '../lib/db'
import { formatInput, parseInput, parseNumber } from '../lib/format'
import { describeItem, move, newBlock, newItem } from '../lib/session'
import { varMap } from '../lib/targets'
import {
  BLOCK_HELP,
  BLOCK_LABEL,
  type Block,
  type BlockKind,
  type Family,
  type Movement,
  type Session,
  type SessionItem,
  type Variable
} from '../lib/types'
import ItemEditor from './ItemEditor'
import MovementPicker from './MovementPicker'
import Sheet from './Sheet'
import ValueInput from './ValueInput'

type ItemCtx = { blockId: string; item: SessionItem; isNew: boolean }

const iconBtn = 'h-10 w-10 rounded-full text-slate-400 active:bg-slate-800 disabled:opacity-25'

export default function SessionEditor({
  session,
  isNew,
  movements,
  families,
  variables,
  onClose
}: {
  session: Session
  isNew: boolean
  movements: Movement[]
  families: Family[]
  variables: Variable[]
  onClose: () => void
}) {
  const [draft, setDraft] = useState<Session>(session)
  const [pickingFor, setPickingFor] = useState<string | null>(null)
  const [editing, setEditing] = useState<ItemCtx | null>(null)
  const [error, setError] = useState('')

  const mvMap = new Map(movements.map((m) => [m.id, m]))
  const vm = varMap(variables)

  const updateBlock = (id: string, fn: (b: Block) => Block) =>
    setDraft((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === id ? fn(b) : b)) }))

  const addBlock = (kind: BlockKind) => setDraft((d) => ({ ...d, blocks: [...d.blocks, newBlock(kind)] }))

  function commitItem(ctx: ItemCtx, item: SessionItem) {
    updateBlock(ctx.blockId, (b) => ({
      ...b,
      items: ctx.isNew ? [...b.items, item] : b.items.map((i) => (i.id === item.id ? item : i))
    }))
    setEditing(null)
  }

  async function save() {
    if (!draft.name.trim()) return setError('Donne un nom à la séance.')
    await saveSession({ ...draft, name: draft.name.trim() })
    onClose()
  }

  const label = 'mb-1 block text-xs font-medium text-slate-500'

  return (
    <Sheet title={isNew ? 'Nouvelle séance' : 'Modifier la séance'} onClose={onClose}>
      <div className="space-y-5 px-4 py-5 pb-32">
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-400">Nom</label>
          <input
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="ex. Hyrox jeudi — ergos + fentes"
            className="h-12 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 outline-none focus:border-sky-400"
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-slate-400">Consignes générales du coach</label>
          <textarea
            value={draft.coachNotes ?? ''}
            onChange={(e) => setDraft({ ...draft, coachNotes: e.target.value || undefined })}
            className="h-20 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 outline-none focus:border-sky-400"
            placeholder="échauffement, intentions, ressenti…"
          />
        </div>

        {draft.blocks.map((b, bi) => (
          <section key={b.id} className="rounded-2xl border border-slate-700 bg-slate-800/30 p-3">
            <div className="mb-3 flex items-center gap-1">
              <span className="rounded-full bg-sky-400/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sky-300">
                {BLOCK_LABEL[b.kind]}
              </span>
              <input
                value={b.title ?? ''}
                onChange={(e) => updateBlock(b.id, (x) => ({ ...x, title: e.target.value || undefined }))}
                placeholder="Titre (optionnel)"
                className="h-10 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-sm outline-none placeholder:text-slate-600 focus:bg-slate-800"
              />
              <button
                className={iconBtn}
                aria-label="Monter"
                disabled={bi === 0}
                onClick={() => setDraft({ ...draft, blocks: move(draft.blocks, bi, -1) })}
              >
                ↑
              </button>
              <button
                className={iconBtn}
                aria-label="Descendre"
                disabled={bi === draft.blocks.length - 1}
                onClick={() => setDraft({ ...draft, blocks: move(draft.blocks, bi, 1) })}
              >
                ↓
              </button>
              <button
                className={iconBtn}
                aria-label="Supprimer le bloc"
                onClick={() =>
                  confirm('Supprimer ce bloc ?') &&
                  setDraft({ ...draft, blocks: draft.blocks.filter((x) => x.id !== b.id) })
                }
              >
                🗑
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2">
              {b.kind === 'sets' && (
                <div>
                  <span className={label}>Séries</span>
                  <ValueInput
                    value={b.sets}
                    parse={parseNumber}
                    format={(v) => (v === undefined ? '' : String(v))}
                    onChange={(v) => updateBlock(b.id, (x) => ({ ...x, sets: v }))}
                  />
                </div>
              )}
              {b.kind === 'circuit' && (
                <div>
                  <span className={label}>Tours</span>
                  <ValueInput
                    value={b.rounds}
                    parse={parseNumber}
                    format={(v) => (v === undefined ? '' : String(v))}
                    onChange={(v) => updateBlock(b.id, (x) => ({ ...x, rounds: v }))}
                  />
                </div>
              )}
              {b.kind === 'amrap' && (
                <div>
                  <span className={label}>Durée</span>
                  <ValueInput
                    value={b.timeCapSec}
                    parse={(s) => parseInput('time', s)}
                    format={(v) => formatInput('time', v)}
                    placeholder="m:ss"
                    onChange={(v) => updateBlock(b.id, (x) => ({ ...x, timeCapSec: v }))}
                  />
                </div>
              )}
              {b.kind !== 'amrap' && (
                <div>
                  <span className={label}>{b.kind === 'sets' ? 'Repos entre séries' : 'Repos entre tours'}</span>
                  <ValueInput
                    value={b.restSec}
                    parse={(s) => parseInput('time', s)}
                    format={(v) => formatInput('time', v)}
                    placeholder="m:ss"
                    onChange={(v) => updateBlock(b.id, (x) => ({ ...x, restSec: v }))}
                  />
                </div>
              )}
            </div>

            <ul className="space-y-2">
              {b.items.map((it, ii) => (
                <li key={it.id} className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/60">
                  <button
                    onClick={() => setEditing({ blockId: b.id, item: it, isNew: false })}
                    className="min-w-0 flex-1 px-3 py-3 text-left active:bg-slate-800"
                  >
                    <span className="block text-sm leading-snug">{describeItem(it, mvMap, vm)}</span>
                    {it.note && <span className="mt-1 block text-xs text-slate-500">{it.note}</span>}
                  </button>
                  <div className="flex flex-col">
                    <button
                      className="h-8 w-9 text-slate-500 disabled:opacity-20"
                      aria-label="Monter l'exercice"
                      disabled={ii === 0}
                      onClick={() => updateBlock(b.id, (x) => ({ ...x, items: move(x.items, ii, -1) }))}
                    >
                      ↑
                    </button>
                    <button
                      className="h-8 w-9 text-slate-500 disabled:opacity-20"
                      aria-label="Descendre l'exercice"
                      disabled={ii === b.items.length - 1}
                      onClick={() => updateBlock(b.id, (x) => ({ ...x, items: move(x.items, ii, 1) }))}
                    >
                      ↓
                    </button>
                  </div>
                  <button
                    className={iconBtn}
                    aria-label="Retirer l'exercice"
                    onClick={() => updateBlock(b.id, (x) => ({ ...x, items: x.items.filter((i) => i.id !== it.id) }))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>

            {!(b.kind === 'sets' && b.items.length >= 1) && (
              <button
                onClick={() => setPickingFor(b.id)}
                className="mt-2 h-11 w-full rounded-xl border border-dashed border-slate-600 text-sm text-slate-300 active:bg-slate-800"
              >
                + Exercice
              </button>
            )}
          </section>
        ))}

        <div>
          <div className="mb-2 text-sm font-medium text-slate-400">Ajouter un bloc</div>
          <div className="grid gap-2">
            {(['sets', 'circuit', 'amrap'] as BlockKind[]).map((k) => (
              <button
                key={k}
                onClick={() => addBlock(k)}
                className="rounded-xl border border-slate-700 px-4 py-3 text-left active:bg-slate-800"
              >
                <span className="block font-medium">{BLOCK_LABEL[k]}</span>
                <span className="block text-xs text-slate-500">{BLOCK_HELP[k]}</span>
              </button>
            ))}
          </div>
        </div>

        {!isNew && (
          <div className="flex gap-3 pt-2">
            <button
              onClick={async () => {
                await duplicateSession(draft.id)
                onClose()
              }}
              className="h-11 flex-1 rounded-xl border border-slate-700 text-sm text-slate-300 active:bg-slate-800"
            >
              Dupliquer
            </button>
            <button
              onClick={async () => {
                if (confirm(`Supprimer « ${draft.name} » ?`)) {
                  await deleteSession(draft.id)
                  onClose()
                }
              }}
              className="h-11 flex-1 rounded-xl border border-red-500/40 text-sm text-red-300 active:bg-red-500/10"
            >
              Supprimer
            </button>
          </div>
        )}
        {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-900 p-4">
        <button onClick={save} className="h-12 w-full rounded-xl bg-sky-500 font-semibold text-slate-950 active:bg-sky-400">
          Enregistrer la séance
        </button>
      </div>

      {pickingFor && (
        <MovementPicker
          families={families}
          movements={movements}
          onClose={() => setPickingFor(null)}
          onPick={(m) => {
            setEditing({ blockId: pickingFor, item: newItem(m), isNew: true })
            setPickingFor(null)
          }}
        />
      )}
      {editing && (
        <ItemEditor
          key={editing.item.id}
          item={editing.item}
          movements={movements}
          families={families}
          variables={variables}
          onClose={() => setEditing(null)}
          onSave={(i) => commitItem(editing, i)}
        />
      )}
    </Sheet>
  )
}


