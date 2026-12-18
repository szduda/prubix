import { parseStamp } from "./time"

export type Kind = "section" | "phrase"

export type Marker = {
  id: string
  at: string
  time: number
  label: string
  kind: Kind
  group: string | null
  shortcut: string | null
  code: string | null
  tone: string
}

export type Region = Marker & {
  end: number
  length: number
}

export type LoopTarget =
  | { mode: "off" }
  | { mode: "part"; id: string }
  | { mode: "group"; group: string }

const DEFS = [
  {
    id: "kon",
    at: "0:00",
    label: "Kon",
    kind: "section",
    group: null,
    shortcut: null,
    code: null,
    tone: "kon",
  },
  {
    id: "blocage-1",
    at: "2:15",
    label: "blocage",
    kind: "phrase",
    group: "opening",
    shortcut: "1",
    code: "Digit1",
    tone: "opening",
  },
  {
    id: "gbada-1",
    at: "2:18",
    label: "Gbada",
    kind: "phrase",
    group: "opening",
    shortcut: "2",
    code: "Digit2",
    tone: "opening",
  },
  {
    id: "blocage-2",
    at: "2:23",
    label: "blocage",
    kind: "phrase",
    group: "opening",
    shortcut: "3",
    code: "Digit3",
    tone: "opening",
  },
  {
    id: "demosoni",
    at: "2:25",
    label: "Demosoni Kelen",
    kind: "section",
    group: null,
    shortcut: "4",
    code: "Digit4",
    tone: "demosoni",
  },
  {
    id: "konowoulen",
    at: "3:27",
    label: "Konowoulen",
    kind: "section",
    group: null,
    shortcut: null,
    code: null,
    tone: "konowoulen",
  },
  {
    id: "unknown-early",
    at: "4:13",
    label: "??",
    kind: "section",
    group: null,
    shortcut: null,
    code: null,
    tone: "unknown",
  },
  {
    id: "bolokonondo",
    at: "5:29",
    label: "Bolokonondo",
    kind: "section",
    group: null,
    shortcut: "5",
    code: "Digit5",
    tone: "bolo",
  },
  {
    id: "unknown",
    at: "6:31",
    label: "??",
    kind: "section",
    group: null,
    shortcut: "6",
    code: "Digit6",
    tone: "unknown",
  },
  {
    id: "gbada-2",
    at: "7:11",
    label: "Gbada",
    kind: "section",
    group: null,
    shortcut: "7",
    code: "Digit7",
    tone: "gbada",
  },
  {
    id: "gbada-exit",
    at: "8:07",
    label: "Gbada exit",
    kind: "phrase",
    group: null,
    shortcut: "8",
    code: "Digit8",
    tone: "exit",
  },
  {
    id: "break-1",
    at: "8:11",
    label: "break, part 1",
    kind: "phrase",
    group: "break",
    shortcut: "9",
    code: "Digit9",
    tone: "break",
  },
  {
    id: "break-2",
    at: "8:18",
    label: "break, part 2",
    kind: "phrase",
    group: "break",
    shortcut: "0",
    code: "Digit0",
    tone: "break",
  },
  {
    id: "break-3",
    at: "8:23",
    label: "break, part 3",
    kind: "phrase",
    group: "break",
    shortcut: "-",
    code: "Minus",
    tone: "break",
  },
  {
    id: "break-4",
    at: "8:29",
    label: "break, part 4",
    kind: "phrase",
    group: "break",
    shortcut: "=",
    code: "Equal",
    tone: "break",
  },
  {
    id: "end-fade",
    at: "8:40",
    label: "end fade out",
    kind: "section",
    group: null,
    shortcut: null,
    code: null,
    tone: "fade",
  },
] as const

export const MARKERS: Marker[] = DEFS.map((def) => ({
  ...def,
  time: parseStamp(def.at),
}))

export const GROUPS: { id: string; label: string }[] = [
  { id: "opening", label: "Opening hits" },
  { id: "break", label: "Break" },
]

