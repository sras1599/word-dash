import { WS_BASE_URL } from './config';
import type { TurnDeadlineMeta } from './turnTimer';

export type GameEventMeta = TurnDeadlineMeta;

type MessageHandler = (payload: unknown, meta?: GameEventMeta) => void;

const MAX_RETRIES = 5;

export class WsClient {
    private ws: WebSocket | null = null;
    private handlers = new Map<string, Set<MessageHandler>>();
    private attempt = 0;
    private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    private closed = false;
    private recoveringGame = false;
    private watchdog?: ReturnType<typeof setTimeout>;
    private lastSignal = 0;
    private awaitingSnapshot = false;

    enableGameRecovery() {
        this.awaitingSnapshot = true
        this.recoveringGame = true
        if (!this.ws) this.retry()
        else this.watch()
    }

    private watch() {
        if (!this.recoveringGame || this.closed) return
        this.lastSignal = Date.now()
        clearTimeout(this.watchdog)
        this.watchdog = setTimeout(() => this.retry(), 15000)
    }

    retry(force = false) {
        if (this.closed || !this.recoveringGame) return
        if (this.ws && !force && Date.now() - this.lastSignal < 15000) return
        clearTimeout(this.reconnectTimer)
        this.reconnectTimer = undefined
        const stale = this.ws
        this.ws = null
        if (stale) {
            stale.close()
            this.handlers.get('connection:closed')?.forEach((handler) => handler(undefined))
        }
        this.queue = []
        this.connect()
    }

    private hasOpened = false;
    private readonly url: string;
    private queue: Array<{ event: string; data: string }> = [];

    constructor(url: string) {
        this.url = url;
        this.connect();
    }

    private connect() {
        if (this.closed) return;

        const ws = new WebSocket(this.url);
        this.ws = ws;
        this.awaitingSnapshot = this.recoveringGame
        this.watch()

        ws.onopen = () => {
            if (this.closed || this.ws !== ws) return;
            if (!this.recoveringGame) this.attempt = 0;
            this.hasOpened = true;
            // Flush any messages that were sent before the connection was open.
            for (const message of this.queue) {
                ws.send(message.data);
            }
            this.queue = [];
        };

        ws.onmessage = (event: MessageEvent<string>) => {
            if (this.closed || this.ws !== ws) return;
            const msg = JSON.parse(event.data) as { event: string; payload: unknown; meta?: GameEventMeta };
            if (msg.event === 'game:state' || msg.event === 'lobby:state') {
                this.awaitingSnapshot = false
                this.attempt = 0
            }
            if (!this.awaitingSnapshot) this.watch()
            this.handlers.get(msg.event)?.forEach((h) => h(msg.payload, msg.meta));
        };

        ws.onclose = (closeEvent) => {
            if (this.ws !== ws) return;
            this.ws = null;

            // Gameplay actions are not idempotent, so never carry them into a
            // new connection generation. The reconnect snapshot is authoritative.
            this.queue = this.queue.filter(({ event }) => !event.startsWith('game:'))
            if (this.closed) return;
            clearTimeout(this.watchdog)
            if (this.recoveringGame && closeEvent.code === 4002) {
                this.handlers.get('connection:departed')?.forEach((handler) => handler(closeEvent))
                return
            }
            if (this.recoveringGame && closeEvent.code === 4001) {
                this.handlers.get('connection:replaced')?.forEach((handler) => handler(closeEvent))
                return
            }
            if (this.recoveringGame) {
                this.handlers.get('connection:closed')?.forEach((handler) => handler(closeEvent))
                const delay = Math.min(5000, 300 * 2 ** Math.min(5, this.attempt++))
                this.reconnectTimer = setTimeout(() => this.retry(), delay)
                return
            }
            if (!closeEvent.wasClean && this.attempt < MAX_RETRIES) {
                const delay = 100 * Math.pow(2, this.attempt);
                this.attempt++;
                this.reconnectTimer = setTimeout(() => {
                    this.reconnectTimer = undefined;
                    this.connect();
                }, delay);
                return;
            }

            this.handlers.get('connection:closed')?.forEach((handler) => handler(closeEvent));
        };
    }

    send(event: string, payload?: unknown): boolean {
        if (this.closed) return false;

        const data = JSON.stringify({ event, payload });
        if (this.ws?.readyState === WebSocket.OPEN) {
            this.ws.send(data);
            return true;
        } else {
            if (event === 'lobby:restart' || this.hasOpened && event.startsWith('game:')) return false;
            this.queue.push({ event, data });
            return true;
        }
    }

    on(event: string, handler: MessageHandler) {
        if (!this.handlers.has(event)) {
            this.handlers.set(event, new Set());
        }
        this.handlers.get(event)!.add(handler);
    }

    off(event: string, handler: MessageHandler) {
        this.handlers.get(event)?.delete(handler);
    }

    clearHandlers() {
        this.recoveringGame = false
        clearTimeout(this.watchdog)
        this.handlers.clear()
    }

    close() {
        this.closed = true;
        clearTimeout(this.watchdog)
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = undefined;
        this.queue = [];
        this.handlers.clear();
        this.ws?.close();
        this.ws = null;
    }
}

export function createWsClient(roomCode: string, playerId: string): WsClient {
    const url = `${WS_BASE_URL}/ws?roomCode=${encodeURIComponent(roomCode)}&playerId=${encodeURIComponent(playerId)}`;
    return new WsClient(url);
}

const routeSockets = new Map<string, { ws: WsClient; expiry: ReturnType<typeof setTimeout> }>()

// Keep the same connection while switching between the lobby and the game.
export function handoffToLobby(roomCode: string, playerId: string, ws: WsClient) {
    retainSocket(roomCode, playerId, ws)
}

export function retainSocket(roomCode: string, playerId: string, ws: WsClient) {
    const key = `${roomCode}/${playerId}`
    claimLobbySocket(roomCode, playerId)?.close()
    ws.clearHandlers()
    const expiry = setTimeout(() => {
        routeSockets.delete(key)
        ws.close()
    }, 20_000)
    routeSockets.set(key, { ws, expiry })
}

export function claimLobbySocket(roomCode: string, playerId: string): WsClient | undefined {
    const key = `${roomCode}/${playerId}`
    const retained = routeSockets.get(key)
    if (!retained) return
    clearTimeout(retained.expiry)
    routeSockets.delete(key)
    return retained.ws
}
