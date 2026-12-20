import { useState } from 'react'
import { db } from '../lib/db'
import { useSyncStatus, type SyncLabel } from '../lib/useSync'

const TEXT: Record<SyncLabel, string> = {
  'signed-out': 'Non connecté : tes données restent sur cet appareil.',
  syncing: 'Synchronisation en cours…',
  'in-sync': 'À jour sur tous tes appareils.',
  offline: 'Hors ligne : la synchro reprendra au retour du réseau.',
  error: 'Erreur de synchronisation.'
}

export default function SyncPanel() {
  const { loggedIn, email, label, error } = useSyncStatus()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setMsg('')
    try {
      await fn()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Action impossible.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      await db.cloud.logout()
    } catch {
      if (confirm('Des modifications ne sont pas encore envoyées. Te déconnecter quand même ?')) {
        await db.cloud.logout({ force: true })
      }
    }
  }

  const btn =
    'h-12 w-full rounded-xl border border-slate-700 bg-slate-800 font-medium active:bg-slate-700 disabled:opacity-40'
  const dot: Record<SyncLabel, string> = {
    'signed-out': 'bg-slate-500',
    syncing: 'bg-amber-400',
    'in-sync': 'bg-emerald-400',
    offline: 'bg-slate-400',
    error: 'bg-red-400'
  }

  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Synchronisation</div>
      <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-800/40 p-3">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot[label]}`} aria-hidden />
        <div className="text-sm">
          {loggedIn && <div className="font-medium">{email}</div>}
          <div className="text-slate-300">{TEXT[label]}</div>
          {label === 'error' && error && <div className="mt-1 text-xs text-red-300">{error}</div>}
        </div>
      </div>
      {loggedIn ? (
        <div className="grid grid-cols-2 gap-2">
          <button className={btn} disabled={busy} onClick={() => run(() => db.cloud.sync({ wait: false, purpose: 'push' }).then(() => db.cloud.sync({ wait: false, purpose: 'pull' })))}>
            Synchroniser
          </button>
          <button className={btn} disabled={busy} onClick={() => run(logout)}>
            Se déconnecter
          </button>
        </div>
      ) : (
        <button className={btn} disabled={busy} onClick={() => run(() => db.cloud.login())}>
          Se connecter pour synchroniser
        </button>
      )}
      {!loggedIn && (
        <p className="text-xs text-slate-500">
          Connexion par code reçu par email, sans mot de passe. Utilise le même email sur ton PC et ton téléphone.
        </p>
      )}
      {msg && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{msg}</p>}
    </div>
  )
}