/** Public Vercel Blob URL. Override with NEXT_PUBLIC_VIDEO_URL if you replace the file. */
export const VIDEO_BLOB_URL =
  "https://ubxdngob02j7oa8l.public.blob.vercel-storage.com/dunumba-jam.mp4"

export const VIDEO_SOURCES = [
  process.env.NEXT_PUBLIC_VIDEO_URL,
  VIDEO_BLOB_URL,
  "/media/kon.mp4",
  "/__cursor/assets/kon.mp4",
].filter((src): src is string => Boolean(src))

export const PIECE = {
  title: "Kon",
  subtitle: "Ostrava 2018 · Petit Mansa Camio, Ibrahim Laye Camara, Jana Carlovska",
  durationHint: parseStamp("8:49"),
}

export function buildRegions(markers: Marker[], duration: number): Region[] {
  const endAt = duration > 0 ? duration : PIECE.durationHint
  return markers.map((marker, index) => {
    const end = markers[index + 1]?.time ?? endAt
    return {
      ...marker,
      end,
      length: Math.max(0, end - marker.time),
    }
  })
}

export function findRegion(regions: Region[], time: number): Region | null {
  let active: Region | null = null
  for (const region of regions) {
    if (time + 0.05 >= region.time) active = region
    else break
  }
  return active
}

export function nextRegion(regions: Region[], current: Region | null): Region | null {
  if (!current) return regions[0] ?? null
  const index = regions.findIndex((region) => region.id === current.id)
  if (index < 0) return null
  return regions[index + 1] ?? null
}

export function previousRegion(regions: Region[], current: Region | null): Region | null {
  if (!current) return null
  const index = regions.findIndex((region) => region.id === current.id)
  if (index <= 0) return regions[0] ?? null
  return regions[index - 1] ?? null
}

export function groupRegions(regions: Region[], group: string): Region[] {
  return regions.filter((region) => region.group === group)
}

export function groupBounds(
  regions: Region[],
  group: string
): { start: number; end: number; label: string } | null {
  const members = groupRegions(regions, group)
  if (members.length === 0) return null
  const meta = GROUPS.find((item) => item.id === group)
  return {
    start: members[0].time,
    end: members[members.length - 1].end,
    label: meta?.label ?? group,
  }
}

export function loopWindow(
  regions: Region[],
  current: Region | null,
  target: LoopTarget
): { start: number; end: number; label: string } | null {
  if (target.mode === "off") return null
  if (target.mode === "group") {
    return groupBounds(regions, target.group)
  }
  const region = regions.find((item) => item.id === target.id) ?? current
  if (!region) return null
  return { start: region.time, end: region.end, label: region.label }
}

export function regionById(regions: Region[], id: string): Region | null {
  return regions.find((region) => region.id === id) ?? null
}

/** Seconds of 3-2-1 before the next mark. Cap 3s; leave 1s of the part audible first. */
export function countdownLead(length: number): number {
  return Math.min(3, Math.max(0, length - 1))
}

export function countdownCue(remaining: number, lead: number): "3" | "2" | "1" | "GO!" | null {
  if (lead <= 0 || remaining > lead) return null
  if (remaining <= 0.32) return "GO!"
  const beat = Math.ceil(remaining)
  if (beat >= 3) return "3"
  if (beat === 2) return "2"
  return "1"
}

export function markerByShortcut(
  markers: Marker[],
  event: KeyboardEvent
): Marker | undefined {
  return markers.find(
    (marker) =>
      marker.code != null &&
      (event.code === marker.code || event.key === marker.shortcut)
  )
}

export function groupedList(regions: Region[]) {
  const rows: (
    | { type: "group"; id: string; label: string; regions: Region[] }
    | { type: "region"; region: Region }
  )[] = []

  let index = 0
  while (index < regions.length) {
    const region = regions[index]
    if (region.group) {
      const group = GROUPS.find((item) => item.id === region.group)
      const members = groupRegions(regions, region.group)
      rows.push({
        type: "group",
        id: region.group,
        label: group?.label ?? region.group,
        regions: members,
      })
      index += members.length
      continue
    }
    rows.push({ type: "region", region })
    index += 1
  }
  return rows
}
