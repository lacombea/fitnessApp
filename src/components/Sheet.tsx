import type { ReactNode } from 'react'

/** Panneau plein écran sur mobile, qui monte du bas. */
export default function Sheet({
  title,
  onClose,
  children
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-slate-900">
      <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button
          onClick={onClose}
          aria-label="Fermer"
          className="h-11 w-11 rounded-full text-2xl text-slate-400 active:bg-slate-800"
        >
          ×
        </button>
      </header>
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
