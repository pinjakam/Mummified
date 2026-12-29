import { useEffect, useState } from 'react'
import { wakeLockSupported } from '../lib/alerts'

export function useWakeLock(enabled: boolean): { active: boolean; supported: boolean; error: string | null } {
  const supported = wakeLockSupported()
  const [active, setActive] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !supported) {
      return
    }

    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const request = async () => {
      try {
        sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) {
          await sentinel.release()
          return
        }
        setActive(true)
        setError(null)
        sentinel.addEventListener('release', () => setActive(false))
      } catch (err) {
        setActive(false)
        setError(err instanceof Error ? err.message : 'Wake lock unavailable')
      }
    }

    void request()

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void request()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      void sentinel?.release()
      setActive(false)
    }
  }, [enabled, supported])

  return { active: enabled && supported && active, supported, error }
}
