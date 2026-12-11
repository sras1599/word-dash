import { useMutation, useQuery } from '@tanstack/react-query'
import { createRoom, getInvite, joinInvite, type RoomCreationOptions } from './api'

export function useEnterRoomMutation(token?: string, options?: RoomCreationOptions) {
    return useMutation({
        mutationFn: (name: string) => token === undefined ? createRoom(name, options) : joinInvite(token, name),
    })
}

export function useInviteQuery(token: string) {
    return useQuery({
        queryKey: ['invites', token],
        queryFn: ({ signal }) => getInvite(token, signal),
        refetchOnMount: 'always',
        refetchOnWindowFocus: false,
        retry: false,
    })
}
