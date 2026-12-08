import type { ErrorResponse } from '../api/generated'

const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, error: ErrorResponse['error']) {
    super(error.message)
    this.name = 'ApiError'
    this.status = status
    this.code = error.code
    this.details = error.details
  }
}

interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  refreshOnUnauthorized?: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseError(errorBody: unknown): ErrorResponse['error'] {
  if (
    isRecord(errorBody) &&
    isRecord(errorBody.error) &&
    typeof errorBody.error.code === 'string' &&
    typeof errorBody.error.message === 'string'
  ) {
    return {
      code: errorBody.error.code,
      message: errorBody.error.message,
      details: errorBody.error.details,
    }
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: 'Something went wrong. Try again.',
  }
}

let refreshInFlight: Promise<boolean> | null = null

function refreshSessionOnce(): Promise<boolean> {
  refreshInFlight ??= fetch(`${apiBaseUrl}/api/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
  })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null
    })

  return refreshInFlight
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  })

  if (response.status === 401 && options.refreshOnUnauthorized !== false) {
    const refreshed = await refreshSessionOnce()
    if (refreshed) {
      return apiRequest<T>(path, { ...options, refreshOnUnauthorized: false })
    }
  }

  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new ApiError(response.status, parseError(body))
  }

  // The generated response types describe this endpoint's JSON body; fetch is untyped.
  return body as T
}

/** Downloads a binary response (for example a PDF) with the same 401 refresh-and-retry rule. */
export async function apiDownload(
  path: string,
  options: { refreshOnUnauthorized?: boolean } = {},
): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    credentials: 'include',
  })

  if (response.status === 401 && options.refreshOnUnauthorized !== false) {
    const refreshed = await refreshSessionOnce()
    if (refreshed) {
      return apiDownload(path, { refreshOnUnauthorized: false })
    }
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    throw new ApiError(response.status, parseError(body))
  }

  return response.blob()
}
