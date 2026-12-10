import type { FormEventHandler, InputHTMLAttributes } from 'react'
import { FormField, getFormFieldDescription, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'

type HomeTextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>

type JoinGamePanelProps = {
    nameError: string
    roomCodeError: string
    isLoading: boolean
    isBlocked: boolean
    nameInputProps: HomeTextInputProps
    roomCodeInputProps: HomeTextInputProps
    onSubmit: FormEventHandler<HTMLFormElement>
}

export function JoinGamePanel({
    nameError,
    roomCodeError,
    isLoading,
    isBlocked,
    nameInputProps,
    roomCodeInputProps,
    onSubmit,
}: JoinGamePanelProps) {
    return (
        <form
            className="page-home__form"
            aria-label="Join lobby"
            onSubmit={onSubmit}
            noValidate
        >
            <FormField id="join-name" label="Your name" error={nameError}>
                <TextInput
                    id="join-name"
                    className="page-home__name-input"
                    data-bwignore="true"
                    invalid={!!nameError}
                    autoComplete="off"
                    aria-describedby={getFormFieldDescription('join-name', false, !!nameError)}
                    {...nameInputProps}
                />
            </FormField>

            <FormField id="join-room-code" label="Room code" error={roomCodeError}>
                <TextInput
                    id="join-room-code"
                    data-bwignore="true"
                    invalid={!!roomCodeError}
                    autoComplete="off"
                    autoCapitalize="characters"
                    aria-describedby={getFormFieldDescription('join-room-code', false, !!roomCodeError)}
                    {...roomCodeInputProps}
                />
            </FormField>

            <TactileButton className="page-home__submit" type="submit" pending={isLoading} disabled={isBlocked}>
                {isLoading ? 'Joining…' : 'Join lobby'}
            </TactileButton>
        </form>
    )
}
