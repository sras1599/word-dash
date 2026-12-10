import { LetterCard } from '../../../components/ui/Party'

export function TutorialIllustration({ step }: { step: number }) {
    return (
        <svg className="page-home__tutorial-art" viewBox="0 0 260 120" aria-hidden="true">
            <ellipse className="page-home__art-ground" cx="130" cy="103" rx="98" ry="11" />
            {step === 0 && (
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
            {step === 1 && (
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
            {step === 2 && (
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
        </svg>
    )
}
