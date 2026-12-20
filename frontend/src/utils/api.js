const STORAGE_KEY = 'minibpe_api_base_url'

export function getDefaultApiBase() {
  return import.meta.env.DEV ? '/api' : 'http://127.0.0.1:8000'
}

export function getApiBase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && saved.trim()) {
      return saved.trim().replace(/\/+$/, '')
    }
  } catch {
    // Ignore storage errors
  }
  return getDefaultApiBase()
}

export function setApiBase(url) {
  try {
    const cleaned = url.trim().replace(/\/+$/, '')
    if (!cleaned || cleaned === getDefaultApiBase()) {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, cleaned)
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, isNetworkError = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isNetworkError = isNetworkError
  }
}

async function request(path, options = {}) {
  const base = getApiBase()
  const url = `${base}${path}`

  let response
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    })
  } catch {
    throw new ApiError(
      `Cannot reach MiniBPE API at ${base}. Make sure FastAPI is running on http://127.0.0.1:8000.`,
      0,
      true,
    )
  }

  let data
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      data = await response.json()
    } catch {
      data = null
    }
  } else {
    try {
      const text = await response.text()
      data = text ? { detail: text } : null
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    const message =
      (data && (data.detail || data.message)) ||
      `Request failed with status ${response.status}`
    throw new ApiError(message, response.status, false)
  }

  return data
}

export const api = {
  health: () => request('/'),
  train: (text) =>
    request('/train', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  load: () =>
    request('/load', {
      method: 'POST',
    }),
  encode: (text) =>
    request('/encode', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  decode: (ids) =>
    request('/decode', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  getVocab: () => request('/vocab'),
  getMerges: () => request('/merges'),
}
