import type { FormEventHandler, InputHTMLAttributes, ReactNode } from 'react'
import { FormField, getFormFieldDescription, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'

type HomeTextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>

type CreateGamePanelProps = {
    nameError: string
    submitError: string
    isLoading: boolean
    isBlocked: boolean
    nameInputProps: HomeTextInputProps
    onSubmit: FormEventHandler<HTMLFormElement>
    children?: ReactNode
}

export function CreateGamePanel({
    nameError,
    submitError,
    isLoading,
    isBlocked,
    nameInputProps,
    onSubmit,
    children,
}: CreateGamePanelProps) {
    return (
        <form
            className="page-home__form"
            aria-label="Create lobby"
            onSubmit={onSubmit}
            noValidate
        >
            <FormField id="create-name" label="Your name" error={nameError}>
                <TextInput
                    id="create-name"
                    className="page-home__name-input"
                    data-bwignore="true"
                    invalid={!!nameError}
                    autoComplete="off"
                    aria-describedby={getFormFieldDescription('create-name', false, !!nameError)}
                    {...nameInputProps}
                />
            </FormField>

            {children}

            {submitError && (
                <p className="page-home__error" role="alert">
                    {submitError}
                </p>
            )}

            <TactileButton className="page-home__submit" type="submit" pending={isLoading} disabled={isBlocked}>
                {isLoading ? 'Creating…' : 'Create lobby'}
            </TactileButton>
        </form>
    )
}
