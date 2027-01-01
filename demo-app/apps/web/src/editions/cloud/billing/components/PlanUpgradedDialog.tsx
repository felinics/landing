import type confetti from 'canvas-confetti'
import {
  Button,
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  cn,
  prefersReducedMotion,
} from '@memohai/ui'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ComputerAmounts } from '@/data'
import { useMessages, type Messages } from '@/infra/i18n'
import { formatMetricBytes } from '@/shared/format'
import { NativePanel, settings, useNativePanel } from '@/shared/settings/native-panel'

export interface PlanUpgradedDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly planName: string
  /** Limits before the change, when the caller saw them. Without them the meters show the new limits alone. */
  readonly before?: ComputerAmounts | null
  readonly after: ComputerAmounts | null
  readonly onViewBots?: () => void
}

const WELCOME_MS = 1600
const HEADLINE_MS = 1000
const EXTEND_DELAY_MS = 450

// Semantic theme tokens converted at runtime via a 1×1 canvas so canvas-confetti follows light/dark mode.
const CONFETTI_TOKENS = ['--chart-2', '--chart-1', '--chart-3', '--status-warning']

const PIECES: confetti.Options = {
  scalar: 0.7,
  ticks: 150,
  gravity: 1.3,
  decay: 0.91,
}

const BURSTS: confetti.Options[] = [
  { particleCount: 60, angle: 60, spread: 55, startVelocity: 60, origin: { x: 0, y: 0.8 } },
  { particleCount: 60, angle: 120, spread: 55, startVelocity: 60, origin: { x: 1, y: 0.8 } },
  ...[0.1, 0.35, 0.65, 0.9].map((x) => ({
    particleCount: 20,
    angle: 270,
    spread: 90,
    startVelocity: 15,
    origin: { x, y: -0.05 },
  })),
]

function resolveTokenColors(tokens: readonly string[]): string[] | undefined {
  if (typeof document === 'undefined') return undefined
  const style = getComputedStyle(document.documentElement)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return undefined
  const resolved: string[] = []
  for (const token of tokens) {
    const raw = style.getPropertyValue(token).trim()
    if (!raw) continue
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = raw
    context.fillRect(0, 0, 1, 1)
    const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data
    resolved.push(
      `#${[red, green, blue].map((ch) => ch.toString(16).padStart(2, '0')).join('')}`,
    )
  }
  return resolved.length > 0 ? resolved : undefined
}

interface MeterSpec {
  key: string
  label: string
  after: number
  before?: number
  format: (value: number) => string
  formatGain: (gain: number) => string
}

function bytesGain(total: number): (gain: number) => string {
  return (gain: number) => {
    const [amount = '', unit = ''] = formatMetricBytes(gain).split(' ')
    const trimmed = amount.replace(/\.0$/, '')
    return formatMetricBytes(total).endsWith(` ${unit}`) ? trimmed : `${trimmed} ${unit}`
  }
}

function formatCpuCores(millicores: number, m: Messages): string {
  return m.bots_overview_runtimeCpuCores({ count: Math.round(millicores / 1000) })
}

export function PlanUpgradedDialog(props: PlanUpgradedDialogProps) {
  const [run, setRun] = useState(0)
  const [prevOpen, setPrevOpen] = useState(props.open)

  if (prevOpen !== props.open) {
    setPrevOpen(props.open)
    if (props.open) {
      setRun((n) => n + 1)
    }
  }

  if (!props.open) {
    return null
  }

  return <PlanUpgradedDialogInner key={run} {...props} />
}

