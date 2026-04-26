import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { getClaimedScore } from '../lib/skillProbe'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
  getStaggerDelay,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

function ResultsDashboard({ skills, gapAnalysis, onGeneratePlan, planDisabled }) {
  const { duration, reduced } = useMotionPreference()
  const assessedSkills = skills.filter((skill) => typeof skill.assessed_score === 'number')

  const totalAssessed = assessedSkills.length
  const avgAssessed = totalAssessed ? assessedSkills.reduce((sum, s) => sum + s.assessed_score, 0) / totalAssessed : 0
  const avgClaimed = totalAssessed ? assessedSkills.reduce((sum, s) => sum + getClaimedScore(s), 0) / totalAssessed : 0
  const blockingGaps = gapAnalysis.rows?.filter((r) => r.severity === 'blocking').length || 0

  const barOptions = useMemo(
    () => ({
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: reduced ? 10 : 800,
        easing: 'easeOutQuart',
      },
      scales: {
        x: {
          min: 0,
          max: 10,
          grid: {
            color: 'rgba(107, 114, 128, 0.1)',
            drawBorder: false,
          },
          ticks: {
            stepSize: 2,
            color: '#6B7280',
            font: { size: 11, family: 'Inter' },
          },
        },
        y: {
          grid: {
            display: false,
          },
          ticks: {
            color: '#111827',
            font: { size: 12, family: 'Inter', weight: '500' },
          },
        },
      },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          labels: {
            color: '#111827',
            usePointStyle: true,
            boxWidth: 8,
            boxHeight: 8,
            font: { size: 12, family: 'Inter', weight: '500' },
            padding: 20,
          },
        },
        tooltip: {
          backgroundColor: '#111827',
          padding: 12,
          titleFont: { size: 13, family: 'Inter', weight: '600' },
          bodyFont: { size: 12, family: 'Inter' },
          cornerRadius: 8,
          displayColors: true,
        },
      },
      barPercentage: 0.7,
      categoryPercentage: 0.85,
    }),
    [reduced],
  )

  return (
    <section className="step-surface step-surface--full">
      <div className="gap-dashboard">
        <div className="gap-stats-row">
          <div className="gap-stat-card">
            <span className="gap-stat-label">Assessed Skills</span>
            <span className="gap-stat-value">{totalAssessed}</span>
            <span className="gap-stat-meta">Out of {skills.length} claimed</span>
          </div>
          <div className="gap-stat-card">
            <span className="gap-stat-label">Avg. Claimed</span>
            <span className="gap-stat-value">{avgClaimed.toFixed(1)}</span>
            <span className="gap-stat-meta">Self-reported readiness</span>
          </div>
          <div className="gap-stat-card">
            <span className="gap-stat-label">Avg. Assessed</span>
            <span className="gap-stat-value">{avgAssessed.toFixed(1)}</span>
            <span className="gap-stat-meta">Actual demonstrated readiness</span>
          </div>
          <div className="gap-stat-card gap-stat-card--danger">
            <span className="gap-stat-label">Blocking Gaps</span>
            <span className="gap-stat-value">{blockingGaps}</span>
            <span className="gap-stat-meta">Critical areas to address</span>
          </div>
        </div>

        <div className="gap-layout">
          <div className="panel-card gap-chart-card">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Step 4</p>
                <h1 className="panel-title">Gap Analysis</h1>
              </div>
            </div>

            <div className="chart-container">
            <AnimatePresence mode="wait" initial={false}>
              {gapAnalysis.status === 'loading' ? (
                <motion.div
                  key="chart-skeleton"
                  className="skeleton-circle"
                  variants={VARIANTS.fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  transition={{ duration: duration.standard }}
                  style={WILL_CHANGE}
                />
              ) : gapAnalysis.status === 'success' && assessedSkills.length ? (
                <motion.div
                  key="chart"
                  className="chart-wrapper"
                  variants={VARIANTS.fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  transition={{ duration: duration.standard, ease: EASING.enter }}
                  style={WILL_CHANGE}
                >
                  <BarChartReveal
                    key={assessedSkills.map((skill) => skill.id).join('|')}
                    assessedSkills={assessedSkills}
                    barOptions={barOptions}
                    reduced={reduced}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="chart-empty"
                  className="empty-state"
                  variants={VARIANTS.fadeIn}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  transition={{ duration: duration.standard }}
                  style={WILL_CHANGE}
                >
                  <p className="empty-state-title">No chart data yet</p>
                  <p className="empty-state-text">
                    Complete the assessment to compare claimed and assessed skill profiles.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="panel-card gap-table-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Assessment gaps</p>
              <h2 className="panel-title panel-title--small">Readiness by skill</h2>
            </div>
          </div>

          {gapAnalysis.status === 'error' ? (
            <div className="empty-state empty-state--compact">
              <p className="empty-state-title">Gap analysis failed</p>
              <p className="empty-state-text">{gapAnalysis.error}</p>
            </div>
          ) : null}

          {gapAnalysis.status === 'success' ? (
            <>
              <div className="table-shell table-shell--grow">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Skill</th>
                      <th>Claimed</th>
                      <th>Assessed</th>
                      <th>Gap</th>
                      <th>Severity</th>
                      <th>Realistic to fix?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gapAnalysis.rows.length ? (
                      gapAnalysis.rows.map((row, index) => {
                        const rowDelay = getStaggerDelay(index, 0.04, 10, reduced)

                        return (
                          <motion.tr
                            key={row.skill}
                            className={row.severity === 'blocking' ? 'data-row--blocking' : ''}
                            initial={{ opacity: 0, x: -12 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              delay: rowDelay,
                              duration: duration.standard,
                              ease: EASING.enter,
                            }}
                            style={WILL_CHANGE}
                          >
                            <td>{row.skill}</td>
                            <td>{row.claimed_score}/10</td>
                            <td>{row.assessed_score}/10</td>
                            <td>{row.gap.toFixed(1)}</td>
                            <td>
                              <motion.span
                                className={`badge badge--${row.severity}`}
                                variants={VARIANTS.popIn}
                                initial="hidden"
                                animate="visible"
                                transition={{
                                  ...(reduced ? { duration: 0.01 } : EASING.spring),
                                  delay: reduced ? 0 : rowDelay + 0.02,
                                }}
                                style={WILL_CHANGE}
                              >
                                {row.severity}
                              </motion.span>
                            </td>
                            <td>
                              <motion.span
                                className={`badge badge--fix-${row.realistic_to_fix}`}
                                variants={VARIANTS.popIn}
                                initial="hidden"
                                animate="visible"
                                transition={{
                                  ...(reduced ? { duration: 0.01 } : EASING.spring),
                                  delay: reduced ? 0 : rowDelay + 0.04,
                                }}
                                style={WILL_CHANGE}
                              >
                                {fixLabel(row.realistic_to_fix)}
                              </motion.span>
                            </td>
                          </motion.tr>
                        )
                      })
                    ) : (
                      <tr>
                        <td colSpan={6}>
                          <div className="empty-state empty-state--compact">
                            <p className="empty-state-title">No gaps to show</p>
                            <p className="empty-state-text">
                              Try running the assessment again if this looks off.
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="panel-footer panel-footer--right">
                <motion.button
                  type="button"
                  className="btn btn-primary"
                  disabled={planDisabled}
                  onClick={onGeneratePlan}
                  animate={
                    planDisabled
                      ? {}
                      : {
                          boxShadow: [
                            '0 0 0 0 rgba(37, 99, 235, 0)',
                            '0 0 0 8px rgba(37, 99, 235, 0.15)',
                            '0 0 0 0 rgba(37, 99, 235, 0)',
                          ],
                        }
                  }
                  transition={
                    planDisabled
                      ? undefined
                      : {
                          duration: reduced ? 0.01 : 1.8,
                          repeat: reduced ? 0 : 2,
                          delay: reduced ? 0 : 1.0,
                        }
                  }
                  whileHover={planDisabled ? undefined : { scale: 1.04 }}
                  whileTap={planDisabled ? undefined : { scale: 0.94 }}
                  style={WILL_CHANGE}
                >
                  Generate Learning Plan →
                </motion.button>
              </div>
            </>
          ) : gapAnalysis.status === 'loading' ? (
            <GapAnalysisSkeleton />
          ) : (
            <div className="empty-state empty-state--compact">
              <p className="empty-state-title">Gap analysis pending</p>
              <p className="empty-state-text">
                Assessment results will appear here once analysis finishes.
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
    </section>
  )
}

function BarChartReveal({ assessedSkills, barOptions, reduced }) {
  const [showAssessed, setShowAssessed] = useState(false)

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setShowAssessed(true)
    }, reduced ? 10 : 500)

    return () => window.clearTimeout(timeout)
  }, [reduced])

  const barData = useMemo(
    () => ({
      labels: assessedSkills.map((skill) => skill.skill),
      datasets: [
        {
          label: 'Claimed',
          data: assessedSkills.map((skill) => getClaimedScore(skill)),
          backgroundColor: 'rgba(219, 234, 254, 0.65)',
          borderColor: '#60A5FA',
          borderWidth: 1,
          borderRadius: 4,
          hoverBackgroundColor: 'rgba(191, 219, 254, 0.8)',
        },
        ...(showAssessed
          ? [
              {
                label: 'Assessed',
                data: assessedSkills.map((skill) => skill.assessed_score),
                backgroundColor: 'rgba(59, 130, 246, 0.85)',
                borderColor: '#2563EB',
                borderWidth: 1,
                borderRadius: 4,
                hoverBackgroundColor: '#2563EB',
              },
            ]
          : []),
      ],
    }),
    [assessedSkills, showAssessed],
  )

  return <Bar data={barData} options={barOptions} />
}

function GapAnalysisSkeleton() {
  return (
    <div className="gap-skeleton-stack">
      <div className="skeleton-row skeleton-row--long" />
      <div className="skeleton-row skeleton-row--medium" />
      <div className="skeleton-row skeleton-row--short" />
    </div>
  )
}

function fixLabel(value) {
  if (value === 'yes') {
    return 'Yes'
  }

  if (value === 'stretch') {
    return 'Stretch'
  }

  return 'No'
}

export default ResultsDashboard
