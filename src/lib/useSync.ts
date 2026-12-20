import { useObservable } from 'dexie-react-hooks'
import { db } from './db'

export type SyncLabel = 'signed-out' | 'syncing' | 'in-sync' | 'offline' | 'error'

/** État de la synchronisation Dexie Cloud, simplifié pour l'interface. */
export function useSyncStatus() {
  const user = useObservable(db.cloud.currentUser)
  const state = useObservable(db.cloud.syncState)
  const loggedIn = !!user?.isLoggedIn
  const phase = state?.phase
  let label: SyncLabel = 'signed-out'
  if (loggedIn) {
    if (phase === 'error') label = 'error'
    else if (phase === 'offline' || state?.status === 'offline') label = 'offline'
    else if (phase === 'in-sync') label = 'in-sync'
    else label = 'syncing'
  }
  return { loggedIn, email: user?.email, label, error: state?.error?.message }
}
