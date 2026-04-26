import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
  getStaggerDelay,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'
import { skillsOverlap } from '../lib/skillProbe.js'

function LearningPlanView({
  status,
  error,
  learningPlan,
  gapAnalysis,
  filter,
  onFilterChange,
  onExport,
  exporting,
}) {
  const { duration, reduced } = useMotionPreference()
  const quickWins = gapAnalysis.quickWins
  const blockingSkills = gapAnalysis.rows
    .filter((row) => row.severity === 'blocking')
    .map((row) => row.skill)

  const cards = learningPlan.plan.filter((item) => {
    if (filter === 'blocking') {
      return blockingSkills.some((skill) => skillsOverlap(skill, item.skill))
    }

    if (filter === 'quick-wins') {
      return quickWins.some((skill) => skillsOverlap(skill, item.skill))
    }

    return true
  })

  const sortedCards =
    filter === 'by-week'
      ? [...cards].sort((left, right) => parseWeek(left.week_range) - parseWeek(right.week_range))
      : cards

  return (
    <section className="step-surface step-surface--full">
      <div className="plan-layout">
        <aside className="panel-card plan-sidebar">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Step 5</p>
              <h1 className="panel-title panel-title--small">Learning Plan</h1>
            </div>
          </div>

          <div className="metric-stack">
            <MetricBlock label="Total hours" value={learningPlan.total_estimated_hours} />
            <MetricBlock
              label="Gaps addressed"
              value={new Set(learningPlan.plan.map((item) => item.skill)).size}
            />
            <MetricBlock label="Quick wins" value={gapAnalysis.quickWins.length} tone="success" />
            <MetricBlock
              label="Blocking gaps"
              value={gapAnalysis.rows.filter((row) => row.severity === 'blocking').length}
              tone="danger"
            />
          </div>

          <div className="filter-stack">
            {[
              ['all', 'All'],
              ['blocking', 'Blocking'],
              ['quick-wins', 'Quick Wins'],
              ['by-week', 'By Week'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`filter-button ${filter === value ? 'active' : ''}`}
                onClick={() => onFilterChange(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="plan-sidebar__footer">
            <button type="button" className="btn btn-secondary btn-block" onClick={onExport} disabled={exporting}>
              {exporting ? 'Exporting PDF...' : 'Export PDF'}
            </button>
          </div>
        </aside>

        <div className="panel-card timeline-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Week timeline</p>
              <h2 className="panel-title panel-title--small">Roadmap</h2>
            </div>
          </div>

          <div className="timeline-scroll">
            {status === 'error' ? (
              <div className="empty-state">
                <p className="empty-state-title">Learning plan failed</p>
                <p className="empty-state-text">{error}</p>
              </div>
            ) : status === 'loading' ? (
              <LearningPlanSkeleton />
            ) : sortedCards.length ? (
              <AnimatePresence>
                {sortedCards.map((item, index) => {
                  const cardDelay = getStaggerDelay(index, 0.06, 6, reduced)

                  return (
                    <motion.article
                      key={`${item.week_range}-${item.skill}`}
                      className="week-card"
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{
                        delay: cardDelay,
                        duration: duration.standard,
                        ease: EASING.enter,
                      }}
                      style={WILL_CHANGE}
                    >
                      <div className="week-card-header">
                        <div>
                          <p className="week-card-title">
                            Week {item.week_range} · {item.skill}
                          </p>
                          <p className="week-card-goal">Goal: {item.goal}</p>
                        </div>
                      </div>

                      <div className="week-resource-list">
                        {item.resources.map((resource, resourceIndex) => (
                          <motion.div
                            key={`${resource.title}-${resourceIndex}`}
                            className="week-resource"
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              delay: cardDelay + getStaggerDelay(resourceIndex, 0.06, 6, reduced),
                              duration: duration.standard,
                              ease: EASING.enter,
                            }}
                            style={WILL_CHANGE}
                          >
                            <div className="week-resource-topline">
                              <span className="week-resource-title">{resource.title}</span>
                              <span className="week-resource-hours">[{resource.estimated_hours} hrs]</span>
                            </div>
                            <div className="week-resource-meta">
                              Type: {resource.type} · Why: {resource.why_this}
                            </div>
                            <a
                              className="week-resource-link"
                              href={resource.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Open Resource ↗
                            </a>
                          </motion.div>
                        ))}
                      </div>

                      <div className="week-milestone">
                        <div>✓ Milestone: {item.milestone}</div>
                        <div>→ Unlocks: {item.connects_to.join(', ') || 'Next practice block'}</div>
                      </div>
                    </motion.article>
                  )
                })}
              </AnimatePresence>
            ) : (
              <div className="empty-state">
                <p className="empty-state-title">No cards match this filter</p>
                <p className="empty-state-text">
                  Try a different filter to see more of the plan.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function MetricBlock({ label, value, tone = 'default' }) {
  const { duration } = useMotionPreference()

  return (
    <motion.div
      className={`metric-block metric-block--${tone}`}
      variants={VARIANTS.scaleIn}
      initial="hidden"
      animate="visible"
      transition={{ duration: duration.standard, ease: EASING.enter }}
      style={WILL_CHANGE}
    >
      <div className="metric-block__label">{label}</div>
      <div className="metric-block__value">
        <AnimatedNumber target={Number(value || 0)} />
      </div>
    </motion.div>
  )
}

function AnimatedNumber({ target }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    let current = 0
    const safeTarget = Number.isFinite(target) ? target : 0
    const step = safeTarget / 40 || 1

    const timer = window.setInterval(() => {
      current += step
      if (current >= safeTarget) {
        setDisplay(safeTarget)
        window.clearInterval(timer)
      } else {
        setDisplay(Math.floor(current))
      }
    }, 20)

    return () => window.clearInterval(timer)
  }, [target])

  return <span>{display}</span>
}

function LearningPlanSkeleton() {
  return (
    <div className="timeline-skeleton">
      <div className="skeleton-card">
        <div className="skeleton-row skeleton-row--medium" />
        <div className="skeleton-row skeleton-row--long" />
        <div className="skeleton-row skeleton-row--short" />
      </div>
      <div className="skeleton-card">
        <div className="skeleton-row skeleton-row--medium" />
        <div className="skeleton-row skeleton-row--long" />
        <div className="skeleton-row skeleton-row--medium" />
      </div>
    </div>
  )
}

function parseWeek(value) {
  const match = String(value || '').match(/\d+/)
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER
}

export default LearningPlanView
