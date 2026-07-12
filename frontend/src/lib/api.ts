const TOKEN_KEY = 'transitops_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

interface RequestOptions {
  method?: string
  body?: unknown
  params?: Record<string, string | number | boolean | undefined | null>
}

function buildQuery(params?: RequestOptions['params']): string {
  if (!params) return ''
  const usp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      usp.append(key, String(value))
    }
  }
  const s = usp.toString()
  return s ? `?${s}` : ''
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params } = options
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`/api${path}${buildQuery(params)}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (res.status === 204) return undefined as T

  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new ApiError(res.status, res.statusText)
    return (await res.text()) as unknown as T
  }

  const json = await res.json()
  if (!res.ok) {
    if (res.status === 401) setToken(null)
    throw new ApiError(res.status, json.error ?? 'Request failed', json.details)
  }
  return json as T
}

// Convenience helper for endpoints wrapped in `{ data: T }`.
export async function apiData<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await api<{ data: T }>(path, options)
  return res.data
}
