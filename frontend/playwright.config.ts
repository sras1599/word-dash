import { defineConfig, devices } from 'playwright/test'

const origin = 'http://127.0.0.1:15173'

export default defineConfig({
    testDir: './e2e',
    globalSetup: './e2e/setup.ts',
    fullyParallel: true,
    workers: 4,
    timeout: 210_000,
    expect: { timeout: 10_000 },
    name: "chromium",
    use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
            executablePath: "/usr/bin/chromium",
        },
        baseURL: origin,
        browserName: 'chromium',
        hasTouch: true,
        contextOptions: { reducedMotion: 'reduce' },
        actionTimeout: 12_000,
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
        video: 'retain-on-failure',
    },
    reporter: [['list'], ['html', { open: 'never' }]],
    webServer: {
        command: 'npm run dev -- --config e2e/vite.config.ts --host 127.0.0.1 --port 15173 --strictPort',
        url: origin,
        reuseExistingServer: false,
        env: {
            VITE_API_URL: '',
            VITE_WS_URL: '',
            VITE_SESSION_STORAGE: 'local',
        },
    },

})
