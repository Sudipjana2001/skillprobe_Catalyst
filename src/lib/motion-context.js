import { createContext, useContext } from 'react'
import { DURATION } from './motion.js'

export const MotionContext = createContext({
  reduced: false,
  duration: DURATION,
})

export function useMotionPreference() {
  return useContext(MotionContext)
}
