export function parseStamp(stamp: string): number {
  const parts = stamp.split(":").map((part) => Number(part))
  if (parts.some((n) => !Number.isFinite(n))) return 0
  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts
    return hours * 3600 + minutes * 60 + seconds
  }
  if (parts.length === 2) {
    const [minutes, seconds] = parts
    return minutes * 60 + seconds
  }
  return parts[0] ?? 0
}

export function formatStamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const whole = Math.floor(seconds)
  const minutes = Math.floor(whole / 60)
  const rest = whole % 60
  return `${minutes}:${rest.toString().padStart(2, "0")}`
}

export function parseTimeParam(value: string | null): number | null {
  if (!value) return null
  if (value.includes(":")) {
    const parsed = parseStamp(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  const asNumber = Number(value)
  return Number.isFinite(asNumber) ? asNumber : null
}
