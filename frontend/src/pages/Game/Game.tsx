import confetti from 'canvas-confetti'
import { confettiColors } from '../../components/ui/Party/confettiColors'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useBlocker, useNavigate } from 'react-router-dom'
import { GameBoard } from '../../components/GameBoard/GameBoard'
import { PartyShell } from '../../components/ui/Party'
import { ForfeitDialog } from '../../components/ui/Party/ForfeitDialog'
import { duration } from '../../lib/turnTimer'
import { RecoveryPanel } from './components/RecoveryPanel'
import type { GameState } from '../../lib/gameTypes'
import { session } from '../../lib/session'
import { soundEngine } from '../../lib/sound'
import { useBeforeUnloadWarning } from '../../lib/useBeforeUnloadWarning'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { GameHud, type GameHudProps } from './components/GameHud'
import { GameOverDialog } from './components/GameOverDialog'
import { GameStateScreen } from './components/GameStateScreen'
import { GameTopBar } from './components/GameTopBar'
import { useDiscardWarning } from './hooks/useDiscardWarning'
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

const LiveHudContext = createContext<GameHudProps | null>(null)

function LiveGameHud() {
    const props = useContext(LiveHudContext)
    return props && <GameHud {...props} />
}

// Keep the memoized board's slot stable while the clock updates its consumer.
const turnGuidance = <LiveGameHud />

export function Game() {
    const navigate = useNavigate()
    const [savedSession] = useState(session.read)
    const [confirmingLeave, setConfirmingLeave] = useState(false)
    const roomCode = savedSession?.roomCode
    const localPlayerId = savedSession?.playerId ?? ''
    const {
        connectionError, serverNow, estimate, retry, notice, ended, gameState, confirmedWordBoard, rejectionFeedback, rejectionCount, timeRemainingMs,
        turnDurationMs, draw, place, unplace, clearWord, clearBoard, discard, restartLobby, restartPending, restartError, close,
    } = useGameRoom(roomCode, localPlayerId)
    const players = gameState?.players
    const localPlayerData = players?.find((player) => player.id === localPlayerId) ?? null
    const localPlayer = useMemo(() => {
        if (!localPlayerData) return null
        return { ...localPlayerData, hand: localPlayerData.hand ?? [] }
    }, [localPlayerData])
    const opponents = useMemo(() => players?.filter(p => p.id !== localPlayerId).map(p => {
        if (p.isConnected || !p.offlineSinceMs) return p
        const remaining = (gameState?.disconnectBudgetMs ?? 120000) - (p.offlineUsedMs ?? 0) - (serverNow - p.offlineSinceMs)
        return { ...p, countdown: duration(remaining) }
    }) ?? [], [players, serverNow, localPlayerId, gameState?.disconnectBudgetMs])
    const playerOrder = useMemo(() => players?.map((player) => player.id) ?? [], [players])
    useDocumentTitle(getGameTitle(gameState, localPlayerId))

    const phase = gameState?.phase
    const active = phase === 'playing' && !ended
    const navigation = useBlocker(({ historyAction }) => active && historyAction === 'POP')
    const leaving = active && (confirmingLeave || navigation.state === 'blocked')
    function stay() {
        if (navigation.state === 'blocked') navigation.reset()
        setConfirmingLeave(false)
    }
    useBeforeUnloadWarning(active)

    const canWarn = active && !connectionError && !gameState?.paused && turnDurationMs > 0
        && gameState?.turn.currentPlayerId === localPlayerId && gameState.turn.phase === 'arrange'
    const { table, stage, warning, cancelFlight } = useDiscardWarning(
        canWarn ? gameState.turn.drawnCard : null, timeRemainingMs, gameState?.discardPileTop?.id,
    )
    const discardManually = useCallback((cardId: string) => {
        cancelFlight()
        discard(cardId)
    }, [cancelFlight, discard])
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
                colors: confettiColors('win'),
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

    if (ended) {
        return (
            <PartyShell className="page-game page-game--error">
                <GameStateScreen title="Session ended" copy={ended} actionLabel="Go home" onAction={leaveGame} />
            </PartyShell>
        )
    }

    if (connectionError && !gameState) {
        return <PartyShell className="page-game page-game--loading">
            <RecoveryPanel lost missing={[]} retry={retry} />
        </PartyShell>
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
            <GameTopBar playing={active} onHome={handleHome} />

            {!gameState.paused && (rejectionFeedback || notice) && (
                <div className="page-game__rejection" role="alert">
                    {rejectionFeedback ?? notice}
                </div>
            )}

            <main ref={table} data-discard-stage={stage} className="wd-content-layer page-game__main" inert={connectionError || gameState.paused || leaving}>
                <LiveHudContext.Provider value={{
                    gameState,
                    localPlayerId,
                    timeRemainingMs,
                    turnDurationMs,
                    timerIsUrgent,
                    warningLetter: warning?.letter,
                }}>
                    <GameBoard
                        blocked={connectionError || gameState.paused || leaving}
                        fitWordBoardHeight
                        key={`${roomCode}:${localPlayerId}:${gameState.matchId ?? 0}`}
                        turnGuidance={turnGuidance}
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
                        willAutoDiscardCardId={warning?.id ?? null}
                        onDraw={draw}
                        onPlace={place}
                        onUnplace={unplace}
                        onClearWord={clearWord}
                        onClearBoard={clearBoard}
                        onDiscard={discardManually}
                    />
                </LiveHudContext.Provider>
            </main>

            {gameState.phase === 'finished' && winner && (
                <GameOverDialog
                    winner={winner}
                    forfeitWin={gameState.forfeitWin}
                    isHost={isHost}
                    restartPending={restartPending}
                    restartError={restartError}
                    onPlayAgain={restartLobby}
                    onHome={handleHome}
                />
            )}
            {(connectionError || gameState.paused) && !leaving && (
                <RecoveryPanel
                    lost={connectionError}
                    notice={notice}
                    estimate={estimate}
                    missing={opponents.filter(p => !p.isConnected && !p.isBot)}
                    retry={retry}
                    leave={handleHome}
                />
            )}
            {leaving && (
                <ForfeitDialog
                    seat={savedSession}
                    matchId={gameState.matchId ?? 0}
                    bot={gameState.mode === 'bot'}
                    onStay={stay}
                    onLeft={() => {
                        stay()
                        leaveGame()
                    }}
                />
            )}
        </PartyShell>
    )
}
