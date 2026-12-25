import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'

const KEY_LENGTH = 32
const PARAMS = { N: 32768, r: 8, p: 3 }

function derive(password: string, salt: Buffer, { N, r, p }: typeof PARAMS) {
  const options: ScryptOptions = { N, r, p, maxmem: 64 * 1024 * 1024 }
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, options, (error, key) =>
      error ? reject(error) : resolve(key),
    )
  })
}

/** Format : scrypt$N$r$p$sel$empreinte, pour pouvoir renforcer les paramètres plus tard. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await derive(password, salt, PARAMS)
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$')
}

/** Sans empreinte (compte inconnu), effectue le même calcul pour ne pas révéler l'absence du compte. */
export async function verifyPassword(password: string, stored: string | null) {
  if (!stored) {
    await derive(password, randomBytes(16), PARAMS)
    return false
  }
  const [scheme, N, r, p, salt, key] = stored.split('$')
  if (scheme !== 'scrypt' || !salt || !key) return false
  const expected = Buffer.from(key, 'base64')
  const actual = await derive(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p) })
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
