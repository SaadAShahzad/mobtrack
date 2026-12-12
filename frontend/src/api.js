import { useCallback, useEffect, useState } from 'react'

const BASE = '/api'

export const getToken = () => localStorage.getItem('mt_token')

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && path !== '/auth/login') {
    localStorage.removeItem('mt_token')
    localStorage.removeItem('mt_user')
    window.location.href = '/'
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.detail || `Request failed (${res.status})`)
  return data
}

// Send a file (photo or video) to the backend. Same as api(), but the body is a form, not JSON.
export async function upload(path, file) {
  const form = new FormData()
  form.append('file', file)
  const res = await fetch(BASE + path, { method: 'POST', headers: { Authorization: `Bearer ${getToken()}` }, body: form })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.detail || `Upload failed (${res.status})`)
  return data
}

// Fetch on mount and refresh every `every` ms (the drones report about every 8 s).
export function useApi(path, every = 8000) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    api(path).then((d) => { setData(d); setError('') }).catch((e) => setError(e.message))
  }, [path])
  useEffect(() => {
    load()
    if (!every) return
    const t = setInterval(load, every)
    return () => clearInterval(t)
  }, [load, every])
  return { data, error, reload: load }
}
