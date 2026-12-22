import {
    Briefcase,
    Check,
    CircleHelp,
    DoorOpen,
    Layers,
    Keyboard,
    ListX,
    Minus,
    Plus,
    Settings,
    SlidersHorizontal,
    Timer,
    Trash2,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react'

type IconName =
    | 'tune'
    | 'timer'
    | 'minus'
    | 'plus'
    | 'check'
    | 'door'
    | 'group'
    | 'bag'
    | 'person'
    | 'help'
    | 'settings'
    | 'cards'
    | 'clear'
    | 'clearBoard'
    | 'keyboard'

type IconProps = {
    name: IconName
    className?: string
}

const ICONS: Record<IconName, LucideIcon> = {
    tune: SlidersHorizontal,
    timer: Timer,
    minus: Minus,
    plus: Plus,
    check: Check,
    door: DoorOpen,
    group: Users,
    bag: Briefcase,
    person: User,
    help: CircleHelp,
    settings: Settings,
    cards: Layers,
    clear: Trash2,
    clearBoard: ListX,
    keyboard: Keyboard,
}

export function Icon({ name, className }: IconProps) {
    const LucideIcon = ICONS[name]

    return <LucideIcon aria-hidden="true" className={className} />
}
