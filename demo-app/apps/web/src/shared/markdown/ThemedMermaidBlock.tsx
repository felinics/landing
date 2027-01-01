import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  IconButton,
  ScrollArea,
  cn,
  useCopyFeedback,
} from '@memohai/ui'
import { Check, Copy, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react'
import { applyMermaidThemeToSource, useUserPreferences } from '@/data'
import { getMessages, useLocale } from '@/infra/i18n'
import { activeKeyboardDialog, isImeComposingEvent } from '@/infra/keyboard-context'
import { useTheme } from '@/shared/theme'
import { createLruCache } from './lru-cache'
import { useNearViewport } from './viewport-observer'

const STREAMING_DEBOUNCE_MS = 260
const MIN_ZOOM = 0.5
const MAX_ZOOM = 2.5
const ZOOM_STEP = 0.25

interface MermaidSvg {
  readonly markup: string
  readonly width: number
  readonly height: number
}

const mermaidSvgCache = createLruCache<MermaidSvg>(64)
let renderSeq = 0

function parseMermaidSvg(markup: string): SVGSVGElement {
  // Strict Mermaid output embeds HTML in foreignObject, including void tags and named entities.
  const template = document.createElement('template')
  template.innerHTML = markup
  const svg = template.content.firstElementChild
  if (!(svg instanceof SVGSVGElement) || svg.nextElementSibling) {
    throw new Error('Invalid Mermaid SVG')
  }
  return svg
}

function prepareMermaidSvg(markup: string): MermaidSvg {
  const svg = parseMermaidSvg(markup)
  const { width, height } = svg.viewBox.baseVal
  const maxWidth = svg.style.maxWidth
  return { markup, width: width || (maxWidth.endsWith('px') ? parseFloat(maxWidth) : 0), height }
}

function MermaidSvgView({
  svg,
  neutral,
  scale = 1,
  className,
}: {
  readonly svg: MermaidSvg
  readonly neutral: boolean
  readonly scale?: number
  readonly className?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const container = hostRef.current
    if (!container) return
    // Cache only validated markup and dimensions, never a detached DOM tree.
    const root = parseMermaidSvg(svg.markup)
    root.style.width = '100%'
    root.style.maxWidth = '100%'
    root.style.height = 'auto'
    container.replaceChildren(root)
    return () => {
      container.replaceChildren()
    }
  }, [svg])

  return (
    <div
      ref={hostRef}
      data-mermaid-neutral={neutral ? 'true' : undefined}
      style={{ width: `${scale * 100}%`, maxWidth: svg.width ? svg.width * scale : undefined }}
      className={cn('memoh-mermaid-preview', className)}
    />
  )
}

export interface ThemedMermaidBlockProps {
  readonly code: string
  readonly isStreaming?: boolean
  readonly className?: string
}

/**
 * Wheel-safe Mermaid diagram block:
 * - Zero inline wheel/touch/panZoom capture so scrolling over diagrams scrolls the transcript natively
 * - Viewport-gated via shared IntersectionObserver, backed by an LRU SVG cache, and uses
 *   the SVG aspect ratio to reserve space while off screen
 * - Neutral semantic-token styling when mermaidTheme === 'auto' (Memoh 1.0 parity)
 * - Fullscreen Dialog with layout-accurate zoom controls for detailed inspection
 */
