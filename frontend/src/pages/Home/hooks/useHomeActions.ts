import { useRef, useState, type FormEventHandler } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../../lib/api'
import type { RoomMode } from '../../../lib/gameTypes'
import { useCreateRoomMutation, useJoinRoomMutation } from '../../../lib/roomQueries'
import { type CreateRoomFormValues, createRoomSchema, type JoinRoomFormValues, joinRoomSchema } from '../../../lib/schemas'
import { session } from '../../../lib/session'

const LAST_PLAYER_NAME_KEY = 'wordit_lastPlayerName'

function getLastPlayerName() {
    try {
        return localStorage.getItem(LAST_PLAYER_NAME_KEY) ?? ''
    } catch {
        return ''
    }
}

export function useHomeActions(initialRoomCode: string, mode: RoomMode, botCount: number) {
    const navigate = useNavigate()
    const createRoomMutation = useCreateRoomMutation()
    const joinRoomMutation = useJoinRoomMutation()
    const submitting = useRef(false)
    const [lastPlayerName] = useState(getLastPlayerName)

    const createForm = useForm<CreateRoomFormValues>({
        resolver: zodResolver(createRoomSchema),
        defaultValues: { name: lastPlayerName },
    })

    const joinForm = useForm<JoinRoomFormValues>({
        resolver: zodResolver(joinRoomSchema),
        defaultValues: { name: lastPlayerName, roomCode: initialRoomCode },
    })

    function enterLobby(roomCode: string, playerId: string, name: string) {
        session.setPlayerId(playerId)
        session.setRoomCode(roomCode)
        try {
            localStorage.setItem(LAST_PLAYER_NAME_KEY, name)
        } catch {
            // Saving the name is optional when browser storage is unavailable.
        }
        navigate(`/lobby/${roomCode}`)
    }

    const handleCreateSubmit: FormEventHandler<HTMLFormElement> = (event) => {
        return createForm.handleSubmit(async ({ name }) => {
            if (submitting.current) return
            submitting.current = true
            createRoomMutation.reset()
            try {
                const playerName = name.trim()
                const { roomCode, playerId } = await createRoomMutation.mutateAsync(
                    mode === 'bot' ? { name: playerName, mode, botCount } : { name: playerName },
                )
                enterLobby(roomCode, playerId, playerName)
            } catch {
                createForm.setError('root', {
                    message: 'Unable to create room. Please try again',
                })
            } finally {
                submitting.current = false
            }
        })(event)
    }

    const handleJoinSubmit: FormEventHandler<HTMLFormElement> = (event) => {
        return joinForm.handleSubmit(async ({ name, roomCode }) => {
            if (submitting.current) return
            submitting.current = true
            joinRoomMutation.reset()
            try {
                const playerName = name.trim()
                const { roomCode: rc, playerId } = await joinRoomMutation.mutateAsync({
                    roomCode: roomCode.trim().toUpperCase(),
                    name: playerName,
                })
                enterLobby(rc, playerId, playerName)
            } catch (err) {
                if (err instanceof ApiError && err.status === 409) {
                    joinForm.setError('name', { message: 'That name is already taken in this room.' })
                } else if (err instanceof ApiError && err.status === 403) {
                    joinForm.setError('roomCode', { message: 'This is a solo game against computer players.' })
                } else {
                    joinForm.setError('roomCode', { message: 'Invalid room code. Please try again.' })
                }
            } finally {
                submitting.current = false
            }
        })(event)
    }

    const joinRoomCodeInputProps = joinForm.register('roomCode', {
        onChange: (event) => {
            const target = event.target as HTMLInputElement
            target.value = target.value.toUpperCase()
        },
    })

    return {
        createForm: {
            nameInputProps: createForm.register('name'),
            nameError: createForm.formState.errors.name?.message ?? '',
            submitError: createForm.formState.errors.root?.message ?? '',
            isLoading: createRoomMutation.isPending,
        },
        joinForm: {
            nameInputProps: joinForm.register('name'),
            roomCodeInputProps: joinRoomCodeInputProps,
            nameError: joinForm.formState.errors.name?.message ?? '',
            roomCodeError: joinForm.formState.errors.roomCode?.message ?? '',
            isLoading: joinRoomMutation.isPending,
        },
        handleCreateSubmit,
        handleJoinSubmit,
    }
}
