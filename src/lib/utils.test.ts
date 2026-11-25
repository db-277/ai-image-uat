import { describe, expect, it } from 'vitest'
import { cn, formatDate } from './utils'

describe('utility functions', () => {
  it('merges class names and resolves conflicting Tailwind utilities', () => {
    expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4')
  })

  it('formats dates for the archive UI', () => {
    expect(formatDate('2026-11-22T00:00:00.000Z')).toMatch(/Nov 2[12]/)
  })
})
