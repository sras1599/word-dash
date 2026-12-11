import { useEffect } from 'react'

export function useBeforeUnloadWarning(enabled: boolean) {
    useEffect(() => {
        if (!enabled) return

        function warnBeforeUnload(event: BeforeUnloadEvent) {
            event.preventDefault()
            event.returnValue = true
        }

        window.addEventListener('beforeunload', warnBeforeUnload)
        return () => window.removeEventListener('beforeunload', warnBeforeUnload)
    }, [enabled])
}
