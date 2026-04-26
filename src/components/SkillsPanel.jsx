import { motion } from 'framer-motion'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
  getStaggerDelay,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'

function SkillsPanel({ skills, candidateClaims, onStartAssessment }) {
  const { duration, reduced } = useMotionPreference()
  const criticalCount = skills.filter((skill) => skill.priority === 'critical').length

  return (
    <section className="step-surface step-surface--skills">
      <div className="skills-grid">
        <div className="panel-card table-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Step 2</p>
              <h1 className="panel-title">Extracted skill matrix</h1>
              <p className="section-subtitle">{skills.length} skills captured</p>
            </div>
          </div>

          {skills.length ? (
            <div className="table-shell">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Skill</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Candidate Claims?</th>
                  </tr>
                </thead>
                <tbody>
                  {skills.map((skill, index) => {
                    const rowDelay = getStaggerDelay(index, 0.04, 10, reduced)

                    return (
                      <motion.tr
                        key={skill.id}
                        className={skill.priority}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: rowDelay,
                          duration: duration.standard,
                          ease: EASING.enter,
                        }}
                        style={WILL_CHANGE}
                      >
                        <td>
                          <div className="table-skill">
                            <span className="table-skill-name">{skill.skill}</span>
                          </div>
                        </td>
                        <td className="capitalize">{skill.category}</td>
                        <td>
                          <motion.span
                            className={`badge badge--${skill.priority}`}
                            variants={VARIANTS.popIn}
                            initial="hidden"
                            animate="visible"
                            transition={{
                              ...(reduced ? { duration: 0.01 } : EASING.spring),
                              delay: reduced ? 0 : rowDelay + 0.02,
                            }}
                            style={WILL_CHANGE}
                          >
                            {skill.priority}
                          </motion.span>
                        </td>
                        <td>
                          <motion.span
                            className={`chip ${skill.candidate_claims ? 'claimed' : 'unclaimed'}`}
                            variants={VARIANTS.popIn}
                            initial="hidden"
                            animate="visible"
                            transition={{
                              ...(reduced ? { duration: 0.01 } : EASING.spring),
                              delay: reduced ? 0 : rowDelay + 0.04,
                            }}
                            style={WILL_CHANGE}
                          >
                            {skill.candidate_claims ? 'Claimed ✓' : 'Not claimed'}
                          </motion.span>
                        </td>
                      </motion.tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">!</div>
              <p className="empty-state-title">No skills extracted</p>
              <p className="empty-state-text">
                Check the JD formatting and try extracting again.
              </p>
            </div>
          )}
        </div>

        <div className="panel-card summary-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Candidate strengths</p>
              <h2 className="panel-title panel-title--small">Resume claims</h2>
              <p className="section-subtitle">{candidateClaims.length} claims captured</p>
            </div>
          </div>

          {candidateClaims.length ? (
            <div className="claims-list">
              {candidateClaims.map((claim, index) => (
                <motion.div
                  className="claim-card"
                  key={`${claim.skill}-${index}`}
                  variants={VARIANTS.fadeUp}
                  initial="hidden"
                  animate="visible"
                  transition={{
                    delay: getStaggerDelay(index, 0.05, 10, reduced),
                    duration: duration.standard,
                    ease: EASING.enter,
                  }}
                  style={WILL_CHANGE}
                >
                  <div className="claim-row">
                    <span className="claim-name">{claim.skill}</span>
                    <motion.span
                      className={`chip chip--level-${claim.self_rated_level || 'beginner'}`}
                      variants={VARIANTS.popIn}
                      initial="hidden"
                      animate="visible"
                      transition={{
                        ...(reduced ? { duration: 0.01 } : EASING.spring),
                        delay: getStaggerDelay(index, 0.05, 10, reduced) + (reduced ? 0 : 0.02),
                      }}
                      style={WILL_CHANGE}
                    >
                      {claim.self_rated_level || 'Beginner'}
                    </motion.span>
                  </div>
                  <p className="claim-evidence">{claim.evidence}</p>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="empty-state empty-state--compact">
              <p className="empty-state-title">No resume claims mapped yet</p>
              <p className="empty-state-text">
                Extracted strengths will appear here after setup runs.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="panel-footer panel-footer--edge">
        <motion.button
          type="button"
          className="btn btn-primary"
          disabled={!criticalCount}
          onClick={onStartAssessment}
          whileHover={!criticalCount ? undefined : { scale: 1.04 }}
          whileTap={!criticalCount ? undefined : { scale: 0.94 }}
          transition={reduced ? { duration: 0.01 } : EASING.gentle}
          style={WILL_CHANGE}
        >
          Start Assessment →
        </motion.button>
      </div>
    </section>
  )
}

export default SkillsPanel
