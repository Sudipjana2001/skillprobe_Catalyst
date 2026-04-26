export const DURATION = {
  instant: 0.1,
  fast: 0.18,
  standard: 0.28,
  slow: 0.42,
  crawl: 0.8,
}

export const EASING = {
  enter: [0.0, 0.0, 0.2, 1.0],
  exit: [0.4, 0.0, 1.0, 1.0],
  spring: { type: 'spring', stiffness: 400, damping: 30 },
  gentle: { type: 'spring', stiffness: 200, damping: 25 },
}

export const VARIANTS = {
  fadeUp: {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0 },
  },
  fadeIn: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  },
  slideInLeft: {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 },
  },
  slideInRight: {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0 },
  },
  scaleIn: {
    hidden: { opacity: 0, scale: 0.95 },
    visible: { opacity: 1, scale: 1 },
  },
  popIn: {
    hidden: { opacity: 0, scale: 0.8 },
    visible: { opacity: 1, scale: 1 },
  },
}

export const WILL_CHANGE = {
  willChange: 'transform, opacity',
}

export function getReducedDurations() {
  return Object.fromEntries(Object.keys(DURATION).map((key) => [key, 0.01]))
}

export function getStaggerDelay(index, step = 0.04, cap = 10, reduced = false) {
  if (reduced) {
    return 0
  }

  return Math.min(index, cap) * step
}

export function getStepTransition(direction = 1, reduced = false) {
  const distance = reduced ? 0 : 24 * direction
  const duration = reduced ? 0.01 : DURATION.slow

  return {
    initial: { opacity: 0, x: distance },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -distance },
    transition: {
      duration,
      ease: direction > 0 ? EASING.enter : EASING.exit,
    },
  }
}
