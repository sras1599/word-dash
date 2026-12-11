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

        ws.onopen = () => {
            if (this.closed || this.ws !== ws) return;
            this.attempt = 0;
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
            this.handlers.get(msg.event)?.forEach((h) => h(msg.payload, msg.meta));
        };

        ws.onclose = (closeEvent) => {
            if (this.ws !== ws) return;
            this.ws = null;

            // Gameplay actions are not idempotent, so never carry them into a
            // new connection generation. The reconnect snapshot is authoritative.
            this.queue = this.queue.filter(({ event }) => !event.startsWith('game:'))
            if (this.closed) return;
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
        this.handlers.clear()
    }

    close() {
        this.closed = true;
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

const lobbySockets = new Map<string, { ws: WsClient; expiry: ReturnType<typeof setTimeout> }>()

// Keep the waiting seat connected while the lobby route loads after a restart.
export function handoffToLobby(roomCode: string, playerId: string, ws: WsClient) {
    const key = `${roomCode}/${playerId}`
    claimLobbySocket(roomCode, playerId)?.close()
    ws.clearHandlers()
    const expiry = setTimeout(() => {
        lobbySockets.delete(key)
        ws.close()
    }, 20_000)
    lobbySockets.set(key, { ws, expiry })
}

export function claimLobbySocket(roomCode: string, playerId: string): WsClient | undefined {
    const key = `${roomCode}/${playerId}`
    const retained = lobbySockets.get(key)
    if (!retained) return
    clearTimeout(retained.expiry)
    lobbySockets.delete(key)
    return retained.ws
}
