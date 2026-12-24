import { describe, expect, it } from 'vitest'

import { isValidPassword, isValidPhone, normalizePhone } from './auth-validation'

describe('authentication input validation', () => {
  it('accepts international phone numbers and normalizes common separators', () => {
    expect(normalizePhone('+242 06 512-34.56')).toBe('+242065123456')
    expect(isValidPhone('+242 06 512-34.56')).toBe(true)
    expect(isValidPhone('06 512 34 56')).toBe(false)
    expect(isValidPhone('+0123456789')).toBe(false)
  })

  it('requires passwords to be at least eight characters', () => {
    expect(isValidPassword('caisse242')).toBe(true)
    expect(isValidPassword('1234567')).toBe(false)
  })
})
