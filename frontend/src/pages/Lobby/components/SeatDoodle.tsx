export function SeatDoodle({ seat }: { seat: number }) {
    return (
        <svg className="page-lobby__seat-doodle" viewBox="0 0 80 78" aria-hidden="true">
            <ellipse cx="40" cy="66" rx="24" ry="4" fill="var(--wd-ink)" opacity=".12" stroke="none" />
            {seat === 2 ? (
                <>
                    <g transform="rotate(-17 36 41)">
                        <rect x="19" y="15" width="34" height="51" rx="7" fill="var(--wd-player-local)" />
                        <path d="M26 34q3-4 6 0m9 0q3-4 6 0" fill="none" />
                        <ellipse cx="37" cy="44" rx="3.5" ry="3" fill="#ffb99e" />
                        <path d="M25 23h6" stroke="#fff" />
                    </g>
                    <path d="M56 21h8l-8 8h8m1-18h6l-6 6h6" fill="none" />
                </>
            ) : seat === 3 ? (
                <>
                    <g transform="rotate(12 38 40)">
                        <rect x="20" y="12" width="36" height="52" rx="7" fill="#bbeddf" />
                        <path d="M32 31a6.5 6.5 0 1 1 9 6c-2 1-3 2-3 5m0 7v.5" fill="none" strokeWidth="3" />
                        <path d="M26 20h6" stroke="#fff" />
                    </g>
                    <path d="m64 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffcf70" />
                </>
            ) : (
                <>
                    <path d="M13 59h54" fill="none" stroke="#786493" opacity=".7" />
                    <g transform={seat === 1 ? 'rotate(-14 39 42)' : 'rotate(9 39 42)'}>
                        <rect x="23" y="14" width="32" height="49" rx="7" fill="#ffd5af" />
                        <circle cx="34" cy="34" r="5" fill="#fff" />
                        <circle cx="45" cy="34" r="5" fill="#fff" />
                        <path d="M36 34v.5m11-.5v.5" strokeWidth="3" />
                        <path d="M36 45q4 4 8-1M28 22h6" fill="none" />
                    </g>
                    <path d="M14 26l-3-5m2 13-6-1" fill="none" />
                </>
            )}
        </svg>
    )
}
