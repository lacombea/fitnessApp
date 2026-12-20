import { useState } from 'react'
import Settings from './components/Settings'
import ProgressScreen from './screens/ProgressScreen'
import SessionsScreen from './screens/SessionsScreen'

type Tab = 'sessions' | 'progress'

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'sessions', label: 'Séances', icon: '📋' },
  { id: 'progress', label: 'Progression', icon: '📈' }
]

export default function App() {
  const [tab, setTab] = useState<Tab>('sessions')
  const [showSettings, setShowSettings] = useState(false)

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        {tab === 'sessions' && <SessionsScreen onSettings={() => setShowSettings(true)} />}
        {tab === 'progress' && <ProgressScreen onSettings={() => setShowSettings(true)} />}
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-800 bg-slate-900 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id}
            className={`flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
              tab === t.id ? 'text-sky-300' : 'text-slate-500'
            }`}
          >
            <span className="text-lg">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
      {showSettings && <Settings onClose={() => setShowSettings(false)} />}
    </div>
  )
}
