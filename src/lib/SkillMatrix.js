/**
 * SkillMatrix.js — OOP encapsulation of the skills array.
 *
 * OOP concepts applied:
 *  - Encapsulation  : the internal array is private (#skills).
 *  - Immutability   : every mutation returns a NEW SkillMatrix instance.
 *  - Single Responsibility : all skill-state transitions live here, not scattered in App.
 *  - Abstraction    : callers never manipulate the raw array directly.
 */

import {
  prioritySort,
  getAssessableSkills,
  computeConfidenceGap,
  deriveAssessmentFlags,
} from './skillProbe.js'

export class SkillMatrix {
  /** @type {readonly object[]} */
  #skills

  /**
   * @param {object[]} skills  The raw skills array.
   */
  constructor(skills = []) {
    if (!Array.isArray(skills)) {
      throw new TypeError('SkillMatrix requires an array.')
    }
    // Freeze the internal copy so consumers cannot mutate it accidentally.
    this.#skills = Object.freeze([...skills])
  }

  // ── Read-only accessors ──────────────────────────────────────────────────

  /** The raw skills array (frozen). */
  get skills() { return this.#skills }

  /** Total number of skills. */
  get length() { return this.#skills.length }

  /**
   * Skills eligible for assessment (critical / important priority).
   * @returns {object[]}
   */
  getAssessable() {
    return getAssessableSkills(this.#skills)
  }

  /**
   * Finds a skill by id or returns null.
   * @param {string} id
   * @returns {object|null}
   */
  findById(id) {
    return this.#skills.find((s) => s.id === id) ?? null
  }

  /** Count of skills with status 'done' or 'skipped'. */
  countAssessed() {
    return this.#skills.filter(
      (s) => s.status === 'done' || s.status === 'skipped'
    ).length
  }

  /** True when every skill is 'skipped'. */
  allSkipped() {
    return (
      this.#skills.length > 0 &&
      this.#skills.every((s) => s.status === 'skipped')
    )
  }

  // ── Immutable mutation methods ───────────────────────────────────────────

  /**
   * Returns a sorted copy by priority order.
   * @returns {SkillMatrix}
   */
  toSortedByPriority() {
    return new SkillMatrix([...this.#skills].sort(prioritySort))
  }

  /**
   * Resets all skills to a clean state ready for a fresh assessment run.
   * @returns {SkillMatrix}
   */
  resetForAssessment() {
    return new SkillMatrix(
      this.#skills.map((s) => ({
        ...s,
        status: 'pending',
        assessed_score: null,
        confidence_gap: null,
        self_rating: null,
        flags: [],
        summary: '',
        demonstrated_level: null,
      }))
    )
  }

  /**
   * Sets one skill to 'in-progress'; any previously in-progress skill
   * is rolled back to 'pending'.
   * @param {string} skillId
   * @returns {SkillMatrix}
   */
  activateSkill(skillId) {
    return new SkillMatrix(
      this.#skills.map((s) => {
        if (s.id === skillId) return { ...s, status: 'in-progress' }
        if (s.status === 'in-progress') return { ...s, status: 'pending' }
        return s
      })
    )
  }

  /**
   * Marks a skill as 'done' with its evaluation result.
   *
   * @param {string} skillId
   * @param {{
   *   finalScore: number,
   *   demonstratedLevel: string,
   *   selfRating: number|null,
   *   flags: string[],
   *   summary: string,
   * }} result
   * @returns {SkillMatrix}
   */
  markDone(skillId, { finalScore, demonstratedLevel, selfRating, flags, summary }) {
    const skill = this.findById(skillId)
    if (!skill) return this

    const derivedFlags = deriveAssessmentFlags(flags, selfRating, finalScore)

    const updated = {
      ...skill,
      assessed_score: finalScore,
      demonstrated_level: demonstratedLevel || 'working knowledge',
      confidence_gap: computeConfidenceGap(selfRating, finalScore),
      self_rating: selfRating,
      flags: derivedFlags,
      summary,
      status: 'done',
    }

    return new SkillMatrix(
      this.#skills.map((s) => (s.id === skillId ? updated : s))
    )
  }

  /**
   * Marks a skill as 'skipped'.
   * @param {string} skillId
   * @param {number|null} selfRating
   * @returns {SkillMatrix}
   */
  markSkipped(skillId, selfRating = null) {
    const skill = this.findById(skillId)
    if (!skill) return this

    const updated = {
      ...skill,
      assessed_score: 0,
      demonstrated_level: 'not demonstrated',
      confidence_gap: selfRating,
      self_rating: selfRating,
      flags: ['clear'],
      summary: 'Skipped by the candidate.',
      status: 'skipped',
    }

    return new SkillMatrix(
      this.#skills.map((s) => (s.id === skillId ? updated : s))
    )
  }

  /**
   * Converts back to a plain array for use with React state / component props.
   * @returns {object[]}
   */
  toArray() {
    return [...this.#skills]
  }
}
