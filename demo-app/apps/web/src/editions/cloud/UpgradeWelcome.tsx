import type confetti from 'canvas-confetti'
import { Button, IconButton, PALETTE_MAP, cn, prefersReducedMotion } from '@memohai/ui'
import { X } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { canManageBotPermissions, canStartWebChat, hasBotPermission } from '@/data/bots/permissions'
import { useMessages, type Messages } from '@/infra/i18n'
import { AuthBots } from '@/pages/auth/AuthBots'
import { useTheme } from '@/shared/theme'
import type { UpgradeWelcomeProps } from '../types'
import './upgrade-welcome.css'

type TourStepId = 'main' | 'new' | 'workspace'
type ConceptFocus = 'main' | 'other'

interface ResolvedStep {
  readonly id: TourStepId
  readonly anchor: HTMLElement
  readonly title: string
  readonly body: string
}

interface CutoutBox {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
  readonly radius: number
}

interface CardPosition {
  readonly left: number
  readonly top: number
}

interface ConceptLinkGeometry {
  readonly mainBox: CutoutBox
  readonly otherBox: CutoutBox
  readonly cardLeft: number
  readonly mainItemY: number
  readonly otherItemY: number
  readonly hasWorkspace: boolean
}

const VIEWPORT_INSET = 12
const CARD_GAP = 12
const HINT_CARD_WIDTH = 308
const SETTLE_TIMEOUT_MS = 450
const CELEBRATION_MS = 2250
const CELEBRATION_REDUCED_MS = 1600
const CELEBRATION_PALETTES = ['amber', 'teal', 'purple', 'sky', 'coral'] as const

function formatResumeTitle(raw: string): string {
  const chars = Array.from(raw.trim())
  return chars.length > 24 ? `${chars.slice(0, 24).join('')}…` : raw.trim()
}

function getBrandColors(isDark: boolean): string[] {
  return CELEBRATION_PALETTES.map((key) => {
    const pal = PALETTE_MAP[key]
    return isDark ? pal.dark.main : pal.light.main
  })
}

function findVisibleTarget(selector: string, scrollIntoView = false): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(selector)
  for (const node of nodes) {
    if (node.closest('[inert]') || node.closest('[aria-hidden="true"]')) continue
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') continue
    if (scrollIntoView) {
      const initial = node.getBoundingClientRect()
      if (initial.width > 0 && initial.height > 0 && (initial.top < 0 || initial.bottom > window.innerHeight)) {
        node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      }
    }
    const rect = node.getBoundingClientRect()
    if (rect.width < 8 || rect.height < 8) continue
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    if (cx < 0 || cx > window.innerWidth || cy < 0 || cy > window.innerHeight) continue
    const hit = document.elementsFromPoint(cx, cy).find((el) => !el.closest('[data-upgrade-tour-layer]'))
    if (hit && (node.contains(hit) || hit.contains(node))) return node
  }
  return null
}

function measureCutout(anchor: HTMLElement): CutoutBox {
  const rect = anchor.getBoundingClientRect()
  const isCompactButton = rect.width <= 48 && rect.height <= 48
  const rawPad = isCompactButton && window.innerWidth < 768 ? 3 : 4
  const padX = Math.min(rawPad, Math.max(0, rect.left - 2), Math.max(0, window.innerWidth - rect.right - 2))
  const padY = Math.min(rawPad, Math.max(0, rect.top - 2), Math.max(0, window.innerHeight - rect.bottom - 2))
  const pad = Math.min(padX, padY)
  const computedRadius = Number.parseFloat(getComputedStyle(anchor).borderRadius) || 0
  const isCircular = isCompactButton && Math.abs(rect.width - rect.height) <= 4 && computedRadius >= Math.min(rect.width, rect.height) / 2 - 2
  const radius = isCircular ? 9999 : Math.min(Math.max(computedRadius + pad, 12), 18)
  return {
    left: rect.left - pad,
    top: rect.top - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
    radius,
  }
}

function measureSidebarRegion(selectors: readonly string[]): CutoutBox | null {
  const nodes = selectors
    .flatMap((selector) => Array.from(document.querySelectorAll<HTMLElement>(selector)))
    .filter((node) => {
      if (node.closest('[inert]') || node.closest('[aria-hidden="true"]')) return false
      const style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden') return false
      const rect = node.getBoundingClientRect()
      return rect.width >= 24 && rect.height >= 16
    })
  if (nodes.length === 0) return null

  const scrollViewport = nodes[0]!.closest<HTMLElement>('.sidebar-scroll')
  const clipRect = scrollViewport?.getBoundingClientRect()
  const minTop = clipRect ? clipRect.top + 4 : 8
  const maxBottom = clipRect ? clipRect.bottom - 6 : window.innerHeight - 8

  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const node of nodes) {
    const rect = node.getBoundingClientRect()
    left = Math.min(left, rect.left)
    top = Math.min(top, rect.top)
    right = Math.max(right, rect.right)
    bottom = Math.max(bottom, rect.bottom)
  }

  const padX = 4
  const padY = 4
  const clampedTop = Math.max(minTop, top - padY)
  const clampedBottom = Math.min(maxBottom, bottom + padY)
  if (clampedBottom - clampedTop < 28) return null

  const clampedLeft = Math.max(4, left - padX)
  const clampedRight = clipRect ? Math.min(clipRect.right - 2, right + padX) : right + padX
  if (clampedRight - clampedLeft < 40) return null

  return {
    left: clampedLeft,
    top: clampedTop,
    width: clampedRight - clampedLeft,
    height: clampedBottom - clampedTop,
    radius: 14,
  }
}

function buildConnectorPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(44, (x1 - x2) * 0.48)
  return `M ${x1} ${y1} C ${x1 - dx} ${y1}, ${x2 + dx} ${y2}, ${x2} ${y2}`
}

function conceptLayoutsEqual(a: ConceptLinkGeometry | null, b: ConceptLinkGeometry | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  const boxEq = (x: CutoutBox, y: CutoutBox) =>
    Math.abs(x.left - y.left) < 0.5
    && Math.abs(x.top - y.top) < 0.5
    && Math.abs(x.width - y.width) < 0.5
    && Math.abs(x.height - y.height) < 0.5
  return boxEq(a.mainBox, b.mainBox)
    && boxEq(a.otherBox, b.otherBox)
    && Math.abs(a.cardLeft - b.cardLeft) < 0.5
    && Math.abs(a.mainItemY - b.mainItemY) < 0.5
    && Math.abs(a.otherItemY - b.otherItemY) < 0.5
    && a.hasWorkspace === b.hasWorkspace
}

function placeCard(cutout: CutoutBox, cardWidth: number, cardHeight: number): CardPosition {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const right = cutout.left + cutout.width
  const bottom = cutout.top + cutout.height
  const clampX = (x: number) => Math.max(VIEWPORT_INSET, Math.min(x, vw - cardWidth - VIEWPORT_INSET))
  const clampY = (y: number) => Math.max(VIEWPORT_INSET, Math.min(y, vh - cardHeight - VIEWPORT_INSET))

  if (vw >= 768) {
    const isTopBarIcon = cutout.top < 84 && cutout.width <= 56 && cutout.height <= 56
    if (isTopBarIcon) {
      const x = cutout.left < vw / 2 ? cutout.left : right - cardWidth
      return { left: clampX(x), top: clampY(bottom + CARD_GAP) }
    }
    if (right < vw * 0.45 && right + CARD_GAP + cardWidth <= vw - VIEWPORT_INSET) {
      return { left: right + CARD_GAP, top: clampY(cutout.top) }
    }
    if (cutout.left - CARD_GAP - cardWidth >= VIEWPORT_INSET) {
      return { left: cutout.left - CARD_GAP - cardWidth, top: clampY(cutout.top) }
    }
  }

  const preferBelow = bottom + CARD_GAP + cardHeight <= vh - VIEWPORT_INSET || cutout.top < cardHeight + CARD_GAP + VIEWPORT_INSET
  const y = preferBelow ? bottom + CARD_GAP : cutout.top - CARD_GAP - cardHeight
  const x = cutout.left + cutout.width / 2 - cardWidth / 2
  return { left: clampX(x), top: clampY(y) }
}

function collectVisibleSteps(
  bot: UpgradeWelcomeProps['bot'],
  m: Messages,
  includeSidebar = true,
): ResolvedStep[] {
  const grants = bot.current_user_permissions
  const canChat = canStartWebChat(grants)
  const canManage = canManageBotPermissions(grants)
  const showTools = canManage || (hasBotPermission(grants, 'workspace_read') && hasBotPermission(grants, 'workspace_exec'))
  const steps: ResolvedStep[] = []

  if (includeSidebar && canChat) {
    const botRow = findVisibleTarget(`[data-bot-row="${CSS.escape(bot.id)}"]`, true)
    if (botRow) {
      steps.push({
        id: 'main',
        anchor: botRow,
        title: m.onboarding_upgrade_botsTitle(),
        body: m.onboarding_upgrade_main({ name: bot.name }),
      })
    } else {
      const sidebarToggle = findVisibleTarget('[data-upgrade-sidebar]')
      if (sidebarToggle) {
        steps.push({
          id: 'main',
          anchor: sidebarToggle,
          title: m.onboarding_upgrade_listTitle(),
          body: m.onboarding_upgrade_list({ name: bot.name }),
        })
      }
    }

    const newChat = findVisibleTarget('[data-ui-target="chat.sessions.new"]')
    if (newChat) {
      steps.push({
        id: 'new',
        anchor: newChat,
        title: m.onboarding_upgrade_newTitle(),
        body: m.onboarding_upgrade_new(),
      })
    }
  }

  const workspace = findVisibleTarget('[data-upgrade-workspace]')
  if (workspace) {
    steps.push({
      id: 'workspace',
      anchor: workspace,
      title: m.onboarding_upgrade_workspaceTitle(),
      body: canManage
        ? m.onboarding_upgrade_workspace()
        : showTools
          ? m.onboarding_upgrade_tools()
          : m.onboarding_upgrade_overview(),
    })
  }

  return steps
}

