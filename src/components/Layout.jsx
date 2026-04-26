import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'

const STEP_ICONS = {
  setup: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Zm8.2 4.5-.96-.56.1-1.1a1 1 0 0 0-.67-1.02l-1.03-.35-.43-1.03a1 1 0 0 0-1-.61l-1.1.12-.64-.94a1 1 0 0 0-1.12-.38L12 6l-.98-.35a1 1 0 0 0-1.13.38l-.63.94-1.1-.12a1 1 0 0 0-1 .61L6.7 8.49l-1.03.35A1 1 0 0 0 5 9.86l.1 1.08-.96.58a1 1 0 0 0-.39 1.22l.41.98-.4.98a1 1 0 0 0 .39 1.22l.96.58-.1 1.08a1 1 0 0 0 .67 1.02l1.03.35.43 1.03a1 1 0 0 0 1 .61l1.1-.12.63.94a1 1 0 0 0 1.13.38L12 18l.98.35a1 1 0 0 0 1.12-.38l.64-.94 1.1.12a1 1 0 0 0 1-.61l.43-1.03 1.03-.35a1 1 0 0 0 .67-1.02l-.1-1.08.96-.58a1 1 0 0 0 .39-1.22l-.41-.98.41-.98a1 1 0 0 0-.39-1.22Z" />
    </svg>
  ),
  skills: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 4h12a2 2 0 0 1 2 2v12.5A1.5 1.5 0 0 1 18.5 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2.25 4.25h7.5v-1.5h-7.5v1.5Zm0 4h7.5v-1.5h-7.5v1.5Zm0 4h5v-1.5h-5v1.5Z" />
    </svg>
  ),
  assessment: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H13l-3.87 3.32c-.65.56-1.63.1-1.63-.76V16h-1A2.5 2.5 0 0 1 4 13.5v-7A2.5 2.5 0 0 1 6.5 4Zm1.25 5.25h8.5v-1.5h-8.5v1.5Zm0 3.5h5.25v-1.5H7.75v1.5Z" />
    </svg>
  ),
  gap: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3 3 8v8l9 5 9-5V8l-9-5Zm0 1.72 6.78 3.76L12 12.24 5.22 8.48 12 4.72Zm-7.5 5.05 6.75 3.75v5.76L4.5 15.52V9.77Zm8.25 9.51v-5.76L19.5 9.77v5.75l-6.75 3.76Z" />
    </svg>
  ),
  plan: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3.5a1 1 0 0 1 1 1V5h8v-.5a1 1 0 1 1 2 0V5h1a2 2 0 0 1 2 2v11.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5V7a2 2 0 0 1 2-2h1v-.5a1 1 0 0 1 1-1Zm12 7H5v8a.5.5 0 0 0 .5.5h13a.5.5 0 0 0 .5-.5v-8ZM8 14h3v-2H8v2Zm5 0h3v-2h-3v2Z" />
    </svg>
  ),
}

export function AppShell({ topbar, sidebar, overlay, toast, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="app-shell">
      {/* Clone topbar with the hamburger toggle injected */}
      {topbar
        ? React.cloneElement(topbar, { onMenuToggle: () => setSidebarOpen((o) => !o) })
        : topbar}
      <div className="body-row">
        {/* Overlay backdrop for mobile */}
        {sidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
        {/* Clone sidebar with open state */}
        {sidebar
          ? React.cloneElement(sidebar, {
              isOpen: sidebarOpen,
              onClose: () => setSidebarOpen(false),
            })
          : sidebar}
        <main className="main-panel">
          <div className="main-panel-viewport">{children}</div>
          {overlay}
          {toast}
        </main>
      </div>
    </div>
  )
}

export function Topbar({
  assessedCount,
  totalSkills,
  candidateName,
  roleBadge,
  onMenuToggle,
}) {
  const { duration } = useMotionPreference()
  const safeTotal = Math.max(totalSkills, 0)
  const percent = safeTotal ? Math.round((assessedCount / safeTotal) * 100) : 0

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="hamburger-btn"
          onClick={onMenuToggle}
          aria-label="Toggle navigation"
        >
          <span /><span /><span />
        </button>
        <div className="topbar-brand">SkillProbe</div>
      </div>

      <div className="topbar-progress">
        <div className="topbar-progress-meta">
          <span>{percent}% complete</span>
          <span>
            {assessedCount} of {safeTotal} skills assessed
          </span>
        </div>
        <div className="topbar-progress-bar">
          <motion.div
            className="topbar-progress-fill"
            initial={false}
            animate={{ scaleX: percent / 100 }}
            transition={{ duration: duration.crawl, ease: EASING.enter }}
            style={{ ...WILL_CHANGE, originX: 0 }}
          />
        </div>
      </div>

      <div className="topbar-status">
        <span className="status-badge status-badge--name topbar-name-badge">{candidateName}</span>
        <span className="status-badge status-badge--role">{roleBadge}</span>
      </div>
    </header>
  )
}

