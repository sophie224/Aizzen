import { describe, expect, it } from 'vitest'
import { addMonths, isBefore, localIsoDate, toIsoDate } from './index.ts'

describe('localIsoDate', () => {
  it('uses the local calendar date, not the UTC one', () => {
    // Constructed from local components, so the expectation holds in every
    // time zone — including just after midnight in UTC+4, where the UTC date
    // is still the previous day.
    expect(localIsoDate(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01')
    expect(localIsoDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
  })

  it('zero-pads month and day', () => {
    expect(localIsoDate(new Date(2026, 2, 5, 12))).toBe('2026-03-05')
  })
})

describe('existing date helpers', () => {
  it('toIsoDate stays UTC-based', () => {
    expect(toIsoDate(new Date('2026-06-15T23:30:00Z'))).toBe('2026-06-15')
  })

  it('addMonths clamps end-of-month overflow', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
  })

  it('isBefore treats empty dates as never before', () => {
    expect(isBefore('', '2026-01-01')).toBe(false)
    expect(isBefore('2025-12-31', '2026-01-01')).toBe(true)
  })
})
