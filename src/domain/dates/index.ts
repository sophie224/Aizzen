import type { IsoDate } from '../types/index.ts'

/*
 * Date helpers.
 *
 * Nothing here reads the clock. `today` is always passed in, which is what
 * keeps the default-date and overdue rules deterministic under test
 * (see src/domain/README.md).
 */

/** Formats a Date as `YYYY-MM-DD`. The only place a Date object is used. */
export function toIsoDate(value: Date): IsoDate {
  return value.toISOString().slice(0, 10)
}

/**
 * The calendar date of `value` on the user's own clock, as `YYYY-MM-DD`.
 *
 * Use this for "today". `toIsoDate` reads the UTC date, which in Georgia
 * (UTC+4) is still yesterday between 00:00 and 04:00 — overdue flags and
 * history dates would then lag a day. The caller passes the Date, so nothing
 * here reads the clock.
 */
export function localIsoDate(value: Date): IsoDate {
  const year = String(value.getFullYear()).padStart(4, '0')
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Adds calendar months to an ISO date.
 *
 * Anchored at midday to avoid the timezone rollover that makes naive date
 * arithmetic land on the previous day west of UTC.
 */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const anchored = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(anchored.getTime())) return date

  const targetMonth = anchored.getUTCMonth() + months
  const candidate = new Date(anchored)
  candidate.setUTCMonth(targetMonth)

  // Clamp end-of-month overflow: 31 Jan + 1 month is 28/29 Feb, not 2/3 Mar.
  if (candidate.getUTCDate() !== anchored.getUTCDate()) {
    candidate.setUTCDate(0)
  }
  return toIsoDate(candidate)
}

/** Adds whole days to an ISO date, anchored at midday to avoid DST rollover. */
export function addDays(date: IsoDate, days: number): IsoDate {
  const anchored = new Date(`${date}T12:00:00Z`)
  if (Number.isNaN(anchored.getTime())) return date
  anchored.setUTCDate(anchored.getUTCDate() + days)
  return toIsoDate(anchored)
}

/** True when `date` falls strictly before `reference`. Empty dates are never before. */
export function isBefore(date: IsoDate, reference: IsoDate): boolean {
  if (!date || !reference) return false
  return date < reference
}
