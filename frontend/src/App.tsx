import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { session } from './lib/session'
import { useTouchTabStops } from './lib/useTouchTabStops'
import { Home } from './pages/Home/Home'
import { Invite } from './pages/Invite/Invite'

const Lobby = lazy(() => import('./pages/Lobby/Lobby').then(({ LobbyRoute }) => ({ default: LobbyRoute })))
const Game = lazy(() => import('./pages/Game/Game').then(({ Game }) => ({ default: Game })))

function RequireSession({ children }: { children: ReactNode }) {
  return session.read() ? children : <Navigate to="/" replace />
}

const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/i/:token', element: <Invite /> },
  { path: '/lobby', element: <RequireSession><Lobby /></RequireSession> },
  { path: '/game', element: <RequireSession><Game /></RequireSession> },
])

function App() {
  useTouchTabStops()

  return (
    <QueryClientProvider client={queryClient}>
      <Suspense fallback={<main className="wd-route-loading" role="status">Loading…</main>}>
        <RouterProvider router={router} />
      </Suspense>
    </QueryClientProvider>
  )
}

export default App
