import { useEffect, useState } from 'react'

export interface ChartPoint {
  /** libellé de l'axe / de l'infobulle (date) */
  label: string
  value: number
  /** texte affiché dans l'infobulle */
  text: string
  /** ligne secondaire de l'infobulle (ex. nom de la séance) */
  sub?: string
}

// Série unique : couleur 1 de la palette (variante sombre), validée sur la surface de l'app.
const LINE = '#338ced'
const SURFACE = '#0f172a'
const GRID = '#1e293b'
const INK = '#94a3b8'

const W = 340
const H = 190
const PAD = { l: 46, r: 14, t: 14, b: 28 }

/**
 * Courbe d'évolution. Un point = une séance. Touche un point pour lire sa valeur.
 * `lowerIsBetter` inverse l'axe : en haut = meilleur (allure plus rapide).
 * La liste des séances sous le graphique sert de vue tableau.
 */
export default function LineChart({
  points,
  lowerIsBetter,
  axisFormat,
  label
}: {
  points: ChartPoint[]
  lowerIsBetter?: boolean
  axisFormat: (v: number) => string
  label: string
}) {
  const [sel, setSel] = useState(points.length - 1)
  useEffect(() => setSel(points.length - 1), [points.length])

  if (!points.length) return null
  const vals = points.map((p) => p.value)
  let lo = Math.min(...vals)
  let hi = Math.max(...vals)
  if (lo === hi) {
    lo -= Math.abs(lo) * 0.05 || 1
    hi += Math.abs(hi) * 0.05 || 1
  } else {
    const pad = (hi - lo) * 0.12
    lo -= pad
    hi += pad
  }
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw)
  const y = (v: number) => {
    const t = (v - lo) / (hi - lo)
    return PAD.t + (lowerIsBetter ? t : 1 - t) * ih
  }
  const ticks = [lo, (lo + hi) / 2, hi]
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  const cur = points[Math.min(sel, points.length - 1)]

  return (
    <figure className="m-0">
      <div className="mb-1 min-h-11 px-1">
        <div className="text-lg font-semibold leading-tight">{cur.text}</div>
        <div className="text-xs text-slate-400">
          {cur.label}
          {cur.sub ? ` · ${cur.sub}` : ''}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="w-full touch-manipulation select-none">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" fontSize={10.5} fill={INK}>
              {axisFormat(t)}
            </text>
          </g>
        ))}
        {points.length > 1 && (
          <path d={path} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        )}
        <line x1={x(sel)} x2={x(sel)} y1={PAD.t} y2={H - PAD.b} stroke={INK} strokeWidth={1} opacity={0.35} />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.value)} r={i === sel ? 6 : 4.5} fill={LINE} stroke={SURFACE} strokeWidth={2} />
            <circle
              cx={x(i)}
              cy={y(p.value)}
              r={Math.max(14, Math.min(22, iw / points.length / 2))}
              fill="transparent"
              onPointerDown={() => setSel(i)}
              onClick={() => setSel(i)}
            />
          </g>
        ))}
        <text x={PAD.l} y={H - 8} fontSize={10.5} fill={INK} textAnchor="start">
          {points[0].label}
        </text>
        {points.length > 1 && (
          <text x={W - PAD.r} y={H - 8} fontSize={10.5} fill={INK} textAnchor="end">
            {points[points.length - 1].label}
          </text>
        )}
      </svg>
      {lowerIsBetter && <figcaption className="px-1 text-xs text-slate-500">↑ en haut = plus rapide</figcaption>}
    </figure>
  )
}

/** Mini courbe pour les listes (pas d'axes). */
export function Sparkline({ values, lowerIsBetter }: { values: number[]; lowerIsBetter?: boolean }) {
  if (values.length < 2) return <div className="h-7 w-16" />
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const w = 64
  const h = 28
  const pts = values.map((v, i) => {
    const t = (v - lo) / span
    return [(i / (values.length - 1)) * (w - 8) + 4, 4 + (lowerIsBetter ? t : 1 - t) * (h - 8)] as const
  })
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-16" aria-hidden>
      <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={3.5} fill={LINE} stroke={SURFACE} strokeWidth={2} />
    </svg>
  )
}
