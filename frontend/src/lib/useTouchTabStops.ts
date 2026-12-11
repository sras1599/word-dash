import { useEffect } from 'react'

const touchInput = '(hover: none) and (pointer: coarse)'
const tabStopSelector = 'a[href], button, input, select, textarea, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]'

export function useTouchTabStops() {
    useEffect(() => {
        const touch = window.matchMedia(touchInput)
        const originalTabIndexes = new Map<HTMLElement, string | null>()

        function restoreTabIndex(element: HTMLElement, value: string | null) {
            if (value === null) element.removeAttribute('tabindex')
            else element.setAttribute('tabindex', value)
        }

        function updateTabStops(records: MutationRecord[] = []) {
            observer.disconnect()
            for (const { type, target } of records) {
                if (type === 'attributes' && target instanceof HTMLElement) {
                    originalTabIndexes.delete(target)
                }
            }

            for (const [element, value] of originalTabIndexes) {
                if (!touch.matches || !element.isConnected) {
                    restoreTabIndex(element, value)
                    originalTabIndexes.delete(element)
                }
            }

            if (!touch.matches) return

            document.body.querySelectorAll<HTMLElement>(tabStopSelector).forEach((element) => {
                const tabIndex = element.getAttribute('tabindex')
                if (tabIndex === '-1') return
                originalTabIndexes.set(element, tabIndex)
                element.setAttribute('tabindex', '-1')
            })
            observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex'] })
        }

        const observer = new MutationObserver(updateTabStops)
        const onInputChange = () => updateTabStops(observer.takeRecords())
        onInputChange()
        touch.addEventListener('change', onInputChange)

        return () => {
            observer.disconnect()
            touch.removeEventListener('change', onInputChange)
            originalTabIndexes.forEach((value, element) => restoreTabIndex(element, value))
        }
    }, [])
}
