const MUTE_KEY = 'word-dash-muted'

function savedMutePreference() {
    try {
        return localStorage.getItem(MUTE_KEY) === 'true'
    } catch {
        return false
    }
}

export class SoundEngine {
    private context?: AudioContext
    private output?: GainNode
    private paperNoise?: AudioBuffer
    private muted = savedMutePreference()
    private listeners = new Set<() => void>()

    getMuted = () => this.muted

    subscribe = (listener: () => void) => {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
    }

    setMuted(muted: boolean) {
        this.muted = muted
        if (this.output) this.output.gain.value = muted ? 0 : 1
        try {
            localStorage.setItem(MUTE_KEY, String(muted))
        } catch {
            // The current preference still applies when storage is unavailable.
        }
        this.listeners.forEach((listener) => listener())
    }

    unlock() {
        if (this.muted || typeof AudioContext === 'undefined') return
        try {
            if (!this.context) {
                this.context = new AudioContext()
                this.output = this.context.createGain()
                this.output.connect(this.context.destination)
            }
            if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
        } catch {
            // Sound is optional when the browser cannot open an audio device.
        }
    }

    private note(frequency: number, delay: number, duration: number, type: OscillatorType, volume: number, end = frequency) {
        if (this.muted) return
        const context = this.context
        const output = this.output
        if (!context || !output) return

        const start = context.currentTime + delay
        const oscillator = context.createOscillator()
        const envelope = context.createGain()
        oscillator.type = type
        oscillator.frequency.setValueAtTime(frequency, start)
        oscillator.frequency.exponentialRampToValueAtTime(end, start + duration)
        envelope.gain.setValueAtTime(0.0001, start)
        envelope.gain.exponentialRampToValueAtTime(volume, start + 0.008)
        envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)
        oscillator.connect(envelope).connect(output)
        oscillator.onended = () => {
            oscillator.disconnect()
            envelope.disconnect()
        }
        oscillator.start(start)
        oscillator.stop(start + duration)
    }

    playDiscardTick() {
        this.note(1100, 0, 0.055, 'triangle', 0.045, 480)
    }

    playClick() {
        this.unlock()
        this.note(325, 0, 0.065, 'triangle', 0.085, 115)
        this.note(970, 0, 0.027, 'sine', 0.025, 460)
    }

    playToggle({ descending = false } = {}) {
        this.unlock()
        if (descending) {
            this.note(370, 0, 0.1, 'sine', 0.065, 225)
            this.note(240, 0.05, 0.1, 'triangle', 0.033, 125)
            return
        }
        this.note(275, 0, 0.11, 'sine', 0.085, 550)
        this.note(530, 0.07, 0.095, 'triangle', 0.035, 360)
    }

    playCardFlip() {
        this.unlock()
        const context = this.context
        const output = this.output
        if (this.muted || !context || !output) return

        if (!this.paperNoise) {
            this.paperNoise = context.createBuffer(1, Math.round(context.sampleRate * 0.12), context.sampleRate)
            const samples = this.paperNoise.getChannelData(0)
            for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
        }

        const scratch = context.createBufferSource()
        const filter = context.createBiquadFilter()
        const volume = context.createGain()
        const start = context.currentTime
        scratch.buffer = this.paperNoise
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(2600, start)
        filter.frequency.exponentialRampToValueAtTime(850, start + 0.12)
        volume.gain.setValueAtTime(0.001, start)
        volume.gain.exponentialRampToValueAtTime(0.08, start + 0.022)
        volume.gain.exponentialRampToValueAtTime(0.001, start + 0.12)
        scratch.connect(filter).connect(volume).connect(output)
        scratch.onended = () => {
            scratch.disconnect()
            filter.disconnect()
            volume.disconnect()
        }
        scratch.start(start)
        this.note(270, 0.068, 0.08, 'sine', 0.055, 130)
    }

    playJoin() {
        this.note(523.25, 0, 0.17, 'triangle', 0.06)
        this.note(783.99, 0.09, 0.22, 'triangle', 0.058)
    }

    playSuccess() {
        this.unlock()
        for (const [index, frequency] of [523.25, 659.25, 783.99, 1046.50].entries()) {
            this.note(frequency, index * 0.055, 0.21, 'triangle', 0.048)
        }
    }
}

export const soundEngine = new SoundEngine()
