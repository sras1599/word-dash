import type { Meta, StoryObj } from '@storybook/react-vite'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, waitFor, within } from 'storybook/test'
import { Home } from './Home'

const meta = {
    title: 'WordDash/Pages/Home',
    component: Home,
    parameters: {
        layout: 'fullscreen',
    },
    decorators: [
        (Story) => (
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route path="/" element={<Story />} />
                    {/* Catch navigations that Home triggers so stories don't crash */}
                    <Route path="/lobby/:roomCode" element={<div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>→ Lobby</div>} />
                </Routes>
            </MemoryRouter>
        ),
    ],
} satisfies Meta<typeof Home>

export default meta
type Story = StoryObj<typeof meta>

/** Default landing state — no panel open. */
export const Default: Story = {
    play: async ({ canvas }) => {
        await expect(canvas.getByText(
            'Test your speed and vocabulary at the same time by building words as quickly as possible!',
        )).toBeInTheDocument()
    },
}

const playTutorial: NonNullable<Story['play']> = async ({ canvas, userEvent }) => {
    await document.fonts.ready
    const guide = within(canvas.getByRole('region', { name: 'How to play' }))
    const progress = guide.getByRole('group', { name: 'Tutorial steps' })
    const dots = within(progress).getAllByRole('button')
    const previous = guide.getByRole('button', { name: 'Previous step' })
    const next = guide.getByRole('button', { name: 'Next step' })
    const panel = guide.getByRole('article').parentElement!
    const panelRect = panel.getBoundingClientRect()
    const progressRect = progress.getBoundingClientRect()

    await expect(dots).toHaveLength(5)
    await expect(previous).toBeDisabled()
    expect(progressRect.left - previous.getBoundingClientRect().right).toBeGreaterThanOrEqual(8)
    expect(next.getBoundingClientRect().left - progressRect.right).toBeGreaterThanOrEqual(8)
    expect(progressRect.left + progressRect.width / 2).toBeCloseTo(panelRect.left + panelRect.width / 2, 0)
    expect(previous.getBoundingClientRect().left).toBeGreaterThan(panelRect.left)
    expect(next.getBoundingClientRect().right).toBeLessThan(panelRect.right)

    const slides = [
        ['YOUR HAND & BOARD', 'Everyone starts with dealt letter tiles and the same target word lengths.', 'START'],
        ['DRAW A CARD', 'On your turn, take a card from the draw pile or the discard pile.'],
        ['ARRANGE ANYTIME', "Move tiles to build words during any player's turn—not just your own."],
        ['DISCARD A CARD', 'Discard one card from your hand or board to end your turn.'],
        ['COMPLETE TO WIN', 'First player to fill every row with valid words wins immediately—even out of turn.', 'WIN'],
    ]
    const fills: string[] = []
    for (const [index, [title, description, badge]] of slides.entries()) {
        if (index > 0) await userEvent.click(next)
        await waitFor(() => {
            const slide = guide.getByRole('article')
            const article = within(slide)
            const heading = article.getByRole('heading', { name: title })
            const copy = article.getByText(description)
            expect(heading).toBeVisible()
            expect(copy).toBeVisible()
            expect(copy.getBoundingClientRect().bottom).toBeLessThan(panel.getBoundingClientRect().bottom)
            if (badge) {
                const pill = article.getByText(badge)
                expect(pill).toBeVisible()
                expect(pill.getBoundingClientRect().bottom).toBeLessThan(heading.getBoundingClientRect().top)
            }
            expect(dots[index]).toHaveAttribute('aria-current', 'step')
            expect(panel.getBoundingClientRect().height).toBe(panelRect.height)
            expect(progress.getBoundingClientRect().top - panel.getBoundingClientRect().top)
                .toBe(progressRect.top - panelRect.top)
        })
        fills.push(getComputedStyle(panel).backgroundImage)
    }
    expect(fills[1]).toBe(fills[2])
    expect(fills[1]).toBe(fills[3])
    expect(new Set([fills[0], fills[1], fills[4]]).size).toBe(3)

    await userEvent.click(previous)
    await expect(dots[3]).toHaveAttribute('aria-current', 'step')
    dots[4].focus()
    await userEvent.keyboard('{Enter}')
    await expect(dots[4]).toHaveAttribute('aria-current', 'step')
    await userEvent.click(guide.getByRole('button', { name: 'Start tutorial over' }))
    await expect(dots[0]).toHaveAttribute('aria-current', 'step')
    await expect(previous).toBeDisabled()
}

export const Tutorial: Story = {
    play: playTutorial,
}

export const TutorialMobile: Story = {
    globals: { viewport: { value: 'tutorialPortrait', isRotated: false } },
    parameters: {
        viewport: {
            options: {
                tutorialPortrait: { name: '390px portrait', styles: { width: '390px', height: '844px' } },
            },
        },
    },
    play: async (context) => {
        expect(window.innerWidth).toBe(390)
        await playTutorial(context)
    },
}

export const Mobile: Story = {
    parameters: {
        viewport: { defaultViewport: 'mobile1' },
    },
    play: async ({ canvas, userEvent }) => {
        expect(window.innerWidth).toBeLessThanOrEqual(640)
        const createButton = canvas.getByRole('button', { name: /create game/i })
        const joinButton = canvas.getByRole('button', { name: /join game/i })
        const expectLevel = async (button: HTMLElement) => {
            await waitFor(() => {
                const matrix = new DOMMatrixReadOnly(getComputedStyle(button).transform)
                expect(matrix.b).toBeCloseTo(0, 5)
                expect(matrix.c).toBeCloseTo(0, 5)
            })
        }

        for (const button of [createButton, joinButton]) {
            await expectLevel(button)
            await userEvent.hover(button)
            await expectLevel(button)
            await userEvent.pointer({ target: button, keys: '[MouseLeft>]' })
            await expectLevel(button)
            await userEvent.pointer({ target: button, keys: '[/MouseLeft]' })
            await userEvent.unhover(button)
        }

        const createRect = createButton.getBoundingClientRect()
        const joinRect = joinButton.getBoundingClientRect()
        expect(joinRect.top - createRect.bottom).toBeGreaterThanOrEqual(15)
        expect(createRect.left).toBeCloseTo(joinRect.left, 0)
        expect(createRect.width).toBeCloseTo(joinRect.width, 0)
    },
}

/** "Create Game" panel expanded. */
export const CreatePanelOpen: Story = {
    play: async ({ canvas, userEvent }) => {
        const btn = canvas.getByRole('button', { name: /create game/i })
        await userEvent.click(btn)
    },
}

/** "Join Game" panel expanded. */
export const JoinPanelOpen: Story = {
    play: async ({ canvas, userEvent }) => {
        const btn = canvas.getByRole('button', { name: /join game/i })
        await userEvent.click(btn)
    },
}

/** Create panel — validation fires when submitting with an empty name. */
export const CreateValidationError: Story = {
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole('button', { name: /create game/i }))
        await userEvent.click(canvas.getByRole('button', { name: /create →/i }))
    },
}

/** Join panel — validation fires when both fields are empty. */
export const JoinValidationError: Story = {
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(canvas.getByRole('button', { name: /join game/i }))
        await userEvent.click(canvas.getByRole('button', { name: /join →/i }))
    },
}
