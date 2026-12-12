import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// A single Vite server serves all workers. Their browser contexts supply
// distinct backend origins before any application module loads.
export default defineConfig({
    plugins: [react()],
    define: {
        'import.meta.env.VITE_API_URL': 'window.wordDashAPI',
        'import.meta.env.VITE_WS_URL': 'window.wordDashWS',
    },
    server: { hmr: false },
})