function SparkleCluster({ colors }: { readonly colors: readonly string[] }) {
  return (
    <div aria-hidden="true" className="upgrade-sparks pointer-events-none absolute inset-0">
      <span style={{ backgroundColor: colors[0] }} />
      <span style={{ backgroundColor: colors[1] }} />
      <span style={{ backgroundColor: colors[2] }} />
      <span style={{ backgroundColor: colors[3] }} />
    </div>
  )
}

export function UpgradeWelcome({ bot, resumeTitle, onEnter, onDismiss }: UpgradeWelcomeProps) {
  const m = useMessages()
  const { isDark } = useTheme()
  const titleId = useId()
  const descId = useId()
  const maskId = useId()
  const [phase, setPhase] = useState<'welcome' | 'concept' | 'tour' | 'celebrate'>('welcome')
  const [hoveredConcept, setHoveredConcept] = useState<ConceptFocus | null>(null)
  const [tourIncludeSidebar, setTourIncludeSidebar] = useState(true)
  const [conceptLayout, setConceptLayout] = useState<ConceptLinkGeometry | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const mainItemRef = useRef<HTMLDivElement>(null)
  const otherItemRef = useRef<HTMLDivElement>(null)
  const welcomeCanvasRef = useRef<HTMLCanvasElement>(null)
  const welcomeConfettiRef = useRef<confetti.CreateTypes | null>(null)
  const enteredRef = useRef(false)
  const dismiss = useEffectEvent(onDismiss)

  const canChat = canStartWebChat(bot.current_user_permissions)
  const brandColors = getBrandColors(isDark)
  const readBrandColors = useEffectEvent(() => brandColors)

  useLayoutEffect(() => {
    if (phase !== 'welcome' && phase !== 'concept') return
    cardRef.current?.focus({ preventScroll: true })
  }, [phase])

  useLayoutEffect(() => {
    if (phase !== 'concept') return

    let frame = 0
    function measure() {
      const cardEl = cardRef.current
      const mainItemEl = mainItemRef.current
      const otherItemEl = otherItemRef.current
      const mainBox = measureSidebarRegion(['[data-section="bots"]'])
      const otherBox = measureSidebarRegion(['[data-section="pinned"]', '[data-section="sessions"]'])
      if (!cardEl || !mainItemEl || !otherItemEl || !mainBox || !otherBox) {
        setConceptLayout((prev) => (prev === null ? prev : null))
        return
      }
      const cardRect = cardEl.getBoundingClientRect()
      const maxSidebarRight = Math.max(mainBox.left + mainBox.width, otherBox.left + otherBox.width)
      if (cardRect.left - maxSidebarRight < 44) {
        setConceptLayout((prev) => (prev === null ? prev : null))
        return
      }
      const mainItemRect = mainItemEl.getBoundingClientRect()
      const otherItemRect = otherItemEl.getBoundingClientRect()
      const next: ConceptLinkGeometry = {
        mainBox,
        otherBox,
        cardLeft: cardRect.left,
        mainItemY: mainItemRect.top + mainItemRect.height / 2,
        otherItemY: otherItemRect.top + otherItemRect.height / 2,
        hasWorkspace: Boolean(findVisibleTarget('[data-upgrade-workspace]')),
      }
      setConceptLayout((prev) => (conceptLayoutsEqual(prev, next) ? prev : next))
    }

    function scheduleMeasure() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }

    scheduleMeasure()
    // Re-measure after sidebar/route navigation settles.
    const settleTimer = window.setTimeout(scheduleMeasure, 120)
    const lateSettleTimer = window.setTimeout(scheduleMeasure, 340)
    const resizeObserver = new ResizeObserver(scheduleMeasure)
    if (cardRef.current) resizeObserver.observe(cardRef.current)
    const botsSection = document.querySelector<HTMLElement>('[data-section="bots"]')
    const sessionsSection = document.querySelector<HTMLElement>('[data-section="sessions"]')
    const sidebarScroll = botsSection?.closest<HTMLElement>('.sidebar-scroll')
    if (botsSection) resizeObserver.observe(botsSection)
    if (sessionsSection) resizeObserver.observe(sessionsSection)
    if (sidebarScroll) resizeObserver.observe(sidebarScroll)
    window.addEventListener('resize', scheduleMeasure)
    document.addEventListener('scroll', scheduleMeasure, true)

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(settleTimer)
      window.clearTimeout(lateSettleTimer)
      resizeObserver.disconnect()
      window.removeEventListener('resize', scheduleMeasure)
      document.removeEventListener('scroll', scheduleMeasure, true)
    }
  }, [phase])

  const effectiveConceptLayout = phase === 'concept' ? conceptLayout : null
  const hasConceptLinks = effectiveConceptLayout !== null

  useEffect(() => {
    if (phase !== 'welcome' || prefersReducedMotion()) return
    let cancelled = false
    let fireTimer = 0
    void (async () => {
      try {
        const { default: confettiLib } = await import('canvas-confetti')
        const canvas = welcomeCanvasRef.current
        if (cancelled || !canvas) return
        const fire = confettiLib.create(canvas, { resize: true, useWorker: false })
        const colors = readBrandColors()
        const wide = window.innerWidth >= 768
        welcomeConfettiRef.current = fire
        fireTimer = window.setTimeout(() => {
          if (cancelled || welcomeConfettiRef.current !== fire) return
          void fire({
            particleCount: 16,
            angle: 116,
            spread: 46,
            startVelocity: wide ? 36 : 30,
            scalar: wide ? 0.78 : 0.68,
            gravity: 1.05,
            decay: 0.91,
            ticks: 115,
            origin: { x: wide ? 0.47 : 0.43, y: 0.48 },
            colors,
          })
          void fire({
            particleCount: 16,
            angle: 64,
            spread: 46,
            startVelocity: wide ? 36 : 30,
            scalar: wide ? 0.78 : 0.68,
            gravity: 1.05,
            decay: 0.91,
            ticks: 115,
            origin: { x: wide ? 0.53 : 0.57, y: 0.48 },
            colors,
          })
        }, 70)
      } catch {
        // Confetti is purely decorative.
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(fireTimer)
      welcomeConfettiRef.current?.reset()
      welcomeConfettiRef.current = null
    }
  }, [phase])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      dismiss()
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [])

  function ensureEntered(mode: 'guide' | 'resume') {
    if (enteredRef.current) return
    enteredRef.current = true
    onEnter(mode)
  }

  function startGuide() {
    ensureEntered('guide')
    setHoveredConcept(null)
    if (canChat) {
      setPhase('concept')
      return
    }
    setTourIncludeSidebar(false)
    setPhase('tour')
  }

  function advanceFromConcept() {
    ensureEntered('guide')
    if (effectiveConceptLayout) {
      // Both sidebar regions were already shown live on the concept screen,
      // so skip redundant sidebar steps and go directly to Workspace (or celebrate if unavailable).
      if (effectiveConceptLayout.hasWorkspace) {
        setTourIncludeSidebar(false)
        setPhase('tour')
      } else {
        setPhase('celebrate')
      }
      return
    }
    setTourIncludeSidebar(true)
    setPhase('tour')
  }

  function enterDirectly() {
    if (resumeTitle) ensureEntered('resume')
    onDismiss()
  }

  if (phase === 'celebrate') {
    return <UpgradeCelebration onDismiss={onDismiss} />
  }

  if (phase === 'tour') {
    return (
      <WorkspaceSpotlightTour
        bot={bot}
        includeSidebar={tourIncludeSidebar}
        onBackToConcept={canChat ? () => {
          setHoveredConcept(null)
          setPhase('concept')
        } : undefined}
        onComplete={() => setPhase('celebrate')}
        onDismiss={onDismiss}
      />
    )
  }

  const description = resumeTitle
    ? m.onboarding_upgrade_resumeIntro({ title: formatResumeTitle(resumeTitle) })
    : m.onboarding_upgrade_intro()

  const mainTargetX = effectiveConceptLayout ? effectiveConceptLayout.mainBox.left + effectiveConceptLayout.mainBox.width + 6 : 0
  const mainTargetY = effectiveConceptLayout ? effectiveConceptLayout.mainBox.top + effectiveConceptLayout.mainBox.height * 0.5 : 0
  const otherTargetX = effectiveConceptLayout ? effectiveConceptLayout.otherBox.left + effectiveConceptLayout.otherBox.width + 6 : 0
  const otherTargetY = effectiveConceptLayout
    ? effectiveConceptLayout.otherBox.top + Math.min(effectiveConceptLayout.otherBox.height * 0.42, 96)
    : 0

  const conceptPrimaryLabel = effectiveConceptLayout
    ? (effectiveConceptLayout.hasWorkspace ? m.onboarding_next() : m.onboarding_upgrade_done())
    : m.onboarding_upgrade_conceptNext()

  return createPortal(
    <div
      data-upgrade-tour-layer=""
      data-upgrade-step={phase}
      className={cn(
        'upgrade-tour-backdrop fixed inset-0 z-50 flex items-center justify-center p-4',
        phase === 'concept' && effectiveConceptLayout ? 'bg-transparent' : 'bg-scrim',
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss()
      }}
    >
      {phase === 'welcome' && (
        <canvas
          ref={welcomeCanvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[51] size-full"
        />
      )}
      {phase === 'concept' && effectiveConceptLayout && (
        <svg
          aria-hidden="true"
          data-upgrade-concept-overlay=""
          className="upgrade-concept-overlay pointer-events-none fixed inset-0 z-[51] size-full overflow-visible"
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              <rect
                x={effectiveConceptLayout.mainBox.left}
                y={effectiveConceptLayout.mainBox.top}
                width={effectiveConceptLayout.mainBox.width}
                height={effectiveConceptLayout.mainBox.height}
                rx={effectiveConceptLayout.mainBox.radius}
                ry={effectiveConceptLayout.mainBox.radius}
                fill="black"
              />
              <rect
                x={effectiveConceptLayout.otherBox.left}
                y={effectiveConceptLayout.otherBox.top}
                width={effectiveConceptLayout.otherBox.width}
                height={effectiveConceptLayout.otherBox.height}
                rx={effectiveConceptLayout.otherBox.radius}
                ry={effectiveConceptLayout.otherBox.radius}
                fill="black"
              />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="var(--scrim)"
            mask={`url(#${maskId})`}
          />
          {(['main', 'other'] as const).map((kind) => {
            const box = kind === 'main' ? effectiveConceptLayout.mainBox : effectiveConceptLayout.otherBox
            const emphasized = hoveredConcept === kind
            const x1 = effectiveConceptLayout.cardLeft - 1
            const y1 = kind === 'main' ? effectiveConceptLayout.mainItemY : effectiveConceptLayout.otherItemY
            const x2 = kind === 'main' ? mainTargetX : otherTargetX
            const y2 = kind === 'main' ? mainTargetY : otherTargetY
            const d = buildConnectorPath(x1, y1, x2, y2)
            return (
              <g
                key={kind}
                data-concept-region={kind}
                data-emphasized={emphasized ? 'true' : undefined}
                className={cn(
                  'upgrade-dual-group',
                  kind === 'other' && 'upgrade-dual-group-second',
                )}
              >
                <rect
                  x={box.left}
                  y={box.top}
                  width={box.width}
                  height={box.height}
                  rx={box.radius}
                  ry={box.radius}
                  fill="none"
                  className="upgrade-dual-frame"
                />
                <path
                  d={d}
                  pathLength={1}
                  fill="none"
                  className="upgrade-dual-path"
                />
                <circle cx={x1} cy={y1} r={3} className="upgrade-dual-dot" />
                <path
                  d={`M ${x2 + 5} ${y2 - 4} L ${x2} ${y2} L ${x2 + 5} ${y2 + 4}`}
                  fill="none"
                  className="upgrade-dual-arrow"
                />
              </g>
            )
          })}
        </svg>
      )}
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={phase === 'welcome' ? descId : undefined}
        onKeyDown={(event) => {
          if (event.target === event.currentTarget && event.key === 'Enter' && !event.repeat && !event.nativeEvent.isComposing) {
            event.preventDefault()
            if (phase === 'welcome') startGuide()
            else advanceFromConcept()
          }
        }}
        className="surface-neutral-scope upgrade-welcome-card relative z-[53] w-[388px] max-w-full rounded-dialog border border-menu-border bg-dialog p-5 text-ink shadow-[var(--dialog-shadow)] outline-none"
      >
        {phase === 'welcome' ? (
          <div key="welcome">
            <div className="flex flex-col items-center px-1 pt-1 text-center">
              <div className="upgrade-bots-stage relative flex items-center justify-center px-5 py-1">
                <SparkleCluster colors={brandColors} />
                <div className="relative">
                  <AuthBots />
                </div>
              </div>
              <h2 id={titleId} className="mt-3.5 text-[21px] leading-snug font-semibold tracking-[-0.02em] text-ink">
                {m.onboarding_upgrade_title()}
              </h2>
              <p id={descId} className="mt-2 text-[14px] leading-relaxed text-balance text-ink-2">
                {description}
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <Button variant="secondary" size="md" onClick={enterDirectly}>
                {resumeTitle ? m.onboarding_upgrade_continue() : m.onboarding_upgrade_enterNow()}
              </Button>
              <Button variant="primary" size="md" onClick={startGuide}>
                {m.onboarding_upgrade_start()}
              </Button>
            </div>
          </div>
        ) : (
          <div key="concept" className="upgrade-hint-body">
            <h2 id={titleId} className="px-0.5 text-[18px] leading-snug font-semibold tracking-[-0.02em] text-ink">
              {m.onboarding_upgrade_conceptTitle()}
            </h2>
            <div
              className="mt-3.5 space-y-2.5"
              onMouseLeave={() => setHoveredConcept(null)}
            >
              <div
                ref={mainItemRef}
                data-concept-item="main"
                onMouseEnter={() => {
                  if (hasConceptLinks) setHoveredConcept('main')
                }}
                className={cn(
                  'rounded-inset border px-4 py-3.5 text-left',
                  hoveredConcept === 'main'
                    ? 'border-line-strong bg-surface dark:bg-raised'
                    : 'border-inset-border bg-inset',
                )}
              >
                <div className="text-[14px] leading-snug font-semibold text-ink">
                  {m.onboarding_upgrade_conceptMainTitle()}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-pretty text-ink-2">
                  {m.onboarding_upgrade_conceptMainBody()}
                </p>
              </div>
              <div
                ref={otherItemRef}
                data-concept-item="other"
                onMouseEnter={() => {
                  if (hasConceptLinks) setHoveredConcept('other')
                }}
                className={cn(
                  'rounded-inset border px-4 py-3.5 text-left',
                  hoveredConcept === 'other'
                    ? 'border-line-strong bg-surface dark:bg-raised'
                    : 'border-inset-border bg-inset',
                )}
              >
                <div className="text-[14px] leading-snug font-semibold text-ink">
                  {m.onboarding_upgrade_conceptOtherTitle()}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-pretty text-ink-2">
                  {m.onboarding_upgrade_conceptOtherBody()}
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <Button variant="secondary" size="md" onClick={onDismiss}>
                {m.onboarding_upgrade_skip()}
              </Button>
              <Button variant="primary" size="md" onClick={advanceFromConcept}>
                {conceptPrimaryLabel}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

function WorkspaceSpotlightTour({
  bot,
  includeSidebar,
  onBackToConcept,
  onComplete,
  onDismiss,
}: Pick<UpgradeWelcomeProps, 'bot' | 'onDismiss'> & {
  readonly includeSidebar: boolean
  readonly onBackToConcept?: () => void
  readonly onComplete: () => void
}) {
  const m = useMessages()
  const [steps, setSteps] = useState<readonly ResolvedStep[] | null>(null)
  const [stepId, setStepId] = useState<TourStepId>('main')
  const [geometry, setGeometry] = useState<{
    readonly cutout: CutoutBox
    readonly card: CardPosition
    readonly animate: boolean
  } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const lastGeometryRef = useRef<{ readonly cutout: CutoutBox; readonly card: CardPosition } | null>(null)
  const hasMeasuredOnce = useRef(false)
  const shouldAnimateNext = useRef(false)
  const dismiss = useEffectEvent(onDismiss)
  const hasSteps = steps !== null

  // Warm up canvas-confetti while the user reads the tour so the finale fires on frame 1.
  useEffect(() => {
    if (!prefersReducedMotion()) void import('canvas-confetti')
  }, [])

  // Wait briefly for router navigation from `/` -> `/@bot` to mount workspace controls
  // before snapshotting visible steps, so the step counter stays stable and accurate.
  useEffect(() => {
    let frame = 0
    const start = performance.now()
    let stableFrames = 0
    let lastSignature = ''

    function resolve() {
      const found = collectVisibleSteps(bot, m, includeSidebar)
      const hasWorkspace = found.some((item) => item.id === 'workspace')
      const sig = found.map((item) => {
        const r = item.anchor.getBoundingClientRect()
        return `${item.id}:${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`
      }).join('|')

      if (sig && sig === lastSignature) stableFrames += 1
      else {
        lastSignature = sig
        stableFrames = 0
      }

      const elapsed = performance.now() - start
      if ((hasWorkspace && stableFrames >= 1) || elapsed >= SETTLE_TIMEOUT_MS) {
        if (found.length === 0) {
          dismiss()
          return
        }
        setSteps(found)
        setStepId((prev) => found.some((item) => item.id === prev) ? prev : found[0]!.id)
        return
      }
      frame = requestAnimationFrame(resolve)
    }

    frame = requestAnimationFrame(resolve)
    return () => cancelAnimationFrame(frame)
  }, [bot, m, includeSidebar])

  const foundIndex = steps ? steps.findIndex((item) => item.id === stepId) : -1
  const safeIndex = foundIndex >= 0 ? foundIndex : 0
  const activeStep = steps ? steps[safeIndex] : undefined
  const activeAnchor = activeStep?.anchor ?? null

  useLayoutEffect(() => {
    if (!activeAnchor) return
    const animateStep = hasMeasuredOnce.current && shouldAnimateNext.current
    shouldAnimateNext.current = false

    function sync(animate: boolean, force = false) {
      if (!activeAnchor || !activeAnchor.isConnected) return
      const cutout = measureCutout(activeAnchor)
      const cardEl = cardRef.current
      const cardWidth = cardEl?.offsetWidth || Math.min(HINT_CARD_WIDTH, window.innerWidth - VIEWPORT_INSET * 2)
      const cardHeight = cardEl?.offsetHeight || 148
      const card = placeCard(cutout, cardWidth, cardHeight)
      const prev = lastGeometryRef.current
      const unchanged = prev !== null
        && Math.abs(prev.cutout.left - cutout.left) < 0.5
        && Math.abs(prev.cutout.top - cutout.top) < 0.5
        && Math.abs(prev.cutout.width - cutout.width) < 0.5
        && Math.abs(prev.cutout.height - cutout.height) < 0.5
        && Math.abs(prev.cutout.radius - cutout.radius) < 0.5
        && Math.abs(prev.card.left - card.left) < 0.5
        && Math.abs(prev.card.top - card.top) < 0.5
      if (!force && unchanged) return
      lastGeometryRef.current = { cutout, card }
      setGeometry({ cutout, card, animate })
      hasMeasuredOnce.current = true
    }

    sync(animateStep, true)
    const handleLiveMove = () => sync(false)
    const resizeObserver = new ResizeObserver(handleLiveMove)
    resizeObserver.observe(activeAnchor)
    if (cardRef.current) resizeObserver.observe(cardRef.current)
    window.addEventListener('resize', handleLiveMove)
    document.addEventListener('scroll', handleLiveMove, true)

    return () => {
      resizeObserver.disconnect()
      window.removeEventListener('resize', handleLiveMove)
      document.removeEventListener('scroll', handleLiveMove, true)
    }
  }, [activeAnchor, stepId])

  useLayoutEffect(() => {
    if (!hasSteps || !cardRef.current) return
    const active = document.activeElement
    if (!active || !cardRef.current.contains(active)) {
      cardRef.current.focus({ preventScroll: true })
    }
  }, [hasSteps])

  // If the user clicks directly on the highlighted real control, let the click run and step out of the way.
  useEffect(() => {
    if (!activeAnchor) return
    function handleAnchorClick(event: MouseEvent) {
      const target = event.target
      if (target instanceof Node && activeAnchor?.contains(target)) {
        queueMicrotask(() => dismiss())
      }
    }
    document.addEventListener('click', handleAnchorClick, true)
    return () => document.removeEventListener('click', handleAnchorClick, true)
  }, [activeAnchor])

  // Re-collect targets if the viewport crosses a breakpoint while the tour is open.
  useEffect(() => {
    if (!hasSteps) return
    function handleResize() {
      const refreshed = collectVisibleSteps(bot, m, includeSidebar)
      if (refreshed.length === 0) {
        dismiss()
        return
      }
      setSteps(refreshed)
      setStepId((prev) => refreshed.some((item) => item.id === prev) ? prev : refreshed[0]!.id)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [bot, m, hasSteps, includeSidebar])

  // Hold the same scrim continuously while waiting 1-2 frames for the first anchor.
  if (!steps || !activeStep) {
    return createPortal(
      <div data-upgrade-tour-layer="" aria-hidden="true" className="fixed inset-0 z-50 bg-scrim" />,
      document.body,
    )
  }

  const total = steps.length
  const isFirst = safeIndex === 0
  const isLast = safeIndex === total - 1

  function goBack() {
    if (isFirst) {
      onBackToConcept?.()
      return
    }
    if (!steps) return
    shouldAnimateNext.current = true
    setStepId(steps[safeIndex - 1]!.id)
  }

  function goNext() {
    if (isLast || !steps) {
      onComplete()
      return
    }
    shouldAnimateNext.current = true
    setStepId(steps[safeIndex + 1]!.id)
  }

  const cutout = geometry?.cutout ?? measureCutout(activeStep.anchor)
  const cardPos = geometry?.card ?? placeCard(cutout, Math.min(HINT_CARD_WIDTH, window.innerWidth - VIEWPORT_INSET * 2), 148)
  const animate = geometry?.animate ?? false
  const cutRight = cutout.left + cutout.width
  const cutBottom = cutout.top + cutout.height

  const blockerStyle: CSSProperties = {
    clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${cutout.left}px ${cutout.top}px, ${cutRight}px ${cutout.top}px, ${cutRight}px ${cutBottom}px, ${cutout.left}px ${cutBottom}px, ${cutout.left}px ${cutout.top}px)`,
  }

  return createPortal(
    <div data-upgrade-tour-layer="" data-upgrade-step={activeStep.id}>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-[54]"
        style={blockerStyle}
        onClick={onDismiss}
      />
      <div
        aria-hidden="true"
        data-animate={animate ? 'true' : undefined}
        className="upgrade-spotlight pointer-events-none fixed z-[55]"
        style={{
          left: `${cutout.left}px`,
          top: `${cutout.top}px`,
          width: `${cutout.width}px`,
          height: `${cutout.height}px`,
          borderRadius: `${cutout.radius}px`,
        }}
      />
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-label={activeStep.title}
        aria-live="polite"
        data-animate={animate ? 'true' : undefined}
        onKeyDown={(event) => {
          if (event.target === event.currentTarget && event.key === 'Enter' && !event.repeat && !event.nativeEvent.isComposing) {
            event.preventDefault()
            goNext()
          }
        }}
        className="surface-neutral-scope upgrade-hint-card fixed z-[56] w-[308px] max-w-[calc(100vw-24px)] rounded-[18px] border border-menu-border bg-dialog p-4 text-ink shadow-[var(--dialog-shadow)] outline-none"
        style={{
          left: `${cardPos.left}px`,
          top: `${cardPos.top}px`,
        }}
      >
        <div key={activeStep.id} className="upgrade-hint-body">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 text-[15px] leading-snug font-semibold text-ink">{activeStep.title}</h2>
            <div className="flex shrink-0 items-center gap-1.5">
              {total > 1 && (
                <span className="text-[12px] leading-none text-ink-3 tabular-nums">
                  {safeIndex + 1} / {total}
                </span>
              )}
              <IconButton
                label={m.common_close()}
                size="xs"
                quiet
                tip={false}
                className="-mr-1"
                onClick={onDismiss}
              >
                <X size={14} strokeWidth={1.8} aria-hidden="true" />
              </IconButton>
            </div>
          </div>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-pretty text-ink-2">
            {activeStep.body}
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={isFirst && !onBackToConcept ? onDismiss : goBack}>
            {isFirst && !onBackToConcept ? m.onboarding_upgrade_skip() : m.onboarding_prev()}
          </Button>
          <Button variant="primary" size="sm" onClick={goNext}>
            {isLast ? m.onboarding_upgrade_done() : m.onboarding_next()}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function UpgradeCelebration({ onDismiss }: { readonly onDismiss: () => void }) {
  const m = useMessages()
  const { isDark } = useTheme()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const confettiRef = useRef<confetti.CreateTypes | null>(null)
  const dismiss = useEffectEvent(onDismiss)

  const paletteColors = getBrandColors(isDark)
  const readConfettiColors = useEffectEvent(() => paletteColors)

  useEffect(() => {
    const reduced = prefersReducedMotion()
    const timer = window.setTimeout(() => dismiss(), reduced ? CELEBRATION_REDUCED_MS : CELEBRATION_MS)
    if (reduced) return () => window.clearTimeout(timer)

    let cancelled = false
    let secondBurstTimer = 0
    void (async () => {
      try {
        const { default: confettiLib } = await import('canvas-confetti')
        const canvas = canvasRef.current
        if (cancelled || !canvas) return
        const fire = confettiLib.create(canvas, { resize: true, useWorker: false })
        const colors = readConfettiColors()
        const wide = window.innerWidth >= 768
        const baseScalar = wide ? 0.92 : 0.78
        confettiRef.current = fire
        void fire({
          particleCount: 28,
          angle: 118,
          spread: 58,
          startVelocity: wide ? 46 : 38,
          scalar: baseScalar,
          gravity: 1.05,
          decay: 0.9,
          ticks: 145,
          origin: { x: wide ? 0.48 : 0.44, y: 0.49 },
          colors,
        })
        void fire({
          particleCount: 28,
          angle: 62,
          spread: 58,
          startVelocity: wide ? 46 : 38,
          scalar: baseScalar,
          gravity: 1.05,
          decay: 0.9,
          ticks: 145,
          origin: { x: wide ? 0.52 : 0.56, y: 0.49 },
          colors,
        })
        secondBurstTimer = window.setTimeout(() => {
          if (cancelled || confettiRef.current !== fire) return
          void fire({
            particleCount: 26,
            angle: 90,
            spread: 110,
            startVelocity: wide ? 50 : 42,
            scalar: baseScalar * 0.85,
            gravity: 1.12,
            decay: 0.9,
            ticks: 150,
            origin: { x: 0.5, y: 0.47 },
            colors,
          })
        }, 110)
      } catch {
        // Confetti is purely decorative; the card animation still completes on schedule.
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.clearTimeout(secondBurstTimer)
      confettiRef.current?.reset()
      confettiRef.current = null
    }
  }, [])

  return createPortal(
    <div
      data-upgrade-tour-layer=""
      data-upgrade-step="celebrate"
      className="pointer-events-none fixed inset-0 z-[55] flex items-center justify-center p-4"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[55] size-full"
      />
      <div
        role="status"
        aria-live="polite"
        className="surface-neutral-scope upgrade-celebration-card relative z-[56] flex flex-col items-center rounded-[24px] border border-line-strong bg-dialog px-8 pt-6 pb-5 text-center text-ink select-none"
      >
        <div className="upgrade-bots-stage relative flex items-center justify-center px-4 py-1">
          <SparkleCluster colors={paletteColors} />
          <div className="relative">
            <AuthBots complete />
          </div>
        </div>
        <p className="mt-3 text-[17px] leading-snug font-semibold tracking-[-0.015em] text-ink">
          {m.onboarding_upgrade_welcome()}
        </p>
      </div>
    </div>,
    document.body,
  )
}
