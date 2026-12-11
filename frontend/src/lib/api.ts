import { API_BASE_URL } from './config';
import type { RoomMode } from './gameTypes';

export class ApiError extends Error {
    readonly status: number;

    constructor(status: number) {
        super(`HTTP ${status}`);
        this.name = 'ApiError';
        this.status = status;
    }
}

async function get<TResponse>(path: string): Promise<TResponse> {
    const res = await fetch(`${API_BASE_URL}${path}`);
    if (!res.ok) throw new ApiError(res.status);
    return res.json() as Promise<TResponse>;
}

async function post<TBody, TResponse>(path: string, body: TBody): Promise<TResponse> {
    const res = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new ApiError(res.status);
    return res.json() as Promise<TResponse>;
}

type CreateRoomResponse = {
    roomCode: string;
    playerId: string;
};

export type CreateRoomRequest =
    | { name: string; mode?: 'friends' }
    | { name: string; mode: 'bot'; botCount: number };

export const createRoom = (request: CreateRoomRequest) =>
    post<CreateRoomRequest, CreateRoomResponse>('/rooms', request);

export const joinRoom = (roomCode: string, name: string) =>
    post<{ name: string }, CreateRoomResponse>(`/rooms/${encodeURIComponent(roomCode)}/join`, { name });

export const validateRoom = (roomCode: string, playerId: string) =>
    get<{ roomCode: string; mode: RoomMode }>(
        `/rooms/${encodeURIComponent(roomCode)}?${new URLSearchParams({ playerId })}`,
    );
