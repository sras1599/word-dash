import { useMutation, useQuery } from '@tanstack/react-query'
import { createRoom, joinRoom, validateRoom } from './api'

export const roomKeys = {
    all: ['rooms'] as const,
    detail: (roomCode: string) => [...roomKeys.all, roomCode] as const,
}

export function useCreateRoomMutation() {
    return useMutation({
        mutationFn: createRoom,
    })
}

export function useJoinRoomMutation() {
    return useMutation({
        mutationFn: ({ roomCode, name }: { roomCode: string; name: string }) => joinRoom(roomCode, name),
    })
}

export function useValidateRoomQuery(roomCode: string | undefined, playerId: string) {
    return useQuery({
        queryKey: [...roomKeys.detail(roomCode ?? ''), playerId],
        queryFn: () => validateRoom(roomCode ?? '', playerId),
        enabled: !!roomCode && !!playerId,
        retry: false,
        refetchOnWindowFocus: false,
    })
}
