// Canvas confetti needs resolved hex colours instead of CSS variable references.
export function confettiColors(event: 'invite' | 'win') {
    const palette = event === 'invite'
        ? ['plum', 'orange', 'gold', 'mint']
        : ['gold', 'mint', 'orange', 'lavender', 'plum']
    const styles = getComputedStyle(document.documentElement)
    return palette.map(name => styles.getPropertyValue(`--wd-${name}`).trim())
}
