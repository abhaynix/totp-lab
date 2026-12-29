import { useCallback, useEffect, useState } from 'react'
import { api } from './api.js'

const RETRY_MS = 4000

/** Fetches the live code and refetches when its 30 second step ends. */
export function useTotp(secret) {
  const [state, setState] = useState({ secret: '', data: null, deadline: 0, error: '' })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  useEffect(() => {
    if (!secret) return undefined
    let cancelled = false
    let timer

    async function load() {
      try {
        const data = await api.current(secret)
        if (cancelled) return
        const left = (data.period - (data.server_time % data.period)) * 1000
        setState({ secret, data, deadline: performance.now() + left, error: '' })
        timer = setTimeout(load, left + 150)
      } catch (error) {
        if (cancelled) return
        // A code that cannot be refreshed may be expired, so drop it.
        setState({ secret, data: null, deadline: 0, error: error.message })
        timer = setTimeout(load, RETRY_MS)
      }
    }

    // Timers are throttled in background tabs; resync as soon as the tab returns.
    function resync() {
      if (document.visibilityState !== 'visible') return
      clearTimeout(timer)
      load()
    }

    load()
    document.addEventListener('visibilitychange', resync)
    return () => {
      cancelled = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', resync)
    }
  }, [secret, attempt])

  const fresh = state.secret === secret
  return {
    data: fresh ? state.data : null,
    deadline: fresh ? state.deadline : 0,
    error: fresh ? state.error : '',
    retry,
  }
}
