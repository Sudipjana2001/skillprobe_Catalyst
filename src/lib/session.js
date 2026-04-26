/**
 * session.js — State factory functions and the SkillSession utility class.
 *
 * OOP concepts applied:
 *  - SkillSession uses a static-method class as a named namespace,
 *    making session mutations explicit and self-documenting rather than
 *    scattered spread-objects throughout App.jsx.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Primitive factory functions (unchanged API — backward compatible)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates a single chat message object.
 * @param {'user'|'assistant'} role
 * @param {string} text
 * @param {object} [meta]
 * @returns {object}
 */
export function createChatMessage(role, text, meta = {}) {
  return {
    id:        crypto.randomUUID(),
    role,
    text:      String(text ?? ''),
    timestamp: new Date().toISOString(),
    ...meta,
  }
}

/**
 * Creates initial document upload state.
 * @param {string} label
 * @returns {object}
 */
export function createDocumentState(label) {
  return {
    label,
    text:     '',
    fileName: '',
    source:   'upload',
    status:   'idle',
    error:    null,
  }
}

/**
 * Creates initial assessment state.
 * @returns {object}
 */
export function createAssessmentState() {
  return {
    queue:             [],
    currentSkillId:    null,
    currentSkillIndex: 0,
    sessions:          {},
    loading:           false,
    error:             null,
  }
}

/**
 * Creates an async data slice (loading/success/error pattern).
 * @returns {object}
 */
export function createAsyncSlice() {
  return {
    status: 'idle',
    error:  null,
    data:   null,
  }
}

/**
 * Creates the initial gap-analysis state.
 * Extracted from App.jsx to centralise all state factories here.
 * @param {'idle'|'loading'|'success'|'error'} [status='idle']
 * @returns {object}
 */
export function createGapAnalysisState(status = 'idle') {
  return {
    status,
    error:                  null,
    data:                   null,
    rows:                   [],
    strengths:              [],
    quickWins:              [],
    recommendedFocusOrder:  [],
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SkillSession  — static-method utility class
// ─────────────────────────────────────────────────────────────────────────────

/**
 * SkillSession provides named, explicit operations on a session plain-object.
 *
 * Using a static-method class (rather than loose functions) groups all
 * session logic under one namespace and makes each transition self-documenting.
 * Sessions remain plain objects so they integrate naturally with React state.
 *
 * @example
 * const session = SkillSession.create(promptText)
 * const updated = SkillSession.withUserAnswer(session, 'My answer')
 * const done    = SkillSession.complete(session, 'Summary text')
 */
export class SkillSession {
  // Construction is forbidden — this is a pure static utility class.
  constructor() {
    throw new Error('SkillSession is a static utility class and cannot be instantiated.')
  }

  /**
   * Creates a fresh session with the opening self-rating prompt.
   * Replaces the old createSkillSession() factory function.
   * @param {string} promptText
   * @returns {object}
   */
  static create(promptText) {
    return {
      selfRating:      null,
      questionCount:   1,
      answerCount:     0,
      complete:        false,
      skipped:         false,
      displayMessages: [createChatMessage('assistant', promptText, { kind: 'question' })],
      aiMessages:      [],
    }
  }

  /**
   * Returns a new session with the candidate's self-rating recorded.
   * Builds the first AI message that kicks off question generation.
   * @param {object} session
   * @param {number} rating   Parsed 1-10 value.
   * @param {string} aiContent  The user-content string sent to the AI.
   * @returns {object}
   */
  static withSelfRating(session, rating, aiContent) {
    return {
      ...session,
      selfRating:   rating,
      answerCount:  session.answerCount + 1,
      displayMessages: [
        ...session.displayMessages,
        createChatMessage('user', String(rating), { kind: 'answer' }),
      ],
      aiMessages: [{ role: 'user', content: aiContent }],
    }
  }

  /**
   * Returns a new session with a regular candidate answer appended.
   * @param {object} session
   * @param {string} answer
   * @returns {object}
   */
  static withUserAnswer(session, answer) {
    return {
      ...session,
      answerCount:  session.answerCount + 1,
      displayMessages: [
        ...session.displayMessages,
        createChatMessage('user', answer, { kind: 'answer' }),
      ],
      aiMessages: [
        ...session.aiMessages,
        { role: 'user', content: answer },
      ],
    }
  }

  /**
   * Returns a new session with the AI's next question appended.
   * @param {object} session
   * @param {string} questionText
   * @returns {object}
   */
  static withQuestion(session, questionText) {
    return {
      ...session,
      questionCount: session.questionCount + 1,
      displayMessages: [
        ...session.displayMessages,
        createChatMessage('assistant', questionText, { kind: 'question' }),
      ],
      aiMessages: [
        ...session.aiMessages,
        { role: 'assistant', content: questionText },
      ],
    }
  }

  /**
   * Returns a completed session with the evaluator summary appended.
   * @param {object} session
   * @param {string} summaryText
   * @returns {object}
   */
  static complete(session, summaryText) {
    return {
      ...session,
      complete: true,
      displayMessages: [
        ...session.displayMessages,
        createChatMessage('assistant', summaryText, { kind: 'summary' }),
      ],
    }
  }

  /**
   * Returns a skipped session with a system note appended.
   * @param {object} session
   * @param {string} skillName
   * @returns {object}
   */
  static skip(session, skillName) {
    return {
      ...session,
      complete: true,
      skipped:  true,
      displayMessages: [
        ...session.displayMessages,
        createChatMessage(
          'assistant',
          `Marked ${skillName} as skipped. It will be treated as an explicit gap.`,
          { kind: 'summary' }
        ),
      ],
    }
  }
}

// Keep the old factory as an alias for any callers that still use it.
/** @deprecated Use SkillSession.create() instead. */
export function createSkillSession(promptText) {
  return SkillSession.create(promptText)
}
