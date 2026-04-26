import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, useCallback } from 'react'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
  getStaggerDelay,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'

function AssessmentScreen({
  skills,
  currentSkill,
  currentSession,
  composer,
  onComposerChange,
  onSend,
  onSkipSkill,
  onSkillClick,
  loading,
  validationError,
  allSkippedWarning,
  onContinueToGap,
}) {
  const { duration, reduced } = useMotionPreference()
  const hasEnoughAnswers = (currentSession?.answerCount || 0) >= 2
  const messagesEndRef = useRef(null)
  const lastMessageIdRef = useRef(null)
  const inputRef = useRef(null)

  // Auto-focus input when AI finishes responding
  useEffect(() => {
    if (!loading && inputRef.current && !currentSession?.complete) {
      // Small timeout to ensure DOM is ready after loading state change
      setTimeout(() => {
        inputRef.current?.focus()
      }, 10)
    }
  }, [loading, currentSession?.complete])

  const handleType = useCallback(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'auto' })
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [currentSession?.displayMessages, loading])

  return (
    <section className="step-surface step-surface--full">
      <div className="assessment-layout">
        <aside className="panel-card queue-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Step 3</p>
              <h1 className="panel-title panel-title--small">Skill queue</h1>
            </div>
          </div>

          <motion.div className="skill-list" layout>
            {skills.map((skill, index) => {
              const isCurrent = currentSkill?.id === skill.id
              const isDone = skill.status === 'done' || skill.status === 'skipped'
              const statusClass = isCurrent ? 'current' : isDone ? 'done' : 'remaining'

              return (
                <motion.div
                  key={skill.id}
                  layout
                  className={`skill-item ${statusClass}${isDone ? ' skill-item--clickable' : ''}`}
                  onClick={() => isDone && onSkillClick?.(skill)}
                  title={isDone ? `Review ${skill.skill} transcript` : undefined}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: getStaggerDelay(index, 0.04, 10, reduced),
                    duration: duration.standard,
                    ease: EASING.enter,
                  }}
                  style={WILL_CHANGE}
                >
                  <div className="skill-item__row">
                    <span className="skill-item__name-wrap">
                      {isCurrent ? (
                        <motion.span
                          layoutId="active-skill-dot"
                          className="skill-item__pulse"
                          transition={reduced ? { duration: 0.01 } : EASING.gentle}
                          style={WILL_CHANGE}
                        />
                      ) : null}
                      <span className="skill-item__name">{skill.skill}</span>
                    </span>
                    {isDone ? (
                      <motion.span
                        className="skill-score-badge"
                        variants={VARIANTS.popIn}
                        initial="hidden"
                        animate="visible"
                        transition={reduced ? { duration: 0.01 } : EASING.spring}
                        style={WILL_CHANGE}
                      >
                        {skill.assessed_score ?? 0}/10
                      </motion.span>
                    ) : null}
                  </div>
                  <div className="skill-item__meta">{skill.priority}{isDone ? ' · click to review' : ''}</div>
                </motion.div>
              )
            })}
          </motion.div>

          {currentSkill ? (
            <div className="queue-action">
              <p className="queue-action__label">Current skill</p>
              <p className="queue-action__title">{currentSkill.skill}</p>
              <button type="button" className="btn btn-secondary btn-block" onClick={onSkipSkill}>
                Skip
              </button>
            </div>
          ) : null}
        </aside>

        <div className="panel-card chat-panel">
          {currentSkill ? (
            <div className="chat-column">
              <div className="chat-header">
                <div>
                  <p className="eyebrow">{currentSession?.complete ? 'Review' : 'Assessment'}</p>
                  <h2 className="panel-title panel-title--small">{currentSkill.skill}</h2>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  {currentSession?.complete ? (
                    <span className="review-badge">Completed · {currentSkill.assessed_score ?? 0}/10</span>
                  ) : null}
                </div>
              </div>

              <div className="chat-messages">
                <AnimatePresence initial={false}>
                  {(currentSession?.displayMessages || []).map((message) => (
                    <motion.div
                      key={message.id}
                      className={`chat-message ${message.role === 'user' ? 'user' : 'assistant'}`}
                      initial={{
                        opacity: 0,
                        x: message.role === 'user' ? 16 : -16,
                        scale: 0.97,
                      }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{
                        duration: message.role === 'user' ? duration.fast : duration.standard,
                        ease: EASING.enter,
                      }}
                      style={WILL_CHANGE}
                    >
                      <div className={`chat-bubble ${message.role === 'user' ? 'user' : 'assistant'}`}>
                        {message.role === 'assistant' ? (
                          <TypewriterText text={message.text} timestamp={message.timestamp} onType={handleType} />
                        ) : (
                          message.text
                        )}
                      </div>
                    </motion.div>
                  ))}

                  {loading ? (
                    <motion.div
                      key="typing-indicator"
                      className="chat-message assistant"
                      initial={{ opacity: 0, x: -16, scale: 0.97 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: duration.standard, ease: EASING.enter }}
                      style={WILL_CHANGE}
                    >
                      <div className="chat-bubble assistant">
                        <TypingIndicator />
                      </div>
                    </motion.div>
                  ) : null}
                  <div ref={messagesEndRef} />
                </AnimatePresence>
              </div>

              {validationError ? <div className="inline-error">{validationError}</div> : null}

              {currentSession?.complete ? (
                <div className="review-footer">
                  <p className="review-footer__text">This assessment is complete. Select another skill from the queue to continue.</p>
                </div>
              ) : (
                <form className="chat-input-bar" onSubmit={onSend}>
                <motion.textarea
                  ref={inputRef}
                  value={composer}
                  onChange={(event) => onComposerChange(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      if (composer.trim() && !loading) {
                        onSend(event)
                      }
                    }
                  }}
                  placeholder="Type your answer..."
                  disabled={loading}
                  rows={2}
                  animate={{ opacity: loading ? 0.65 : 1 }}
                  transition={{ duration: duration.instant }}
                  style={WILL_CHANGE}
                  className="form-textarea"
                />
                <motion.button
                  type="submit"
                  className="btn btn-primary"
                  disabled={!composer.trim() || loading}
                  whileHover={!composer.trim() || loading ? undefined : { scale: 1.04 }}
                  whileTap={!composer.trim() || loading ? undefined : { scale: 0.94 }}
                  transition={reduced ? { duration: 0.01 } : EASING.gentle}
                  style={WILL_CHANGE}
                >
                  Send ↑
                </motion.button>
              </form>
              )}
            </div>
          ) : (
            <div className="assessment-empty">
              <p className="eyebrow">Assessment</p>
              <h2 className="panel-title">Assessment complete</h2>
              <p className="empty-state-text">
                The interview queue is finished. Continue into gap analysis when ready.
              </p>
            </div>
          )}
        </div>

        <aside className="panel-card score-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Live scoring</p>
              <h2 className="panel-title panel-title--small">Current signal</h2>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {currentSkill && hasEnoughAnswers ? (
              <motion.div
                key="score-stack"
                className="score-stack"
                variants={VARIANTS.fadeIn}
                initial="hidden"
                animate="visible"
                exit="hidden"
                transition={{ duration: duration.slow, ease: EASING.enter }}
                style={WILL_CHANGE}
              >
                <div className="score-item">
                  <div className="score-label">Self-rated</div>
                  <ScoreDots value={currentSession?.selfRating || 0} />
                  <ScoreBar value={currentSession?.selfRating || 0} accent="primary" />
                  <div className="score-value">{currentSession?.selfRating || 0}/10</div>
                </div>

                <div className="score-item">
                  <div className="score-label">Assessed</div>
                  {currentSkill.status === 'done' || currentSkill.status === 'skipped' ? (
                    <>
                      <ScoreDots value={currentSkill.assessed_score || 0} accent="danger" />
                      <ScoreBar value={currentSkill.assessed_score || 0} accent="danger" />
                      <div className="score-value">{currentSkill.assessed_score || 0}/10</div>
                    </>
                  ) : (
                    <div className="score-locked">Revealed when the skill is complete.</div>
                  )}
                </div>

                <div className="score-item">
                  <div className="score-label">Flags</div>
                  {currentSkill.flags?.length ? (
                    <div className="flag-list">
                      {currentSkill.flags.map((flag, index) => (
                        <motion.span
                          key={flag}
                          className={`flag-badge ${flag}`}
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={
                            flag === 'overconfident'
                              ? { opacity: 1, scale: 1, x: [0, -4, 4, -4, 4, 0] }
                              : { opacity: 1, scale: 1 }
                          }
                          transition={
                            flag === 'overconfident'
                              ? { duration: 0.4, delay: 0.2 + index * 0.04 }
                              : {
                                  ...(reduced ? { duration: 0.01 } : EASING.spring),
                                  delay: getStaggerDelay(index, 0.04, 4, reduced),
                                }
                          }
                          style={WILL_CHANGE}
                        >
                          {formatFlag(flag)}
                        </motion.span>
                      ))}
                    </div>
                  ) : (
                    <div className="score-locked">Flags appear after scoring is finalized.</div>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="score-empty"
                className="empty-state empty-state--compact"
                variants={VARIANTS.fadeIn}
                initial="hidden"
                animate="visible"
                exit="hidden"
                transition={{ duration: duration.standard, ease: EASING.enter }}
                style={WILL_CHANGE}
              >
                <p className="empty-state-title">Waiting for more signal</p>
                <p className="empty-state-text">
                  Live scoring unlocks after at least two answers on the current skill.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {allSkippedWarning ? (
            <div className="warning-callout">
              <p>{allSkippedWarning}</p>
              <button type="button" className="btn btn-secondary btn-block" onClick={onContinueToGap}>
                Continue to Gap Analysis
              </button>
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  )
}

function ScoreDots({ value, accent = 'primary' }) {
  return (
    <div className={`score-dots score-dots--${accent}`}>
      {Array.from({ length: 10 }, (_, index) => (
        <span key={index} className={index < value ? 'filled' : ''} />
      ))}
    </div>
  )
}

function ScoreBar({ value, accent = 'primary' }) {
  const { duration } = useMotionPreference()

  return (
    <div className="score-bar">
      <div className="score-bar-track">
        <motion.div
          className={`score-bar-fill score-bar-fill--${accent}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: value / 10 }}
          transition={{ duration: duration.crawl, ease: EASING.enter }}
          style={{ ...WILL_CHANGE, originX: 0 }}
        />
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="typing-indicator" aria-label="AI is typing">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          animate={{ y: [0, -6, 0] }}
          transition={{
            duration: 0.5,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: index * 0.12,
          }}
          style={WILL_CHANGE}
        />
      ))}
    </div>
  )
}

function formatFlag(flag) {
  return String(flag || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function TypewriterText({ text, timestamp, onType }) {
  const [shouldAnimate] = useState(() => Date.now() - new Date(timestamp || Date.now()).getTime() < 2000)
  const [displayedText, setDisplayedText] = useState(shouldAnimate ? '' : text)

  useEffect(() => {
    if (!shouldAnimate) return

    let index = 0
    const timer = window.setInterval(() => {
      index += 2
      if (index >= text.length) {
        setDisplayedText(text)
        window.clearInterval(timer)
      } else {
        setDisplayedText(text.slice(0, index))
      }
      onType?.()
    }, 15)

    return () => window.clearInterval(timer)
  }, [text, shouldAnimate, onType])

  return <>{displayedText}</>
}

export default AssessmentScreen
