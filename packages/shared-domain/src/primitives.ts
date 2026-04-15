import { z } from 'zod'

export const canonicalDecimalPattern = /^(0|[1-9]\d*)(\.\d+)?$/
const permissiveDecimalPattern = /^(?:\d+|\d*\.\d+)$/

export const EntityIdSchema = z.string().trim().min(1).max(120)
export const AlgorandAddressSchema = z.string().trim().regex(/^[A-Z2-7]{58}$/, 'Expected a valid Algorand address')
export const IsoDatetimeSchema = z.string().datetime({ offset: true })
export const CanonicalDecimalStringSchema = z
  .string()
  .trim()
  .regex(canonicalDecimalPattern, 'Expected a canonical decimal string')

export function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function normalizeIdentifier(value: string): string {
  return collapseWhitespace(value).toLowerCase()
}

export function normalizeDecimalString(value: number | string): string {
  const rawValue = typeof value === 'number' ? value.toString() : value.trim()

  if (rawValue.length === 0) {
    throw new Error('Decimal value cannot be empty')
  }

  if (/[eE]/.test(rawValue)) {
    throw new Error('Scientific notation is not supported')
  }

  const unsignedValue = rawValue.startsWith('+') ? rawValue.slice(1) : rawValue

  if (!permissiveDecimalPattern.test(unsignedValue)) {
    throw new Error(`Invalid decimal value: ${rawValue}`)
  }

  const normalizedInput = unsignedValue.startsWith('.') ? `0${unsignedValue}` : unsignedValue
  const [wholePartRaw = '0', fractionalPartRaw = ''] = normalizedInput.split('.')
  const wholePart = wholePartRaw.replace(/^0+(?=\d)/, '') || '0'
  const fractionalPart = fractionalPartRaw.replace(/0+$/, '')

  return fractionalPart.length > 0 ? `${wholePart}.${fractionalPart}` : wholePart
}

export function compareCanonicalDecimalStrings(left: string, right: string): number {
  const [leftWhole = '0', leftFraction = ''] = left.split('.')
  const [rightWhole = '0', rightFraction = ''] = right.split('.')

  if (leftWhole.length !== rightWhole.length) {
    return leftWhole.length > rightWhole.length ? 1 : -1
  }

  if (leftWhole !== rightWhole) {
    return leftWhole > rightWhole ? 1 : -1
  }

  const fractionLength = Math.max(leftFraction.length, rightFraction.length)
  const paddedLeftFraction = leftFraction.padEnd(fractionLength, '0')
  const paddedRightFraction = rightFraction.padEnd(fractionLength, '0')

  if (paddedLeftFraction === paddedRightFraction) {
    return 0
  }

  return paddedLeftFraction > paddedRightFraction ? 1 : -1
}
