// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  SASPAY_BASE_URL,
  getSasPayConfig,
  initiateSasPaySoftpay,
  isAllowedCheckoutUrl,
  isExpectedAmountAndCurrency,
  isPaymentSuccessStatus,
  isTerminalFailureStatus,
  listSasPayCountries,
  mapSasPayHttpError,
  normalizeBaseUrl,
  normalizeSasPayPhone,
  retrySasPayPayment,
  validateSasPayPhone,
} from './saspay.server'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('saspay helpers', () => {
  it('always targets https://api.saspay.me/api/v1 for sk_test_ and sk_live_ keys', () => {
    vi.stubEnv('SASPAY_API_KEY', 'sk_test_example_key')
    expect(getSasPayConfig()).toEqual({
      apiKey: 'sk_test_example_key',
      env: 'sandbox',
      baseUrl: SASPAY_BASE_URL,
    })
    expect(SASPAY_BASE_URL).toBe('https://api.saspay.me/api/v1')

    vi.stubEnv('SASPAY_API_KEY', 'sk_live_example_key')
    expect(getSasPayConfig()?.env).toBe('live')
    expect(getSasPayConfig()?.baseUrl).toBe('https://api.saspay.me/api/v1')
  })

  it('sends Idempotency-Key and decimal string amount on softpay and retry', async () => {
    vi.stubEnv('SASPAY_API_KEY', 'sk_test_example_key')
    const fetchMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: true,
            data: { id: 'pay_12345678', status: 'PENDING', checkout_url: 'https://pay.saspay.me/c/abc' },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    const softpay = await initiateSasPaySoftpay({
      amount: '5000.00',
      currency: 'XOF',
      country: 'BJ',
      network: 'mtn_bj',
      description: 'Abonnement',
      customer: { email: 'a@b.co', first_name: 'Awa', last_name: 'Sossou', phone: '+229 01 97-50.50.50' },
      idempotencyKey: '11111111-1111-4111-8111-111111111111',
    })
    expect(softpay.ok).toBe(true)
    const [softpayUrl, softpayInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(softpayUrl).toBe('https://api.saspay.me/api/v1/payments/softpay/')
    expect((softpayInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      '11111111-1111-4111-8111-111111111111',
    )
    const softpayBody = JSON.parse(softpayInit.body as string)
    expect(softpayBody.amount).toBe('5000.00')
    expect(softpayBody.customer.phone).toBe('+2290197505050')

    await retrySasPayPayment('pay_12345678', '22222222-2222-4222-8222-222222222222')
    const [retryUrl, retryInit] = fetchMock.mock.calls[1] as [string, RequestInit]
    expect(retryUrl).toBe('https://api.saspay.me/api/v1/payments/pay_12345678/retry/')
    expect((retryInit.headers as Record<string, string>)['Idempotency-Key']).toBe(
      '22222222-2222-4222-8222-222222222222',
    )
  })

  it('allows only HTTPS SasPay checkout URLs', () => {
    expect(isAllowedCheckoutUrl('https://pay.saspay.me/checkout/abc123')).toBe(true)
    expect(isAllowedCheckoutUrl('https://sandbox-pay.saspay.me/checkout/abc123')).toBe(true)
    expect(isAllowedCheckoutUrl('http://pay.saspay.me/checkout/abc123')).toBe(false)
    expect(isAllowedCheckoutUrl('https://evil.example.com/pay.saspay.me')).toBe(false)
    expect(isAllowedCheckoutUrl('javascript:alert(1)')).toBe(false)
  })

  it('authorizes delivery strictly on SUCCESS and classifies terminal failures', () => {
    expect(isPaymentSuccessStatus('SUCCESS')).toBe(true)
    expect(isPaymentSuccessStatus('success')).toBe(true)
    expect(isPaymentSuccessStatus('PENDING')).toBe(false)
    expect(isPaymentSuccessStatus('PAID')).toBe(false)
    expect(isTerminalFailureStatus('FAILED')).toBe('FAILED')
    expect(isTerminalFailureStatus('CANCELLED')).toBe('CANCELLED')
    expect(isTerminalFailureStatus('PENDING')).toBeNull()
  })

  it('validates expected XOF subscription amount using charged when provided', () => {
    expect(isExpectedAmountAndCurrency('5000.00', 'XOF')).toBe(true)
    expect(isExpectedAmountAndCurrency('4850.00', 'XOF', '5000.00')).toBe(true)
    expect(isExpectedAmountAndCurrency('4999.00', 'XOF')).toBe(false)
    expect(isExpectedAmountAndCurrency('5000.00', 'USD')).toBe(false)
  })

  it('parses real /pricing/my-rates/ payload with payin availability and OTP metadata', async () => {
    vi.stubEnv('SASPAY_API_KEY', 'sk_live_example_key')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            code: 200,
            data: [
              {
                country_code: 'BF',
                country_name: 'Burkina Faso',
                currency: 'XOF',
                network_code: 'orange_bf',
                network_name: 'Orange Burkina Faso',
                payin: {
                  available: true,
                  otp_required: true,
                  otp_instructions: 'Composez #144*4*6#',
                },
              },
              {
                country_code: 'CG',
                country_name: 'Congo',
                currency: 'XAF',
                network_code: 'mtn_cg',
                network_name: 'MTN Congo',
                payin: {
                  available: true,
                  otp_required: false,
                  otp_instructions: '',
                },
              },
              {
                country_code: 'ZZ',
                country_name: 'Disabled',
                currency: 'XOF',
                network_code: 'off_zz',
                network_name: 'Off',
                payin: { available: false, otp_required: false, otp_instructions: '' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    const result = await listSasPayCountries()
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.countries.map((c) => c.code)).toEqual(['CG', 'BF'])
    expect(result.countries[0]?.dialCode).toBe('+242')
    expect(result.countries[0]?.networks[0]?.code).toBe('mtn_cg')
    expect(result.countries[1]?.networks[0]).toMatchObject({
      code: 'orange_bf',
      otpRequired: true,
      otpInstructions: 'Composez #144*4*6#',
    })
  })

  it('normalizes and validates Mobile Money phone numbers per country', () => {
    expect(normalizeSasPayPhone('+242 06 123-45.67', 'CG')).toBe('+242061234567')
    expect(normalizeSasPayPhone('00242 05 123 45 67', 'CG')).toBe('+242051234567')
    expect(normalizeSasPayPhone('06 123 45 67', 'CG')).toBe('+242061234567')
    expect(normalizeSasPayPhone('0712345678', 'KE')).toBe('+254712345678')
    expect(validateSasPayPhone('+242 06 123 45 67', 'CG')).toEqual({ ok: true, phone: '+242061234567' })
    expect(validateSasPayPhone('+24206512345', 'CG').ok).toBe(false)
    expect(validateSasPayPhone('+2420651234567', 'CG').ok).toBe(false)
    expect(validateSasPayPhone('+242061234567', 'BJ').ok).toBe(false)
    expect(validateSasPayPhone('abc', 'CG').ok).toBe(false)
  })

  it('maps SasPay HTTP error codes including invalid_phone_number and 429 retry delay', () => {
    expect(mapSasPayHttpError(401)).toContain('SASPAY_API_KEY')
    expect(mapSasPayHttpError(403, 'ip_not_whitelisted')).toContain('IP')
    expect(mapSasPayHttpError(422, 'invalid_phone_number')).toContain('+242061234567')
    expect(mapSasPayHttpError(422)).toContain('Paiement impossible')
    expect(mapSasPayHttpError(429, undefined, 20)).toContain('20 s')
    expect(normalizeBaseUrl('https://caisse.example.com/')).toBe('https://caisse.example.com')
    expect(normalizeBaseUrl('javascript:alert(1)')).toBeNull()
  })
})
