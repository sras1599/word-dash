import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/queryClient'
import { Home } from './pages/Home/Home'

const Lobby = lazy(() => import('./pages/Lobby/Lobby').then(({ Lobby }) => ({ default: Lobby })))
const Game = lazy(() => import('./pages/Game/Game').then(({ Game }) => ({ default: Game })))

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<main className="wd-route-loading" role="status">Loading…</main>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/lobby/:roomCode" element={<Lobby />} />
            <Route path="/game/:roomCode" element={<Game />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

export default App
