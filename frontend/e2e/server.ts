import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { dirname } from 'node:path'
import { createServer, createConnection } from 'node:net'
import { test as base, expect } from 'playwright/test'
import { timingEnv } from './timing'

async function reservePort(port: number) {
    const server = createServer()
    server.listen(port, '127.0.0.1')
    await once(server, 'listening')
    const address = server.address()
    server.close()
    await once(server, 'close')
    if (!address || typeof address === 'string') throw Error('Expected a TCP port')
    return address.port
}

async function stop(child?: ChildProcess) {
    if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return
    const done = once(child, 'exit')
    child.kill('SIGTERM')
    const timer = setTimeout(() => child.kill('SIGKILL'), 6000)
    try { await done } finally { clearTimeout(timer) }
}

class Backend {
    private server?: ChildProcess
    private cache?: ChildProcess
    private port = 0
    private redisURL = ''
    readonly logs: string[] = []

    get started() { return this.server !== undefined }
    get api() { return 'http://127.0.0.1:' + this.port }

    private launch(file: string, args: string[], env = process.env) {
        const child = spawn(file, args, { env, stdio: ['ignore', 'pipe', 'pipe'] })
        child.on('error', error => this.logs.push(error.message))
        for (const stream of [child.stdout, child.stderr]) {
            stream.on('data', chunk => this.logs.push(String(chunk)))
        }
        return child
    }

    async startRedis() {
        const port = await reservePort(0)
        this.redisURL = 'redis://127.0.0.1:' + port
        const options = ['--save', '', '--appendonly', 'no']
        if (spawnSync('redis-server', ['--version']).status === 0) {
            this.cache = this.launch('redis-server', ['--port', String(port), '--bind', '127.0.0.1',
                '--dir', dirname(process.env.WORD_DASH_E2E_BINARY!), '--dbfilename', port + '.rdb', ...options])
        } else {
            this.cache = this.launch('docker', ['run', '--rm', '--publish', '127.0.0.1:' + port + ':6379',
                'redis:7-alpine', 'redis-server', ...options])
        }
        await expect.poll(() => new Promise<boolean>(resolve => {
            if (!this.cache?.pid || this.cache.exitCode !== null) throw Error(this.logs.join(''))
            const socket = createConnection(port, '127.0.0.1')
            socket.setTimeout(1000, () => socket.destroy(new Error('Redis startup timeout')))
            socket.once('connect', () => socket.write('PING\r\n'))
            socket.once('data', data => { socket.destroy(); resolve(data.toString().startsWith('+PONG')) })
            socket.once('close', () => resolve(false))
            socket.once('error', () => resolve(false))
        }), { timeout: 30000 }).toBe(true)
    }

    async start() {
        const binary = process.env.WORD_DASH_E2E_BINARY
        if (!binary) throw Error('Playwright global setup must build the server first.')
        // Reuse the same port across a restart so open clients can reconnect.
        this.port = await reservePort(this.port)
        this.server = this.launch(binary, [], {
            ...process.env, ...timingEnv, PORT: String(this.port), REDIS_URL: this.redisURL,
            CORS_ORIGIN: 'http://127.0.0.1:15173', DEFAULT_WORD_LENGTHS: '3,4,5',
        })
        await expect.poll(async () => {
            if (!this.server?.pid || this.server.exitCode !== null) throw Error(this.logs.join(''))
            return fetch(this.api + '/healthz').then(r => r.ok).catch(() => false)
        }, { timeout: 20000, intervals: [50, 100, 200] }).toBe(true)
    }

    async restart() {
        if (!this.cache) throw Error('Restart scenarios require an isolated Redis fixture.')
        await stop(this.server)
        await this.start()
    }

    async close() {
        await stop(this.server)
        await stop(this.cache)
    }
}

type Fixtures = { redis: boolean; backend: Backend }
type Workers = { shared: Backend }

export const test = base.extend<Fixtures, Workers>({
    redis: [false, { option: true }],
    shared: [async ({ browser }, provide) => {
        if (!browser.isConnected()) throw Error('Browser disconnected before worker startup')
        const backend = new Backend()
        try {
            await provide(backend)
        } finally {
            await backend.close()
        }
    }, { scope: 'worker' }],
    backend: [async ({ shared, redis }, provide, info) => {
        const backend = redis ? new Backend() : shared
        backend.logs.length = 0
        try {
            if (redis) await backend.startRedis()
            if (!backend.started) await backend.start()
            await provide(backend)
        } finally {
            if (redis) await backend.close()
            if (info.status !== info.expectedStatus) {
                await info.attach('server.log', { body: backend.logs.join(''), contentType: 'text/plain' })
            }
        }
    }, { auto: true }],
})
