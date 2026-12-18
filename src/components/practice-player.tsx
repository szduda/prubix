"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react"
import {
  FolderOpen,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { FormMap } from "@/components/form-map"
import {
  MARKERS,
  PIECE,
  VIDEO_SOURCES,
  buildRegions,
  countdownCue,
  countdownLead,
  findRegion,
  groupedList,
  loopWindow,
  markerByShortcut,
  nextRegion,
  previousRegion,
  regionById,
  type LoopTarget,
  type Region,
} from "@/lib/cues"
import { formatStamp, parseTimeParam } from "@/lib/time"
import { cn } from "@/lib/utils"

const RATES = [0.5, 0.75, 0.9, 1] as const
const SKIP = 2
const JUMP_LEAD = 0.2
const LOOP_WRAP = 0.06

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  )
}

function readShareParams() {
  const params = new URLSearchParams(window.location.search)
  const time = parseTimeParam(params.get("t"))
  const loopParam = params.get("loop")
  let loop: LoopTarget = { mode: "off" }
  if (loopParam === "opening" || loopParam === "break") {
    loop = { mode: "group", group: loopParam }
  } else if (loopParam === "1" || loopParam === "follow") {
    loop = { mode: "part", id: "pending" }
  } else if (loopParam) {
    loop = { mode: "part", id: loopParam }
  }
  return { time, loop }
}

