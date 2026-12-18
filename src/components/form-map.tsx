"use client"

import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react"
import { GROUPS, type Region } from "@/lib/cues"
import { formatStamp } from "@/lib/time"
import { cn } from "@/lib/utils"

type LoopWindow = { start: number; end: number; label: string } | null

export function FormMap({
  regions,
  duration,
  videoRef,
  loop,
  activeId,
  now,
  onSeek,
  onJumpRegion,
}: {
  regions: Region[]
  duration: number
  videoRef: RefObject<HTMLVideoElement | null>
  loop: LoopWindow
  activeId: string | undefined
  now: number
  onSeek: (time: number) => void
  onJumpRegion: (region: Region) => void
}) {
  const playheadRef = useRef<HTMLDivElement>(null)
  const total = duration || 1

  useEffect(() => {
    const playhead = playheadRef.current
    let frame = 0
    const tick = () => {
      const video = videoRef.current
      if (playhead && video && Number.isFinite(video.currentTime)) {
        const ratio = Math.min(1, Math.max(0, video.currentTime / total))
        playhead.style.left = `${ratio * 100}%`
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [total, videoRef])

  const timeFromEvent = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    return ratio * total
  }

  return (
    <div className="space-y-1.5">
      <div className="relative h-2">
        {GROUPS.map((group) => {
          const members = regions.filter((region) => region.group === group.id)
          if (members.length === 0) return null
          const start = members[0].time / total
          const end = members[members.length - 1].end / total
          const looping =
            loop &&
            Math.abs(loop.start - members[0].time) < 0.05 &&
            Math.abs(loop.end - members[members.length - 1].end) < 0.05
          return (
            <div
              key={group.id}
              className={cn(
                "absolute top-0.5 h-1 rounded-full",
                looping ? "bg-signal" : "bg-foreground/25"
              )}
              style={{
                left: `${start * 100}%`,
                width: `${Math.max(1.2, (end - start) * 100)}%`,
              }}
              title={group.label}
            />
          )
        })}
      </div>

      <div
        className="relative flex h-14 touch-none overflow-hidden rounded-lg bg-black/40 ring-1 ring-white/10"
        role="slider"
        aria-label="Form"
        aria-valuemin={0}
        aria-valuemax={Math.round(total)}
        aria-valuenow={Math.round(now)}
        aria-valuetext={formatStamp(now)}
        tabIndex={0}
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest("button")) return
          event.currentTarget.setPointerCapture(event.pointerId)
          onSeek(timeFromEvent(event))
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            onSeek(timeFromEvent(event))
          }
        }}
      >
        {loop ? (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 bg-signal/15"
            style={{
              left: `${(loop.start / total) * 100}%`,
              width: `${((loop.end - loop.start) / total) * 100}%`,
            }}
          />
        ) : null}

        {regions.map((region) => {
          const grow = Math.max(region.length, region.kind === "phrase" ? 2.5 : 4)
          const showLabel = region.length / total > 0.07
          const active = region.id === activeId
          return (
            <button
              key={region.id}
              type="button"
              data-tone={region.tone}
              data-kind={region.kind}
              data-active={active}
              title={`${region.label} · ${region.at}–${formatStamp(region.end)}`}
              aria-current={active}
              onClick={() => onJumpRegion(region)}
              style={{ flexGrow: grow, flexBasis: 0 }}
              className={cn(
                "relative min-w-1.5 overflow-hidden border-r border-black/40 text-left last:border-r-0",
                "bg-[rgb(var(--seg)/0.16)] hover:bg-[rgb(var(--seg)/0.28)]",
                "data-[active=true]:bg-[rgb(var(--seg)/0.42)] data-[active=true]:ring-1 data-[active=true]:ring-inset data-[active=true]:ring-white/40",
                region.kind === "phrase" && "bg-[rgb(var(--seg)/0.28)]"
              )}
            >
              {showLabel ? (
                <span className="absolute inset-x-1 bottom-1 truncate text-[10px] font-medium tracking-wide text-white/90">
                  {region.label}
                </span>
              ) : (
                <span className="sr-only">{region.label}</span>
              )}
            </button>
          )
        })}

        <div
          ref={playheadRef}
          className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_white]"
        />
      </div>
    </div>
  )
}
