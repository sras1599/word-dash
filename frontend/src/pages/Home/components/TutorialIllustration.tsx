import { LetterCard } from '../../../components/ui/Party'

export type TutorialArt = 'start' | 'draw' | 'arrange' | 'discard' | 'win'

const EXAMPLE_WORDS = ['CAT', 'BIRD']

export function TutorialIllustration({ art }: { art: TutorialArt }) {
    return (
        <svg className="page-home__tutorial-art" viewBox="0 0 260 120" aria-hidden="true">
            <ellipse className="page-home__art-ground" cx="130" cy="103" rx="98" ry="11" />
            {art === 'start' && (
                <>
                    <LetterCard x="23" y="30" width="43" height="54" letter="B" tone="lilac" transform="rotate(-13 45 57)" />
                    <LetterCard x="54" y="22" width="43" height="54" letter="A" tone="gold" transform="rotate(8 76 49)" />
                    <LetterCard x="42" y="50" width="43" height="54" letter="C" tone="mint" transform="rotate(-5 64 77)" />
                    <rect x="109" y="13" width="127" height="90" rx="14" fill="#cfbbff" className="page-home__art-board" />
                    {EXAMPLE_WORDS.map((word, row) => (
                        <g key={word} transform={`translate(${word.length === 3 ? 132 : 118} ${23 + row * 36})`}>
                            {Array.from(word, (letter, column) => (
                                <rect key={letter} x={column * 28} width="25" height="32" rx="5" className="page-home__art-slot" />
                            ))}
                        </g>
                    ))}
                </>
            )}
            {art === 'draw' && (
                <>
                    <g className="page-home__art-deck">
                        <rect x="44" y="42" width="60" height="62" rx="10" fill="#9b80f0" />
                        <rect x="49" y="35" width="60" height="62" rx="10" fill="#cfbbff" />
                        <rect x="55" y="27" width="60" height="62" rx="10" fill="#5b3fd6" />
                        <path d="m68 43 34 30m0-30-34 30" stroke="#e5d8ff" />
                    </g>
                    <path className="page-home__art-trail" d="M120 75c12-19 26-24 45-23" />
                    <g className="page-home__art-draw">
                        <LetterCard x="158" y="12" width="58" height="74" letter="W" tone="gold" />
                    </g>
                    <path className="page-home__art-spark" d="m221 28 4-8 4 8 8 4-8 4-4 8-4-8-8-4zM139 20h12m-6-6v12" />
                </>
            )}
            {art === 'arrange' && (
                <>
                    <rect x="42" y="51" width="176" height="49" rx="16" fill="#cfbbff" className="page-home__art-board" />
                    <path className="page-home__art-trail" d="M100 57v34m60-34v34" />
                    <g className="page-home__art-word">
                        <LetterCard x="57" y="22" width="46" height="58" letter="C" tone="orange" />
                        <LetterCard x="107" y="22" width="46" height="58" letter="A" tone="gold" />
                        <LetterCard x="157" y="22" width="46" height="58" letter="T" tone="mint" />
                    </g>
                    <path className="page-home__art-spark" d="M31 46h13m-6-6v12m188 26h13m-6-6v12" />
                </>
            )}
            {art === 'discard' && (
                <>
                    <g className="page-home__art-clock">
                        <circle cx="90" cy="62" r="33" fill="#ffc83d" />
                        <path d="M90 38V25m-9 0h18m-9 15v22l15 8" />
                        <path d="M28 52h18m-25 13h20m-12 13h17" />
                    </g>
                    <path d="M150 89h62l-8 15h-46z" fill="#2ec4b6" className="page-home__art-board" />
                    <g className="page-home__art-discard">
                        <LetterCard x="157" y="18" width="51" height="65" letter="R" tone="orange" />
                    </g>
                    <path className="page-home__art-spark" d="m220 37 6-10m2 21 11-2m-13 14 9 7m-89-39 5-10" />
                </>
            )}
            {art === 'win' && (
                <>
                    <rect x="53" y="9" width="154" height="98" rx="15" fill="#ffdf91" className="page-home__art-board" />
                    {EXAMPLE_WORDS.map((word, row) => (
                        <g key={word} transform={`translate(65 ${17 + row * 43})`}>
                            {Array.from(word, (letter, column) => (
                                <LetterCard
                                    key={letter}
                                    x={column * 28}
                                    width="29"
                                    height="37"
                                    letter={letter}
                                    tone={'AEIOU'.includes(letter) ? 'gold' : 'cream'}
                                />
                            ))}
                            <circle cx="123" cy="18" r="10" fill="#87e3d7" className="page-home__art-board" />
                            <path d="m119 18 3 3 5-6" fill="none" className="page-home__art-board" />
                        </g>
                    ))}
                    <path className="page-home__art-spark" d="m21 37 4-8 4 8 8 4-8 4-4 8-4-8-8-4zM31 77h12m-6-6v12m187-56h12m-6-6v12m-5 32 4-8 4 8 8 4-8 4-4 8-4-8-8-4z" />
                </>
            )}
        </svg>
    )
}
