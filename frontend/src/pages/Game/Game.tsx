import confetti from 'canvas-confetti'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { GameBoard } from '../../components/GameBoard/GameBoard'
import { PartyShell } from '../../components/ui/Party'
import { LeaveDialog } from '../../components/ui/Party/LeaveDialog'
import type { GameState } from '../../lib/gameTypes'
import { session } from '../../lib/session'
import { soundEngine } from '../../lib/sound'
import { useBeforeUnloadWarning } from '../../lib/useBeforeUnloadWarning'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { GameHud } from './components/GameHud'
import { GameOverDialog } from './components/GameOverDialog'
import { GameStateScreen } from './components/GameStateScreen'
import { GameTopBar } from './components/GameTopBar'
import { useGameRoom } from './hooks/useGameRoom'
import './Game.css'

function getGameTitle(
    gameState: GameState | null,
    localPlayerId: string,
): string {
    if (!gameState) {
        return 'Game - Loading'
    }

    if (gameState.phase === 'finished') {
        const winner = gameState.winnerId
            ? gameState.players.find((player) => player.id === gameState.winnerId)
            : null

        return winner ? `${winner.name} won the game` : 'Game Over'
    }

    if (gameState.phase === 'waiting') {
        return 'Game - Preparing'
    }

    if (gameState.turn.currentPlayerId === localPlayerId) {
        return 'Your Turn - Game'
    }

    const currentPlayer = gameState.players.find((player) => player.id === gameState.turn.currentPlayerId)
    return currentPlayer ? `${currentPlayer.name}'s Turn - Game` : 'Game - Playing'
}

export function Game() {
    const navigate = useNavigate()
    const [savedSession] = useState(session.read)
    const [confirmingLeave, setConfirmingLeave] = useState(false)
    const roomCode = savedSession?.roomCode
    const localPlayerId = savedSession?.playerId ?? ''
    const {
        connectionError, gameState, confirmedWordBoard, rejectionFeedback, rejectionCount, timeRemainingMs,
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
    useDocumentTitle(getGameTitle(gameState, localPlayerId))

    const phase = gameState?.phase
    useBeforeUnloadWarning(phase === 'playing')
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

    function leaveGame() {
        close()
        if (phase === 'finished' && savedSession) session.clear(savedSession)
        navigate('/', { replace: true })
    }

    function handleHome() {
        if (phase === 'playing') {
            setConfirmingLeave(true)
        } else {
            leaveGame()
        }
    }

    if (!savedSession) return <Navigate to="/" replace />

    if (connectionError) {
        return (
            <PartyShell className="page-game page-game--error">
                <GameStateScreen
                    title="Unable to connect"
                    copy="We could not reach the game. Return home to try again."
                    actionLabel="Go home"
                    onAction={leaveGame}
                />
            </PartyShell>
        )
    }

    if (!gameState) {
        return (
            <PartyShell className="page-game page-game--loading">
                <GameStateScreen onAction={leaveGame} />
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
        <PartyShell
            className={phase === 'finished' ? 'page-game page-game--table page-game--finished' : 'page-game page-game--table'}
            showSoundToggle={false}
        >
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
                    key={`${roomCode}:${localPlayerId}:${gameState.matchId ?? 0}`}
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
            <LeaveDialog
                open={confirmingLeave && phase === 'playing'}
                title="Leave the game?"
                description="A game is in progress. You will return home and can rejoin before the game ends."
                onOpenChange={setConfirmingLeave}
                onLeave={leaveGame}
            />
        </PartyShell>
    )
}
