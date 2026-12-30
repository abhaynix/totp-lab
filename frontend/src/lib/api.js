const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

async function request(path, options) {
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      signal: AbortSignal.timeout(5000),
      ...options,
    })
  } catch {
    throw new Error(`Backend is offline. Start the API at ${BASE_URL || window.location.origin}.`)
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    throw new Error(body?.detail ?? `Request failed with status ${response.status}.`)
  }
  return body
}

const post = (path, payload) =>
  request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

export const api = {
  setup: (account) => post('/api/totp/setup', account ? { account } : {}),
  current: (secret) => request(`/api/totp/current?secret=${encodeURIComponent(secret)}`),
  verify: (secret, code) => post('/api/totp/verify', { secret, code, window: 1 }),
}