export function ThemedMermaidBlock({
  code,
  isStreaming = false,
  className,
}: ThemedMermaidBlockProps) {
  const { locale } = useLocale()
  const m = getMessages(locale)
  const { isDark } = useTheme()
  const { mermaidTheme } = useUserPreferences()
  const { copied, copy } = useCopyFeedback(1500)
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, '')

  const wrapperRef = useRef<HTMLDivElement>(null)
  const isNearViewport = useNearViewport(wrapperRef, isStreaming)
  const [fullscreenOpen, setFullscreenOpen] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [rendered, setRendered] = useState<{
    readonly key: string
    readonly layoutKey: string
    readonly svg: MermaidSvg | null
  } | null>(null)

  const trimmedCode = code.trim()
  const resolvedMermaidTheme =
    mermaidTheme === 'auto' ? (isDark ? 'dark' : 'default') : mermaidTheme
  const layoutKey = `${locale}\0${mermaidTheme}\0${resolvedMermaidTheme}`
  const cacheKey = `${layoutKey}\0${trimmedCode}`

  const exactSvg = rendered?.key === cacheKey ? rendered.svg : mermaidSvgCache.peek(cacheKey)
  // Keep the last valid frame and its dimensions even after LRU eviction.
  if (exactSvg && rendered?.key !== cacheKey) {
    setRendered({ key: cacheKey, layoutKey, svg: exactSvg })
  }
  const activeSvg = exactSvg ?? (isStreaming && rendered?.layoutKey === layoutKey ? rendered.svg : null)
  const failed = !isStreaming && (exactSvg === null || !trimmedCode)

  const shouldRender = isNearViewport || fullscreenOpen
  useEffect(() => {
    if (!shouldRender || !trimmedCode) return
    if (exactSvg !== undefined) {
      if (exactSvg && !isStreaming) mermaidSvgCache.set(cacheKey, exactSvg)
      return
    }

    let cancelled = false
    const runRender = () => {
      renderSeq += 1
      const renderId = `memoh-mmd-${baseId}-${renderSeq}`
      const source = applyMermaidThemeToSource(trimmedCode, mermaidTheme)
      void import('@streamdown/mermaid')
        .then(({ mermaid }) => {
          if (cancelled) return null
          return mermaid
            .getMermaid({ theme: resolvedMermaidTheme, securityLevel: 'strict' })
            .render(renderId, source)
        })
        .then((result) => {
          if (cancelled || !result) return
          const svg = prepareMermaidSvg(result.svg)
          setRendered({ key: cacheKey, layoutKey, svg })
        })
        .catch(() => {
          // Mermaid appends temporary sandbox nodes to document.body on parse failure
          document.getElementById(`d${renderId}`)?.remove()
          document.getElementById(renderId)?.remove()
          if (!cancelled && !isStreaming) setRendered({ key: cacheKey, layoutKey, svg: null })
        })
    }

    if (isStreaming) {
      const timer = setTimeout(runRender, STREAMING_DEBOUNCE_MS)
      return () => {
        cancelled = true
        clearTimeout(timer)
      }
    }

    runRender()
    return () => {
      cancelled = true
    }
  }, [baseId, cacheKey, exactSvg, shouldRender, isStreaming, mermaidTheme, resolvedMermaidTheme, layoutKey, trimmedCode])

  const [viewport, setViewport] = useState<HTMLDivElement | null>(null)
  const center = useRef<{ x: number; y: number } | null>(null)

  function changeZoom(update: (scale: number) => number) {
    if (!viewport) return
    // Keep the same diagram point under the viewport center. Ignore subpixel scroll
    // rounding so it doesn't accumulate over many small trackpad deltas.
    function offset(scroll: number, range: number, previous = 0) {
      const delta = scroll - range / 2
      return Math.abs(delta - previous * zoom) < 1 ? previous : delta / zoom
    }
    center.current = {
      x: offset(viewport.scrollLeft, viewport.scrollWidth - viewport.clientWidth, center.current?.x),
      y: offset(viewport.scrollTop, viewport.scrollHeight - viewport.clientHeight, center.current?.y),
    }
    setZoom(z => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, update(z))))
  }

  useLayoutEffect(() => {
    if (!viewport || !center.current) return
    viewport.scrollTo(
      (viewport.scrollWidth - viewport.clientWidth) / 2 + center.current.x * zoom,
      (viewport.scrollHeight - viewport.clientHeight) / 2 + center.current.y * zoom,
    )
  }, [viewport, zoom])

  const handleZoom = useEffectEvent(changeZoom)
  const canZoom = fullscreenOpen && !!activeSvg
  useEffect(() => {
    if (!viewport || !canZoom) return
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || isImeComposingEvent(event)) return
      const { key } = event
      if (!(event.metaKey || event.ctrlKey) || !['+', '=', '-', '0'].includes(key)) return
      if (!activeKeyboardDialog()?.contains(viewport)) return
      event.preventDefault()
      event.stopPropagation()
      handleZoom(z => key === '0' ? 1 : z + (key === '-' ? -ZOOM_STEP : ZOOM_STEP))
    }
    function onWheel(event: WheelEvent) {
      if (!event.ctrlKey) return
      event.preventDefault()
      const factor = Math.exp(-event.deltaY / 100)
      handleZoom(z => z + Math.max(-ZOOM_STEP, Math.min(ZOOM_STEP, z * (factor - 1))))
    }
    // Safari reports cumulative pinch scale instead of Ctrl+wheel deltas.
    let lastScale = 1
    function onGesture(event: Event) {
      event.preventDefault()
      const { scale } = event as Event & { scale: number }
      if (event.type === 'gesturechange') {
        const factor = scale / lastScale
        handleZoom(z => z * factor)
      }
      lastScale = scale
    }
    const controller = new AbortController()
    const { signal } = controller
    window.addEventListener('keydown', onKey, { capture: true, signal })
    viewport.addEventListener('wheel', onWheel, { passive: false, signal })
    viewport.addEventListener('gesturestart', onGesture, { signal })
    viewport.addEventListener('gesturechange', onGesture, { signal })
    return () => controller.abort()
  }, [viewport, canZoom])

  const useNeutralTokens = mermaidTheme === 'auto'
  const preview = isNearViewport ? activeSvg : null

  const copyButton = (
    <IconButton
      label={copied ? m.common_copied() : m.common_copy()}
      size="xs"
      className="pointer-events-auto bg-surface/92 group-hover/mermaid:backdrop-blur-xs focus-visible:backdrop-blur-xs"
      onClick={() => {
        void copy(trimmedCode)
      }}
    >
      {copied ? (
        <Check size={13.5} strokeWidth={1.85} className="text-status-ok" aria-hidden="true" />
      ) : (
        <Copy size={13.5} strokeWidth={1.65} aria-hidden="true" />
      )}
    </IconButton>
  )
  const loading = <span role="status" className="mx-auto text-sm text-ink-3">{m.common_loading()}</span>
  const failure = failed ? (
    <>
      <p role="status" className="px-4 pt-3 pr-16 text-sm text-ink-2">
        {m.chat_mermaidRenderFailed()}
      </p>
      <ScrollArea orientation="horizontal">
        <pre className="memoh-code-pre text-ink-3"><code>{trimmedCode}</code></pre>
      </ScrollArea>
    </>
  ) : null

  return (
    <div
      ref={wrapperRef}
      data-slot="themed-mermaid-block"
      className={cn(
        'memoh-mermaid-block group/mermaid relative my-3.5 overflow-hidden rounded-inset border border-card-border bg-surface [contain:layout_style]',
        className,
      )}
    >
      <div
        className={cn(
          'pointer-events-none absolute top-2 right-2 z-10 flex items-center gap-1 transition-opacity duration-100',
          copied
            ? 'opacity-100'
            : 'opacity-0 group-hover/mermaid:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100',
        )}
      >
        {copyButton}
        {preview ? (
          <IconButton
            label={m.v15_desktop_fullscreen()}
            size="xs"
            className="pointer-events-auto bg-surface/92 group-hover/mermaid:backdrop-blur-xs focus-visible:backdrop-blur-xs"
            onClick={() => {
              center.current = null
              setZoom(1)
              setFullscreenOpen(true)
            }}
          >
            <Maximize2 size={13} strokeWidth={1.65} aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>

      {failure ?? (
        <div className="flex min-h-[120px] items-center justify-center p-4">
          {preview ? (
            <MermaidSvgView svg={preview} neutral={useNeutralTokens} />
          ) : activeSvg?.width && activeSvg.height ? (
            <div
              aria-hidden="true"
              className="w-full"
              style={{ maxWidth: activeSvg.width, aspectRatio: `${activeSvg.width} / ${activeSvg.height}` }}
            />
          ) : loading}
        </div>
      )}

      <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
        <DialogContent size="3xl" mobilePresentation="center" showClose className="max-w-[min(1080px,calc(100vw-32px))]">
          <DialogHeader className="flex flex-row items-center justify-between gap-3 pr-8">
            <DialogTitle>{m.chat_mermaidDiagram()}</DialogTitle>
            {activeSvg ? (
              <div className="flex items-center gap-1">
                <IconButton
                  label={m.chat_mermaidZoomOut()}
                  size="xs"
                  tip={false}
                  disabled={zoom <= MIN_ZOOM}
                  onClick={() => changeZoom(z => z - ZOOM_STEP)}
                >
                  <Minus size={13.5} strokeWidth={1.65} aria-hidden="true" />
                </IconButton>
                <span className="min-w-[44px] text-center text-[12px] text-ink-2 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <IconButton
                  label={m.chat_mermaidZoomIn()}
                  size="xs"
                  tip={false}
                  disabled={zoom >= MAX_ZOOM}
                  onClick={() => changeZoom(z => z + ZOOM_STEP)}
                >
                  <Plus size={13.5} strokeWidth={1.65} aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={m.chat_mermaidResetZoom()}
                  size="xs"
                  tip={false}
                  disabled={zoom === 1}
                  onClick={() => changeZoom(() => 1)}
                >
                  <RotateCcw size={13} strokeWidth={1.65} aria-hidden="true" />
                </IconButton>
              </div>
            ) : failed ? copyButton : null}
          </DialogHeader>
          <ScrollArea
            viewportRef={setViewport}
            orientation="both"
            overscroll="contain"
            className="mx-1 mt-4 min-h-0 flex-1"
            viewportClassName="max-h-[75vh] py-4 [overflow-anchor:none]"
          >
            <div className="flex min-h-[260px] min-w-full items-center">
              {fullscreenOpen && activeSvg ? (
                <MermaidSvgView
                  svg={activeSvg}
                  neutral={useNeutralTokens}
                  scale={zoom}
                  className="mx-auto shrink-0"
                />
              ) : failure ? (
                <div className="min-w-0 flex-1">{failure}</div>
              ) : loading}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  )
}
