export function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, '')
}

export function isValidPhone(value: string) {
  return /^\+[1-9]\d{7,14}$/.test(normalizePhone(value))
}

export function isValidPassword(value: string) {
  return value.length >= 8
}
