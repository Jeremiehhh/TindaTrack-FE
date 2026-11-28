const pesoFormat = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
})

/** 1234.5 -> "₱1,234.50" */
export function peso(amount: number | null | undefined): string {
  return pesoFormat.format(amount ?? 0)
}

const dateTimeFormat = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const timeFormat = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  hour: 'numeric',
  minute: '2-digit',
})

/** ISO timestamp -> "Nov 28, 2026, 4:05 PM" (Philippine time) */
export function dateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso))
}

/** ISO timestamp -> "4:05 PM" (Philippine time) */
export function time(iso: string): string {
  return timeFormat.format(new Date(iso))
}

/** "2026-11-28" -> "Nov 28, 2026" */
export function date(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

/** Today's date in the Philippines as YYYY-MM-DD. */
export function todayManila(): string {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

/** Adds days to YYYY-MM-DD. */
export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Whole days from today until a YYYY-MM-DD date (negative = overdue). */
export function daysUntil(ymd: string): number {
  const today = new Date(`${todayManila()}T00:00:00Z`).getTime()
  const target = new Date(`${ymd}T00:00:00Z`).getTime()
  return Math.round((target - today) / 86400000)
}
