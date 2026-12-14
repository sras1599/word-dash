import type { ComponentProps } from 'react'
import { TextInput } from '../../../components/ui'
import './PlayerNameInput.css'

type PlayerNameInputProps = Omit<ComponentProps<typeof TextInput>, 'autoComplete' | 'className' | 'size' | 'spellCheck' | 'type'>

export function PlayerNameInput(props: PlayerNameInputProps) {
    return (
        <TextInput
            {...props}
            className="wd-player-name-input"
            data-bwignore="true"
            autoComplete="off"
            spellCheck={false}
        />
    )
}