function PlanUpgradedDialogInner({
  open,
  onOpenChange,
  planName,
  before,
  after,
  onViewBots,
}: PlanUpgradedDialogProps) {
  const m = useMessages()
  const native = useNativePanel()
  const [page, setPage] = useState<'welcome' | 'computers'>('welcome')
  const [expanded, setExpanded] = useState(false)
  const [grown, setGrown] = useState(false)
  const [confettiOn, setConfettiOn] = useState(() => !native && !prefersReducedMotion())

  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const confettiFireRef = useRef<confetti.CreateTypes | null>(null)

  useEffect(() => {
    if (native) return
    const still = prefersReducedMotion()
    const timers: ReturnType<typeof setTimeout>[] = []

    timers.push(
      setTimeout(() => {
        setPage('computers')
      }, WELCOME_MS),
    )

    timers.push(
      setTimeout(() => {
        setExpanded(true)
        if (still) {
          setGrown(true)
        }
      }, WELCOME_MS + HEADLINE_MS),
    )

    if (!still) {
      timers.push(
        setTimeout(() => {
          setGrown(true)
        }, WELCOME_MS + HEADLINE_MS + EXTEND_DELAY_MS),
      )
    }

    return () => {
      for (const timer of timers) clearTimeout(timer)
    }
  }, [native])

  useEffect(() => {
    if (!confettiOn) return
    let cancelled = false

    void (async () => {
      try {
        const { default: confettiLib } = await import('canvas-confetti')
        const canvas = confettiCanvasRef.current
        if (cancelled || !canvas) return
        const fire = confettiLib.create(canvas, { resize: true, useWorker: false })
        confettiFireRef.current = fire
        const colors = resolveTokenColors(CONFETTI_TOKENS)
        await Promise.all(BURSTS.map((burst) => fire({ ...PIECES, ...burst, colors })))
        if (cancelled || confettiFireRef.current !== fire) return
        confettiFireRef.current = null
        setConfettiOn(false)
      } catch {
        if (!cancelled) setConfettiOn(false)
      }
    })()

    return () => {
      cancelled = true
      confettiFireRef.current?.reset()
      confettiFireRef.current = null
    }
  }, [confettiOn])

  const specs: MeterSpec[] = []
  if (after) {
    if (after.cpuMillicores) {
      specs.push({
        key: 'cpu',
        label: m.billing_planUpgraded_cpu(),
        after: after.cpuMillicores,
        before: before?.cpuMillicores,
        format: (value) => formatCpuCores(value, m),
        formatGain: (gain) => String(Math.round(gain / 1000)),
      })
    }
    if (after.memoryBytes) {
      specs.push({
        key: 'memory',
        label: m.billing_planUpgraded_memory(),
        after: after.memoryBytes,
        before: before?.memoryBytes,
        format: formatMetricBytes,
        formatGain: bytesGain(after.memoryBytes),
      })
    }
    if (after.storageBytes) {
      specs.push({
        key: 'storage',
        label: m.billing_planUpgraded_disk(),
        after: after.storageBytes,
        before: before?.storageBytes,
        format: formatMetricBytes,
        formatGain: bytesGain(after.storageBytes),
      })
    }
  }

  const meters = specs.map((spec) => {
    const grew = spec.before !== undefined && spec.before < spec.after
    return {
      key: spec.key,
      label: spec.label,
      value: spec.format(spec.after),
      gain: grew ? spec.formatGain(spec.after - spec.before!) : '',
      old: grew ? spec.before! / spec.after : 1,
    }
  })

  function handleViewBots() {
    onOpenChange(false)
    onViewBots?.()
  }

  if (native) {
    return (
      <NativePanel
        name="billing/upgraded"
        title={planName ? m.billing_planUpgraded_title({ plan: planName }) : m.billing_planUpgraded_titleGeneric()}
        onBack={() => onOpenChange(false)}
        groups={[
          settings.group(undefined, settings.info(m.billing_planUpgraded_raised(), m.billing_planUpgraded_note())),
          settings.group(m.billing_planUpgraded_limitsLabel(), ...meters.map(meter =>
            settings.info(meter.label, undefined, { value: meter.gain ? `${meter.value} (+${meter.gain})` : meter.value }))),
        ]}
        footer={[
          { id: 'bots', label: m.billing_planChanged_viewBots(), run: handleViewBots, tone: 'primary' },
          { id: 'later', label: m.billing_planUpgraded_later(), run: () => onOpenChange(false) },
        ]}
      />
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="md" showClose={false} className="sm:max-w-[448px]">
          <DialogBody className="mt-0">
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <img src="/logo.svg" className="size-12" alt="" aria-hidden="true" />
              {/* The message turns from the new plan to what it allows; each
                  version enters from the side while the logo stays put. */}
              <div
                key={page}
                className="flex flex-col items-center gap-2.5 transition-[opacity,translate] duration-300 ease-[var(--ease-out)] starting:translate-x-3 starting:opacity-0 motion-reduce:transition-none"
              >
                <DialogTitle className="text-[20px] leading-snug font-semibold text-balance text-ink [word-break:auto-phrase]">
                  {page === 'welcome'
                    ? planName
                      ? m.billing_planUpgraded_title({ plan: planName })
                      : m.billing_planUpgraded_titleGeneric()
                    : m.billing_planUpgraded_computersTitle()}
                </DialogTitle>
                <DialogDescription>
                  {page === 'welcome' ? m.billing_planUpgraded_raised() : m.billing_planUpgraded_note()}
                </DialogDescription>
              </div>
            </div>

            <div
              className={cn(
                'grid transition-[grid-template-rows] duration-[600ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none',
                expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              <div className="min-h-0 overflow-hidden">
                {expanded && (
                  <div className="grid gap-6 pt-2 transition-opacity duration-[400ms] ease-[var(--ease-out)] starting:opacity-0 motion-reduce:transition-none">
                    {meters.length > 0 && (
                      <div>
                        <p className="text-[12px] text-ink-3">
                          {m.billing_planUpgraded_limitsLabel()}
                        </p>
                        <div className="mt-3 space-y-4">
                          {meters.map((meter) => {
                            const oldPercent = `${Math.max(0, Math.min(100, meter.old * 100))}%`
                            return (
                              <div key={meter.key}>
                                <div className="flex items-baseline justify-between gap-4">
                                  <span className="text-[13px] text-ink-2">{meter.label}</span>
                                  <span className="flex items-baseline gap-1.5 tabular-nums">
                                    <span className="text-[13.5px] font-semibold text-ink">
                                      {meter.value}
                                    </span>
                                    {meter.gain && (
                                      <span
                                        className={cn(
                                          'text-[12px] font-medium text-status-ok transition-opacity duration-300 ease-out motion-reduce:transition-none',
                                          grown ? 'opacity-100' : 'opacity-0',
                                        )}
                                      >
                                        +{meter.gain}
                                      </span>
                                    )}
                                  </span>
                                </div>
                                <div
                                  className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-status-ok transition-[clip-path] duration-[600ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"
                                  style={{
                                    clipPath: grown
                                      ? 'inset(0 round 9999px)'
                                      : `inset(0 calc(100% - ${oldPercent}) 0 0 round 9999px)`,
                                  }}
                                >
                                  <div
                                    className="h-full bg-ink"
                                    style={{ width: oldPercent }}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    <DialogFooter className="mt-0">
                      <DialogClose
                        render={
                          <Button type="button" variant="secondary">
                            {m.billing_planUpgraded_later()}
                          </Button>
                        }
                      />
                      <Button type="button" variant="primary" onClick={handleViewBots}>
                        {m.billing_planChanged_viewBots()}
                      </Button>
                    </DialogFooter>
                  </div>
                )}
              </div>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>

      {confettiOn
        && typeof document !== 'undefined'
        && createPortal(
          <canvas
            ref={confettiCanvasRef}
            className="pointer-events-none fixed inset-0 z-[var(--z-toast)] size-full"
            aria-hidden="true"
          />,
          document.body,
        )}
    </>
  )
}
