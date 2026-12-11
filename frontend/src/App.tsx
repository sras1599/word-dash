import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { session } from './lib/session'
import { useTouchTabStops } from './lib/useTouchTabStops'
import { Home } from './pages/Home/Home'
import { Invite } from './pages/Invite/Invite'

const Lobby = lazy(() => import('./pages/Lobby/Lobby').then(({ Lobby }) => ({ default: Lobby })))
const Game = lazy(() => import('./pages/Game/Game').then(({ Game }) => ({ default: Game })))

function RequireSession({ children }: { children: ReactNode }) {
  return session.read() ? children : <Navigate to="/" replace />
}

function App() {
  useTouchTabStops()

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<main className="wd-route-loading" role="status">Loading…</main>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/invite/:token" element={<Invite />} />
            <Route path="/lobby" element={<RequireSession><Lobby /></RequireSession>} />
            <Route path="/game" element={<RequireSession><Game /></RequireSession>} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
