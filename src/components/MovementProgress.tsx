import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import {
  availableMetrics,
  collectEntries,
  dateShort,
  defaultMetric,
  entryRpe,
  formatDeltaValue,
  formatShort,
  formatValue,
  progressionHint,
  type MetricKey
} from '../lib/progress'
import { EQUIPMENT_LABEL, type EquipmentKey } from '../lib/types'
import { formatActual } from '../lib/workout'
import LineChart from './LineChart'
import Sheet from './Sheet'

const chip = (active: boolean) =>
  `h-10 shrink-0 rounded-full border px-4 text-sm font-medium ${
    active ? 'border-sky-400 bg-sky-400/20 text-sky-200' : 'border-slate-700 text-slate-400 active:bg-slate-800'
  }`

/** Évolution d'un mouvement : courbe, métriques, comparaison dans la famille, détail des séances. */
export default function MovementProgress({ movementId: initialId, onClose }: { movementId: string; onClose: () => void }) {
  const [movementId, setMovementId] = useState(initialId)
  const [equipment, setEquipment] = useState<EquipmentKey | null>(null)
  const [metricKey, setMetricKey] = useState<MetricKey | null>(null)

  const workouts = useLiveQuery(() => db.workouts.toArray(), [])
  const movements = useLiveQuery(() => db.movements.toArray(), [])
  const families = useLiveQuery(() => db.families.toArray(), [])

  const movement = movements?.find((m) => m.id === movementId)
  const siblings = (movements ?? []).filter((m) => !m.deleted && movement && m.familyId === movement.familyId)
  const family = families?.find((f) => f.id === movement?.familyId)

  const allEntries = useMemo(() => (workouts ? collectEntries(workouts, movementId) : []), [workouts, movementId])
  const equipments = [...new Set(allEntries.map((e) => e.equipment).filter((e): e is EquipmentKey => !!e))]
  const eq = equipment && equipments.includes(equipment) ? equipment : null
  const entries = eq ? allEntries.filter((e) => e.equipment === eq) : allEntries

  const metrics = availableMetrics(entries)
  const metric = metrics.find((m) => m.key === metricKey) ?? defaultMetric(entries)
  const series = metric
    ? entries.flatMap((e) => {
        const v = metric.value(e)
        return v === undefined ? [] : [{ e, v }]
      })
    : []
  const hint = progressionHint(entries)

  const first = series[0]
  const last = series[series.length - 1]
  const best = metric && series.length ? (metric.lowerIsBetter ? series.reduce((a, b) => (b.v < a.v ? b : a)) : series.reduce((a, b) => (b.v > a.v ? b : a))) : undefined

  return (
    <Sheet title={movement?.name ?? 'Mouvement'} onClose={onClose}>
      <div className="space-y-5 px-4 py-4 pb-10">
        {siblings.length > 1 && (
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Comparer dans la famille « {family?.name} »
            </div>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
              {siblings
                .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
                .map((m) => (
                  <button
                    key={m.id}
                    className={chip(m.id === movementId)}
                    onClick={() => {
                      setMovementId(m.id)
                      setEquipment(null)
                      setMetricKey(null)
                    }}
                  >
                    {m.name}
                  </button>
                ))}
            </div>
          </div>
        )}

        {equipments.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
            <button className={chip(!eq)} onClick={() => setEquipment(null)}>
              Tous
            </button>
            {equipments.map((e) => (
              <button key={e} className={chip(eq === e)} onClick={() => setEquipment(e)}>
                {EQUIPMENT_LABEL[e]}
              </button>
            ))}
          </div>
        )}

        {!workouts ? (
          <p className="py-10 text-center text-slate-500">Chargement…</p>
        ) : !metric || entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-700 px-4 py-10 text-center text-slate-500">
            Pas encore de données pour ce mouvement.
            <br />
            Elles apparaîtront après une séance terminée qui le contient.
          </p>
        ) : (
          <>
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
              {metrics.map((m) => (
                <button key={m.key} className={chip(m.key === metric.key)} onClick={() => setMetricKey(m.key)}>
                  {m.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-800/30 p-3">
              <LineChart
                label={`${metric.label} de ${movement?.name ?? ''} au fil des séances`}
                lowerIsBetter={metric.lowerIsBetter}
                axisFormat={(v) => formatShort(metric.unit, v)}
                points={series.map(({ e, v }) => ({
                  label: dateShort(e.date),
                  value: v,
                  text: formatValue(metric.unit, v),
                  sub: e.sessionName
                }))}
              />
              {first && last && best && (
                <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800 pt-3 text-center">
                  <div>
                    <dt className="text-xs text-slate-500">Dernier</dt>
                    <dd className="text-sm font-medium">{formatValue(metric.unit, last.v)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Meilleur</dt>
                    <dd className="text-sm font-medium">{formatValue(metric.unit, best.v)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Depuis le début</dt>
                    <dd className="text-sm font-medium">{series.length > 1 ? formatDeltaValue(metric.unit, last.v - first.v) : '—'}</dd>
                  </div>
                </dl>
              )}
            </div>

            {hint && (
              <p className={`rounded-xl px-3 py-2.5 text-sm ${hint.tone === 'up' ? 'bg-sky-400/10 text-sky-100' : 'bg-slate-800 text-slate-300'}`}>
                <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Repère</span>
                {hint.tone === 'up' ? '↗ ' : ''}
                {hint.text}
              </p>
            )}

            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Séances ({entries.length})</h3>
              <ul className="space-y-2">
                {[...entries].reverse().map((e, i) => {
                  const rpe = entryRpe(e)
                  return (
                    <li key={i} className="rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5">
                      <div className="mb-1 flex items-baseline justify-between text-xs text-slate-500">
                        <span>
                          {dateShort(e.date)} · {e.sessionName}
                          {e.equipment && equipments.length > 1 ? ` · ${EQUIPMENT_LABEL[e.equipment]}` : ''}
                        </span>
                        {rpe !== undefined && <span>ressenti moy. {String(rpe).replace('.', ',')}/10</span>}
                      </div>
                      <ul className="space-y-0.5 text-sm">
                        {e.sets.map((s) => (
                          <li key={s.id}>
                            <span className="text-slate-500">{s.label.replace('Série ', 'S').replace('Tour ', 'T')} · </span>
                            {formatActual(s) || '—'}
                            {s.rpe ? <span className="text-slate-500"> · {s.rpe}/10</span> : null}
                            {s.comment && <div className="text-xs italic text-slate-500">{s.comment}</div>}
                          </li>
                        ))}
                      </ul>
                    </li>
                  )
                })}
              </ul>
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
