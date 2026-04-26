import { useEffect, useMemo, useState } from 'react'
import { MotionContext } from './motion-context.js'
import { DURATION, getReducedDurations } from './motion.js'

export function MotionProvider({ children }) {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return undefined
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      setReduced(mediaQuery.matches)
    }

    update()

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', update)
      return () => mediaQuery.removeEventListener('change', update)
    }

    mediaQuery.addListener(update)
    return () => mediaQuery.removeListener(update)
  }, [])

  const value = useMemo(
    () => ({
      reduced,
      duration: reduced ? getReducedDurations() : DURATION,
    }),
    [reduced],
  )

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
}
