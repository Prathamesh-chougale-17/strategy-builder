import { describe, expect, it } from 'vitest'

import { compareCanonicalDecimalStrings, normalizeDecimalString } from '../src/index.js'

describe('shared-domain primitives', () => {
  it('normalizes decimal strings deterministically', () => {
    expect(normalizeDecimalString('00012.3400')).toBe('12.34')
    expect(normalizeDecimalString('.5000')).toBe('0.5')
    expect(normalizeDecimalString(42)).toBe('42')
  })

  it('compares canonical decimal strings without losing precision', () => {
    expect(compareCanonicalDecimalStrings('10', '9.999')).toBe(1)
    expect(compareCanonicalDecimalStrings('0.5', '0.50')).toBe(0)
    expect(compareCanonicalDecimalStrings('1.0001', '1.01')).toBe(-1)
  })
})
