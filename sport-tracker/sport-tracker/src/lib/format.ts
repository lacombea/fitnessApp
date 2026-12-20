import type { FieldKey } from './types'
import { BOX_HEIGHT_LABEL, type BoxHeight } from './types'

export function parseNumber(s: string): number | undefined {
  const t = s.trim().replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return undefined
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

/** "2:05" → 125 ; "125" → 125 ; "1:02:03" → 3723 ; "2:05.5" → 125.5 */
export function parseTime(s: string): number | undefined {
  const t = s.trim().replace(',', '.')
  if (!t) return undefined
  const parts = t.split(':')
  if (parts.length > 3) return undefined
  let total = 0
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]
    if (!/^\d+(\.\d+)?$/.test(p)) return undefined
    // seul le dernier segment (secondes) peut être décimal
    if (i < parts.length - 1 && p.includes('.')) return undefined
    total = total * 60 + Number(p)
  }
  if (parts.length > 1 && Number(parts[parts.length - 1]) >= 60) return undefined
  return total
}

export function formatTime(sec: number): string {
  const sign = sec < 0 ? '-' : ''
  let v = Math.abs(sec)
  const h = Math.floor(v / 3600)
  v -= h * 3600
  const m = Math.floor(v / 60)
  const s = v - m * 60
  const sStr = Number.isInteger(s) ? String(s).padStart(2, '0') : s.toFixed(1).padStart(4, '0')
  return h > 0 ? `${sign}${h}:${String(m).padStart(2, '0')}:${sStr}` : `${sign}${m}:${sStr}`
}

const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

export const isTimeField = (f: FieldKey) => f === 'time' || f === 'pace500'

/** Valeur seule, formatée pour l'affichage. */
export function formatField(field: FieldKey, v: number): string {
  switch (field) {
    case 'reps':
      return `${num(v)} reps`
    case 'load':
      return `${num(v)} kg`
    case 'distance':
      return `${num(v)} m`
    case 'time':
      return formatTime(v)
    case 'pace500':
      return `${formatTime(v)} /500 m`
    case 'watts':
      return `${num(v)} W`
    case 'boxHeight':
      return `box ${BOX_HEIGHT_LABEL[(['low', 'medium', 'high'][v] ?? 'medium') as BoxHeight].toLowerCase()}`
    case 'level':
      return `vitesse ${num(v)}`
  }
}

/** Valeur "nue" pour un champ de saisie (sans unité). */
export function formatInput(field: FieldKey, v: number | undefined): string {
  if (v === undefined) return ''
  return isTimeField(field) ? formatTime(v) : String(v).replace('.', ',')
}

export function parseInput(field: FieldKey, s: string): number | undefined {
  return isTimeField(field) ? parseTime(s) : parseNumber(s)
}

/** Écart d'une formule : "+5 s", "-2 kg"… */
export function formatDelta(field: FieldKey, add: number): string {
  const sign = add < 0 ? '-' : '+'
  const a = Math.abs(add)
  if (isTimeField(field)) return `${sign}${num(a)} s`
  if (field === 'load') return `${sign}${num(a)} kg`
  if (field === 'distance') return `${sign}${num(a)} m`
  if (field === 'watts') return `${sign}${num(a)} W`
  return `${sign}${num(a)}`
}

export function formatDuration(sec: number): string {
  if (sec >= 60 && sec % 60 === 0) return `${sec / 60} min`
  return formatTime(sec)
}
