import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export default async function setup() {
    const directory = await mkdtemp(join(tmpdir(), 'word-dash-e2e-'))
    const cleanup = () => rm(directory, { recursive: true, force: true })
    try {
        const binary = join(directory, 'server')
        execFileSync('go', ['build', '-o', binary, './cmd/server'], { cwd: '../backend', stdio: 'inherit' })
        process.env.WORD_DASH_E2E_BINARY = binary
        return cleanup
    } catch (error) {
        await cleanup()
        throw error
    }
}
