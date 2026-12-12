import { useEffect, useRef, useState, type FormEventHandler } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { ApiError, type RoomCreationOptions } from '../../../lib/api'
import { useEnterRoomMutation } from '../../../lib/roomQueries'
import { createRoomSchema, type CreateRoomFormValues } from '../../../lib/schemas'
import { session } from '../../../lib/session'

const LAST_PLAYER_NAME_KEY = 'wordit_lastPlayerName'

function getLastPlayerName() {
    try {
        return localStorage.getItem(LAST_PLAYER_NAME_KEY) ?? ''
    } catch {
        return ''
    }
}

export function useHomeActions(token?: string, options?: RoomCreationOptions, onEntryStart?: () => void) {
    const navigate = useNavigate()
    const mutation = useEnterRoomMutation(token, options)
    const submitting = useRef(false)
    const mounted = useRef(false)
    const [lastPlayerName] = useState(getLastPlayerName)
    const form = useForm<CreateRoomFormValues>({
        resolver: zodResolver(createRoomSchema),
        defaultValues: { name: lastPlayerName },
    })

    useEffect(() => {
        mounted.current = true
        return () => { mounted.current = false }
    }, [])

    const onSubmit: FormEventHandler<HTMLFormElement> = (event) => {
        return form.handleSubmit(async ({ name }) => {
            if (submitting.current) return
            submitting.current = true
            form.clearErrors()
            try {
                onEntryStart?.()
                const entry = await mutation.mutateAsync(name)
                if (!mounted.current) return
                session.save(entry)
                try {
                    localStorage.setItem(LAST_PLAYER_NAME_KEY, name)
                } catch {
                    // Saving the name is optional.
                }
                navigate('/lobby', { replace: token !== undefined })
            } catch (error) {
                if (!mounted.current) return
                if (error instanceof ApiError) {
                    if (error.code === 'GAME_IN_PROGRESS') {
                        form.setError('root', { type: 'playing', message: 'A game is in progress. Try again when the lobby reopens.' })
                        return
                    }
                    if (error.code === 'ROOM_NOT_FOUND') {
                        form.setError('root', { message: error.message })
                        return
                    }
                    if (token !== undefined && error.status === 409) {
                        form.setError('name', { message: 'That name is already taken in this room.' })
                        return
                    }
                }
                form.setError('root', {
                    message: token === undefined ? 'Unable to create the lobby. Try again.' : 'Unable to join the lobby. Try again.',
                })
            } finally {
                submitting.current = false
            }
        })(event)
    }

    return {
        nameInputProps: form.register('name'),
        nameError: form.formState.errors.name?.message ?? '',
        inProgress: form.formState.errors.root?.type === 'playing',
        submitError: form.formState.errors.root?.message ?? '',
        isLoading: mutation.isPending,
        onSubmit,
    }
}
