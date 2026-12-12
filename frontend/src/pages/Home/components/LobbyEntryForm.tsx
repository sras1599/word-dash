import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { RoomCreationOptions } from '../../../lib/api'
import { FormField, getFormFieldDescription, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'
import { useHomeActions } from '../hooks/useHomeActions'

type LobbyEntryFormProps = {
    token?: string
    options?: RoomCreationOptions
    children?: ReactNode
    onEntryStart?: () => void
}

export function LobbyEntryForm({ token, options, children, onEntryStart }: LobbyEntryFormProps) {
    const navigate = useNavigate()
    const { nameError, inProgress, submitError, isLoading, nameInputProps, onSubmit } = useHomeActions(token, options, onEntryStart)
    const joining = token !== undefined
    const action = joining ? 'Join lobby' : 'Create lobby'

    return (
        <form className="page-home__form" aria-label={action} onSubmit={onSubmit} noValidate>
            <FormField id="lobby-name" label="Your name" error={nameError}>
                <TextInput
                    id="lobby-name"
                    className="page-home__name-input"
                    data-bwignore="true"
                    invalid={!!nameError}
                    autoComplete="off"
                    spellCheck={joining ? undefined : false}
                    aria-describedby={getFormFieldDescription('lobby-name', false, !!nameError)}
                    {...nameInputProps}
                />
            </FormField>

            {children}

            {submitError && (
                <p className="page-home__error" role="alert">{submitError}</p>
            )}

            <TactileButton className="page-home__submit" type="submit" pending={isLoading}>
                {isLoading ? (joining ? 'Joining…' : 'Creating…') : inProgress ? 'Retry' : action}
            </TactileButton>
            {inProgress && <TactileButton type="button" onClick={() => navigate('/')}>Go home</TactileButton>}
        </form>
    )
}