export function Sidebar({ steps, onStepClick, isOpen, onClose }) {
  const { reduced } = useMotionPreference()

  return (
    <aside className={`sidebar${isOpen ? ' sidebar--open' : ''}`}>
      <div className="sidebar-section">
        <div className="sidebar-header-row">
          <p className="sidebar-heading">Workflow</p>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>
        <div className="step-list">
          {steps.map((step) => (
            <button
              key={step.id}
              type="button"
              className={`step-nav-item ${step.status}`}
              onClick={() => { onStepClick(step.id); onClose?.() }}
              disabled={step.status === 'locked'}
            >
              {step.status === 'active' ? (
                <motion.div
                  layoutId="active-indicator"
                  className="step-active-indicator"
                  transition={reduced ? { duration: 0.01 } : EASING.gentle}
                  style={WILL_CHANGE}
                />
              ) : null}
              <span className="step-icon">{STEP_ICONS[step.id]}</span>
              <span className="step-label">{step.label}</span>
              <StepStatusPill step={step} />
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}

export function LoadingOverlay({ message }) {
  const { duration } = useMotionPreference()

  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          key="loading-overlay"
          className="loading-overlay"
          role="status"
          aria-live="polite"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={VARIANTS.fadeIn}
          transition={{ duration: duration.standard, ease: EASING.enter }}
          style={WILL_CHANGE}
        >
          <div className="spinner" />
          <p className="loading-text">{message}</p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

export function ToastNotice({ toast, onClose, onRetry }) {
  const { duration } = useMotionPreference()

  useEffect(() => {
    if (!toast) {
      return undefined
    }

    const timeout = window.setTimeout(() => {
      onClose()
    }, 4000)

    return () => window.clearTimeout(timeout)
  }, [onClose, toast])

  return (
    <AnimatePresence>
      {toast ? (
        <motion.div
          key={`${toast.title}-${toast.message}`}
          className={`toast-notice toast-notice--${toast.tone || 'default'}`}
          role="alert"
          initial={{ opacity: 0, x: 64, y: 0 }}
          animate={{ opacity: 1, x: 0, y: 0 }}
          exit={{ opacity: 0, x: 64, y: 0 }}
          transition={{ duration: duration.standard, ease: EASING.enter }}
          style={WILL_CHANGE}
        >
          <div className="toast-copy">
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
          </div>
          <div className="toast-actions">
            {toast.retryable ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>
                Retry
              </button>
            ) : null}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Dismiss
            </button>
          </div>
          <motion.div
            className="toast-progress"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: 4, ease: 'linear' }}
            style={{ ...WILL_CHANGE, originX: 0 }}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

function StepStatusPill({ step }) {
  const { reduced } = useMotionPreference()

  return (
    <span className={`step-status-pill ${step.status}`}>
      {step.status === 'complete' ? (
        <motion.svg viewBox="0 0 24 24" aria-hidden="true" className="step-checkmark">
          <motion.path
            d="M4 12 L9 17 L20 6"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduced ? 0.01 : 0.4, ease: EASING.enter }}
            style={WILL_CHANGE}
          />
        </motion.svg>
      ) : step.status === 'active' ? (
        '●'
      ) : (
        '•'
      )}
    </span>
  )
}
