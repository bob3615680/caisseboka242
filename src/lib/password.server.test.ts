// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { hashPassword, verifyPassword } from './password.server'

describe('password hashing', () => {
  it('accepts only the original password and never stores it in clear', async () => {
    const hash = await hashPassword('caisse242')
    expect(hash).not.toContain('caisse242')
    expect(await verifyPassword('caisse242', hash)).toBe(true)
    expect(await verifyPassword('caisse243', hash)).toBe(false)
  })

  it('salts each hash', async () => {
    expect(await hashPassword('caisse242')).not.toBe(await hashPassword('caisse242'))
  })

  it('rejects unknown accounts and malformed hashes', async () => {
    expect(await verifyPassword('caisse242', null)).toBe(false)
    expect(await verifyPassword('caisse242', 'invalide')).toBe(false)
  })
})