function writeShareParams(loop: LoopTarget, stamp: string) {
  const url = new URL(window.location.href)
  url.searchParams.set("t", stamp)
  if (loop.mode === "off") url.searchParams.delete("loop")
  else if (loop.mode === "part" && loop.id !== "pending") url.searchParams.set("loop", loop.id)
  else if (loop.mode === "group") url.searchParams.set("loop", loop.group)
  window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`)
}

export function PracticePlayer() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const pendingSeek = useRef<number | null>(null)
  const fileUrlRef = useRef<string | null>(null)
  const loopRef = useRef<LoopTarget>({ mode: "off" })

  const [sourceIndex, setSourceIndex] = useState(0)
  const [localSrc, setLocalSrc] = useState<string | null>(null)
  const [localName, setLocalName] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(PIECE.durationHint)
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState<LoopTarget>({ mode: "off" })
  const [dragging, setDragging] = useState(false)

  const src = localSrc ?? VIDEO_SOURCES[sourceIndex] ?? null
  const regions = useMemo(() => buildRegions(MARKERS, duration), [duration])
  const list = useMemo(() => groupedList(regions), [regions])
  const pinnedPart = loop.mode === "part" ? regionById(regions, loop.id) : null
  const current = pinnedPart ?? findRegion(regions, currentTime)
  const upcoming = nextRegion(regions, current)
  const loopRange = loopWindow(regions, current, loop)
  const remainingHere = current ? Math.max(0, current.end - currentTime) : 0
  const cueEnd = loopRange?.end ?? current?.end ?? null
  const cueLength = loopRange
    ? loopRange.end - loopRange.start
    : (current?.length ?? 0)
  const remainingToCue = cueEnd == null ? null : cueEnd - currentTime
  const transitCue =
    playing && remainingToCue != null && (loopRange != null || upcoming != null)
      ? countdownCue(remainingToCue, countdownLead(cueLength))
      : null
  const canPlay = Boolean(src) && !failed

  const liveRef = useRef({ currentTime, current, playing, regions, loopRange })
  const regionsRef = useRef(regions)

  const applyFile = useCallback((next: string | null, name?: string | null) => {
    if (fileUrlRef.current) {
      URL.revokeObjectURL(fileUrlRef.current)
      fileUrlRef.current = null
    }
    setLocalSrc(next)
    setLocalName(name ?? null)
    setFailed(false)
    setReady(false)
    setPlaying(false)
    setCurrentTime(0)
  }, [])

  const takeFile = useCallback(
    (file: File | undefined) => {
      if (!file || !file.type.startsWith("video/")) return
      const url = URL.createObjectURL(file)
      fileUrlRef.current = url
      applyFile(url, file.name)
    },
    [applyFile]
  )

  const seek = useCallback((time: number, play?: boolean) => {
    const video = videoRef.current
    const max = video?.duration || duration
    const clamped = Math.max(0, Math.min(time, max || time))
    if (!video || video.readyState < 1) {
      pendingSeek.current = clamped
      setCurrentTime(clamped)
      return
    }
    video.currentTime = clamped
    setCurrentTime(clamped)
    const shouldPlay = play ?? !video.paused
    if (shouldPlay) void video.play()
  }, [duration])

  const jumpToRegion = useCallback(
    (region: Region, lead = JUMP_LEAD) => {
      if (loopRef.current.mode === "part") {
        const next: LoopTarget = { mode: "part", id: region.id }
        loopRef.current = next
        setLoop(next)
        writeShareParams(next, region.at)
      } else {
        writeShareParams(loopRef.current, region.at)
      }
      seek(Math.max(0, region.time - lead), true)
    },
    [seek]
  )

  const restart = useCallback(() => {
    const snapshot = liveRef.current
    seek(snapshot.loopRange?.start ?? snapshot.current?.time ?? 0, true)
  }, [seek])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void video.play()
    else video.pause()
  }, [])

  const setLoopTarget = useCallback((next: LoopTarget) => {
    loopRef.current = next
    setLoop(next)
    const stamp =
      liveRef.current.current?.at ?? formatStamp(videoRef.current?.currentTime ?? 0)
    writeShareParams(next, stamp)
  }, [])

  const togglePartLoop = useCallback(() => {
    if (loopRef.current.mode !== "off") {
      setLoopTarget({ mode: "off" })
      return
    }
    const here = liveRef.current.current
    if (!here) return
    setLoopTarget({ mode: "part", id: here.id })
  }, [setLoopTarget])

  useEffect(() => {
    loopRef.current = loop
    liveRef.current = { currentTime, current, playing, regions, loopRange }
    regionsRef.current = regions
  })

  useEffect(() => {
    const video = videoRef.current
    if (video) video.playbackRate = rate
  }, [rate, src])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let frame = 0
    let lastUi = 0
    const tick = (now: number) => {
      const time = video.currentTime
      const currentRegions = regionsRef.current
      const target = loopWindow(currentRegions, findRegion(currentRegions, time), loopRef.current)
      if (!video.paused && target && time >= target.end - LOOP_WRAP) {
        video.currentTime = target.start
      }
      if (now - lastUi > 90) {
        setCurrentTime(video.currentTime)
        lastUi = now
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [src])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.altKey || event.metaKey || event.ctrlKey) {
        return
      }
      const { currentTime: time, current: here, playing: isPlaying, regions: map } =
        liveRef.current
      const marker = markerByShortcut(MARKERS, event)
      if (marker) {
        event.preventDefault()
        const region = map.find((item) => item.id === marker.id)
        if (region) jumpToRegion(region)
        return
      }
      switch (event.code) {
        case "Space":
          event.preventDefault()
          togglePlay()
          return
        case "Enter":
          event.preventDefault()
          restart()
          return
        case "KeyL":
          event.preventDefault()
          togglePartLoop()
          return
        case "ArrowLeft":
          event.preventDefault()
          seek(time - (event.shiftKey ? 10 : SKIP), isPlaying)
          return
        case "ArrowRight":
          event.preventDefault()
          seek(time + (event.shiftKey ? 10 : SKIP), isPlaying)
          return
        case "BracketLeft": {
          event.preventDefault()
          const prev = previousRegion(map, here)
          if (!here || here.id === map[0]?.id) seek(0, isPlaying)
          else if (prev) jumpToRegion(prev)
          return
        }
        case "BracketRight": {
          event.preventDefault()
          const next = nextRegion(map, here)
          if (next) jumpToRegion(next)
          return
        }
        case "Comma":
          event.preventDefault()
          setRate((value) => RATES[Math.max(0, RATES.indexOf(value as (typeof RATES)[number]) - 1)] ?? value)
          return
        case "Period":
          event.preventDefault()
          setRate((value) => {
            const index = RATES.indexOf(value as (typeof RATES)[number])
            return RATES[Math.min(RATES.length - 1, index + 1)] ?? value
          })
          return
        case "Home":
          event.preventDefault()
          seek(0, isPlaying)
          return
        default:
      }
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [jumpToRegion, restart, seek, togglePartLoop, togglePlay])

  useEffect(() => {
    return () => {
      if (fileUrlRef.current) URL.revokeObjectURL(fileUrlRef.current)
    }
  }, [])

  const onLoadedMetadata = () => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration || PIECE.durationHint)
    setReady(true)
    setFailed(false)
    const shared = readShareParams()
    const seekTo = pendingSeek.current ?? shared.time
    if (seekTo != null) {
      video.currentTime = seekTo
      setCurrentTime(seekTo)
      pendingSeek.current = null
    }
    if (shared.loop.mode === "group") {
      loopRef.current = shared.loop
      setLoop(shared.loop)
    } else if (shared.loop.mode === "part") {
      const here =
        shared.loop.id === "pending"
          ? findRegion(buildRegions(MARKERS, video.duration || PIECE.durationHint), video.currentTime)
          : regionById(buildRegions(MARKERS, video.duration || PIECE.durationHint), shared.loop.id)
      if (here) {
        const next: LoopTarget = { mode: "part", id: here.id }
        loopRef.current = next
        setLoop(next)
      }
    }
  }

  const onSourceError = () => {
    if (localSrc) {
      setFailed(true)
      setReady(false)
      return
    }
    if (sourceIndex + 1 < VIDEO_SOURCES.length) {
      setSourceIndex((index) => index + 1)
      setReady(false)
      return
    }
    setFailed(true)
    setReady(false)
  }

  const showPlaceholder = !src || (failed && !ready)
  const looping = loop.mode !== "off"

  return (
    <div className="flex min-h-full flex-col">
      <header className="px-4 pt-5 pb-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-muted-foreground uppercase">
              Prubix
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{PIECE.title}</h1>
            <p className="mt-1 max-w-lg text-sm text-muted-foreground">{PIECE.subtitle}</p>
          </div>
          <p className="font-mono text-sm tabular-nums text-muted-foreground">
            {formatStamp(currentTime)}
            <span className="text-foreground/30"> / </span>
            {formatStamp(duration)}
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 px-4 pb-10 sm:px-6">
        <section
          className={cn(
            "relative aspect-video overflow-hidden rounded-2xl bg-black ring-1 ring-white/10",
            dragging && "ring-2 ring-signal"
          )}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event: DragEvent) => {
            event.preventDefault()
            setDragging(false)
            takeFile(event.dataTransfer.files[0])
          }}
        >
          {src ? (
            <video
              ref={videoRef}
              className="h-full w-full object-contain"
              src={src}
              playsInline
              preload="auto"
              onLoadedMetadata={onLoadedMetadata}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={onSourceError}
              onClick={togglePlay}
            />
          ) : null}

          {src && !ready && !failed ? (
            <div
              className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/70"
              role="status"
              aria-label="Loading"
            >
              <span className="size-10 animate-spin rounded-full border-2 border-white/20 border-t-white" />
            </div>
          ) : null}

          {showPlaceholder ? (
            <label className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-3 bg-[#111] px-6 text-center">
              <FolderOpen className="size-9 text-signal" />
              <div className="space-y-1">
                <p className="text-lg font-medium">Add the rehearsal video</p>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Drop it here, or choose a file.
                </p>
              </div>
              <span className="rounded-full bg-signal px-4 py-1.5 text-sm font-medium text-signal-foreground">
                Choose file
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/*"
                className="sr-only"
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  takeFile(event.target.files?.[0])
                  event.target.value = ""
                }}
              />
            </label>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b from-black/75 to-transparent p-3 sm:p-4">
              <div>
                <p className="text-[11px] tracking-widest text-white/55 uppercase">Now</p>
                <p className="text-xl font-semibold text-white sm:text-2xl">
                  {current?.label ?? "Kon"}
                </p>
              </div>
              {upcoming && loop.mode !== "part" ? (
                <div className="text-right">
                  <p className="text-[11px] tracking-widest text-white/55 uppercase">Next</p>
                  <p className="text-sm font-medium text-white/80 sm:text-base">
                    {upcoming.label}
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {transitCue ? (
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <p
                key={transitCue}
                className="text-7xl font-black tracking-tight text-red-500 drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)] sm:text-8xl"
              >
                {transitCue}
              </p>
            </div>
          ) : null}
        </section>

        <FormMap
          regions={regions}
          duration={duration}
          videoRef={videoRef}
          loop={loopRange}
          activeId={current?.id}
          now={currentTime}
          onSeek={(time) => seek(time, playing)}
          onJumpRegion={jumpToRegion}
        />

        <section className="grid gap-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-start">
          <div className="space-y-4">
            <div className="rounded-2xl bg-card p-4 ring-1 ring-white/8">
              <p className="text-[11px] tracking-widest text-muted-foreground uppercase">Now</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {current?.label ?? "—"}
              </p>
              <p className="font-mono text-sm text-muted-foreground">
                {current
                  ? `${current.at}–${formatStamp(current.end)} · ${formatStamp(remainingHere)} left`
                  : "—"}
              </p>
              {upcoming ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  Next {upcoming.label} at {upcoming.at}
                </p>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">End of the sequence</p>
              )}
              {loopRange ? (
                <p className="mt-2 text-xs text-signal">
                  Looping {loopRange.label} · {formatStamp(loopRange.start)}–{formatStamp(loopRange.end)}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="lg"
                disabled={!canPlay}
                onClick={togglePlay}
                className="min-w-24 bg-signal text-signal-foreground hover:bg-signal/90"
              >
                {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                {playing ? "Pause" : "Play"}
              </Button>
              <Button type="button" variant="outline" disabled={!canPlay} onClick={restart}>
                <RotateCcw className="size-4" />
                Again
              </Button>
              <Button
                type="button"
                variant={looping ? "default" : "outline"}
                disabled={!canPlay}
                onClick={togglePartLoop}
                aria-pressed={looping}
              >
                <Repeat className="size-4" />
                Loop
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={!canPlay}
                onClick={() => {
                  const prev = previousRegion(regions, current)
                  if (prev) jumpToRegion(prev)
                  else seek(0, playing)
                }}
                aria-label="Previous section"
              >
                <SkipBack className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={!canPlay}
                onClick={() => {
                  const next = nextRegion(regions, current)
                  if (next) jumpToRegion(next)
                }}
                aria-label="Next section"
              >
                <SkipForward className="size-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1">
              {RATES.map((value) => (
                <Button
                  key={value}
                  type="button"
                  size="sm"
                  variant={rate === value ? "default" : "ghost"}
                  onClick={() => setRate(value)}
                  className="min-w-12 font-mono"
                >
                  {value === 1 ? "1×" : `${value}×`}
                </Button>
              ))}
              {localName ? (
                <p className="ml-auto truncate font-mono text-[11px] text-muted-foreground">
                  {localName}
                </p>
              ) : null}
            </div>

            <p className="text-xs text-muted-foreground">
              <kbd>1</kbd>–<kbd>0</kbd> <kbd>-</kbd> <kbd>=</kbd> jump · <kbd>space</kbd> play ·{" "}
              <kbd>enter</kbd> again · <kbd>L</kbd> loop · <kbd>[</kbd> <kbd>]</kbd> prev/next
            </p>
          </div>

          <ol className="rounded-2xl bg-card p-2 ring-1 ring-white/8">
            {list.map((row) => {
              if (row.type === "group") {
                const bounds = loopWindow(regions, current, {
                  mode: "group",
                  group: row.id,
                })
                const groupActive = current?.group === row.id
                const groupLooped = loop.mode === "group" && loop.group === row.id
                return (
                  <li key={row.id} className="mb-2">
                    <div className="flex items-center justify-between px-2 pt-2 pb-1">
                      <p className="text-[11px] font-medium tracking-widest text-muted-foreground uppercase">
                        {row.label}
                      </p>
                      <button
                        type="button"
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px]",
                          groupLooped
                            ? "bg-signal text-signal-foreground"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                        onClick={() =>
                          setLoopTarget(
                            groupLooped ? { mode: "off" } : { mode: "group", group: row.id }
                          )
                        }
                      >
                        <Repeat className="size-3" />
                        Loop all
                      </button>
                    </div>
                    {row.regions.map((region) => (
                      <MarkerRow
                        key={region.id}
                        region={region}
                        active={region.id === current?.id}
                        dimmed={!groupActive && Boolean(current)}
                        onJump={() => jumpToRegion(region)}
                      />
                    ))}
                    {bounds && groupLooped ? (
                      <p className="px-2 pt-1 font-mono text-[10px] text-signal">
                        {formatStamp(bounds.start)}–{formatStamp(bounds.end)}
                      </p>
                    ) : null}
                  </li>
                )
              }
              return (
                <li key={row.region.id}>
                  <MarkerRow
                    region={row.region}
                    active={row.region.id === current?.id}
                    dimmed={false}
                    onJump={() => jumpToRegion(row.region)}
                  />
                </li>
              )
            })}
          </ol>
        </section>
      </main>
    </div>
  )
}

function MarkerRow({
  region,
  active,
  dimmed,
  onJump,
}: {
  region: Region
  active: boolean
  dimmed: boolean
  onJump: () => void
}) {
  return (
    <button
      type="button"
      onClick={onJump}
      aria-current={active}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
        active ? "bg-white/10" : "hover:bg-white/5",
        dimmed && !active && "opacity-70"
      )}
    >
      <span
        className={cn(
          "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[11px]",
          region.shortcut
            ? active
              ? "bg-signal text-signal-foreground"
              : "bg-white/8 text-muted-foreground"
            : "text-transparent"
        )}
      >
        {region.shortcut ?? "·"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{region.label}</span>
        <span className="block font-mono text-[11px] text-muted-foreground">
          {region.at} · {region.length >= 20 ? formatStamp(region.length) : `${Math.round(region.length)}s`}
        </span>
      </span>
      <span
        data-tone={region.tone}
        className="size-2 shrink-0 rounded-full bg-[rgb(var(--seg)/0.9)]"
      />
    </button>
  )
}
