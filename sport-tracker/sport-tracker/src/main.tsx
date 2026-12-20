import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { seedIfNeeded, seedVariablesIfNeeded } from './lib/db'

Promise.all([seedIfNeeded(), seedVariablesIfNeeded()]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
})
