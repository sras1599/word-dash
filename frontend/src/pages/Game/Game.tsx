import confetti from 'canvas-confetti'
import { useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { GameBoard } from '../../components/GameBoard/GameBoard'
import { PartyShell } from '../../components/ui/Party'
import type { GameState } from '../../lib/gameTypes'
import { session } from '../../lib/session'
import { soundEngine } from '../../lib/sound'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { GameHud } from './components/GameHud'
import { GameOverDialog } from './components/GameOverDialog'
import { GameStateScreen } from './components/GameStateScreen'
import { GameTopBar } from './components/GameTopBar'
import { useGameRoom } from './hooks/useGameRoom'
import './Game.css'

function getGameTitle(
    roomCode: string | undefined,
    gameState: GameState | null,
    localPlayerId: string,
): string {
    const roomLabel = roomCode ? roomCode.toUpperCase() : 'Game'

    if (!gameState) {
        return `${roomLabel} - Loading`
    }

    if (gameState.phase === 'finished') {
        const winner = gameState.winnerId
            ? gameState.players.find((player) => player.id === gameState.winnerId)
            : null

        return winner ? `${winner.name} won ${roomLabel}` : `${roomLabel} - Game Over`
    }

    if (gameState.phase === 'waiting') {
        return `${roomLabel} - Preparing`
    }

    if (gameState.turn.currentPlayerId === localPlayerId) {
        return `Your Turn - ${roomLabel}`
    }

    const currentPlayer = gameState.players.find((player) => player.id === gameState.turn.currentPlayerId)
    return currentPlayer ? `${currentPlayer.name}'s Turn - ${roomLabel}` : `${roomLabel} - Playing`
}

export function Game() {
    const { roomCode } = useParams<{ roomCode: string }>()
    const navigate = useNavigate()
    const localPlayerId = session.getPlayerId() ?? ''
    const {
        gameState, confirmedWordBoard, rejectionFeedback, rejectionCount, timeRemainingMs,
        turnDurationMs, draw, place, unplace, clearWord, clearBoard, discard, restartLobby, restartPending, restartError, close,
    } = useGameRoom(roomCode, localPlayerId)
    const players = gameState?.players
    const localPlayerData = players?.find((player) => player.id === localPlayerId) ?? null
    const localPlayer = useMemo(() => {
        if (!localPlayerData) return null
        return { ...localPlayerData, hand: localPlayerData.hand ?? [] }
    }, [localPlayerData])
    const opponents = useMemo(() => players?.filter((player) => player.id !== localPlayerId) ?? [], [players, localPlayerId])
    const playerOrder = useMemo(() => players?.map((player) => player.id) ?? [], [players])
    useDocumentTitle(getGameTitle(roomCode, gameState, localPlayerId))

    const phase = gameState?.phase
    const winnerId = gameState?.winnerId
    const previousPhase = useRef(phase)
    useEffect(() => {
        const roundJustEnded = previousPhase.current === 'playing' && phase === 'finished'
        previousPhase.current = phase
        if (roundJustEnded && winnerId) {
            soundEngine.playSuccess()
            void confetti({
                particleCount: 26,
                spread: 60,
                startVelocity: 22,
                scalar: 0.75,
                origin: { y: 0.48 },
                colors: ['#ffc83d', '#2ec4b6', '#ff7a3d', '#a894fa', '#5b3fd6'],
                disableForReducedMotion: true,
            })
        }
    }, [phase, winnerId])

    function handleHome() {
        close()
        session.clear()
        navigate('/')
    }

    if (!roomCode || !localPlayerId) {
        return (
            <PartyShell className="page-game page-game--error">
                <GameStateScreen
                    title="Invalid session"
                    copy="Please rejoin from the home page."
                    actionLabel="Return Home"
                    onAction={handleHome}
                />
            </PartyShell>
        )
    }

    if (!gameState) {
        return (
            <PartyShell className="page-game page-game--loading">
                <GameStateScreen />
            </PartyShell>
        )
    }

    const winner = gameState.winnerId
        ? gameState.players.find((player) => player.id === gameState.winnerId) ?? null
        : null
    const isHost = gameState.hostPlayerId === localPlayerId
    const isLocalTurn = gameState.turn.currentPlayerId === localPlayerId
    const isArrangePhase = gameState.phase === 'playing' && isLocalTurn && gameState.turn.phase === 'arrange'
    const timerIsUrgent =
        gameState.phase === 'playing' &&
        gameState.turn.phase !== 'idle' &&
        turnDurationMs > 0 &&
        timeRemainingMs < 15_000
    const drawnCardId = gameState.turn.drawnCard?.id ?? null
    const handCount = localPlayerData?.handCount ?? localPlayer?.hand.length ?? 0
    return (
        <PartyShell className="page-game page-game--table" showSoundToggle={false}>
            <GameTopBar onHome={handleHome} />

            <GameHud
                gameState={gameState}
                localPlayerId={localPlayerId}
                timeRemainingMs={timeRemainingMs}
                turnDurationMs={turnDurationMs}
                timerIsUrgent={timerIsUrgent}
            />

            {rejectionFeedback && (
                <div className="page-game__rejection" role="alert">
                    {rejectionFeedback}
                </div>
            )}

            <main className="wd-content-layer page-game__main">
                <GameBoard
                    key={`${roomCode}/${gameState.matchId ?? 0}`}
                    phase={gameState.phase}
                    playerOrder={playerOrder}
                    localPlayerId={localPlayerId}
                    winnerId={gameState.winnerId}
                    localPlayer={localPlayer}
                    confirmedWordBoard={confirmedWordBoard}
                    rejectionCount={rejectionCount}
                    opponents={opponents}
                    turn={gameState.turn}
                    variation={gameState.variation}
                    discardTopCard={gameState.discardPileTop}
                    drawPileCount={gameState.drawPileCount}
                    handCount={handCount}
                    drawnCardId={drawnCardId}
                    willAutoDiscardCardId={isArrangePhase && timerIsUrgent ? drawnCardId : null}
                    onDraw={draw}
                    onPlace={place}
                    onUnplace={unplace}
                    onClearWord={clearWord}
                    onClearBoard={clearBoard}
                    onDiscard={discard}
                />
            </main>

            {gameState.phase === 'finished' && winner && (
                <GameOverDialog
                    winner={winner}
                    isHost={isHost}
                    restartPending={restartPending}
                    restartError={restartError}
                    onPlayAgain={restartLobby}
                    onHome={handleHome}
                />
            )}
        </PartyShell>
    )
}
