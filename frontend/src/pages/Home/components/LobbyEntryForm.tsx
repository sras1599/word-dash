import { FormField, getFormFieldDescription, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'
import { useHomeActions } from '../hooks/useHomeActions'

export function LobbyEntryForm({ token }: { token?: string }) {
    const { nameError, submitError, isLoading, nameInputProps, onSubmit } = useHomeActions(token)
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
                    aria-describedby={getFormFieldDescription('lobby-name', false, !!nameError)}
                    {...nameInputProps}
                />
            </FormField>

            {submitError && (
                <p className="page-home__error" role="alert">{submitError}</p>
            )}

            <TactileButton className="page-home__submit" type="submit" pending={isLoading}>
                {isLoading ? (joining ? 'Joining…' : 'Creating…') : action}
            </TactileButton>
        </form>
    )
}
