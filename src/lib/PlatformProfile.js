/**
 * PlatformProfile.js — OOP value object for a user's AI platform configuration.
 *
 * OOP concepts applied:
 *  - Encapsulation  : fields are private (#); access via getters only.
 *  - Immutability   : withApiKey/withModel/withEndpoint return NEW instances.
 *  - Validation     : isReady() encapsulates all "ready to call" logic.
 *  - Abstraction    : callers get toRequestConfig() instead of building the
 *                     object themselves.
 */

import { getPlatformOption } from './platforms.js'
import { EndpointGuard, TextSanitizer } from './security.js'

export class PlatformProfile {
  #platformId
  #apiKey
  #model
  #endpoint

  /**
   * @param {{
   *   platformId: string,
   *   apiKey?: string,
   *   model?: string,
   *   endpoint?: string,
   * }} options
   */
  constructor({ platformId, apiKey = '', model = '', endpoint = '' } = {}) {
    const option = getPlatformOption(platformId)
    this.#platformId = option.id
    this.#apiKey     = TextSanitizer.sanitiseApiKey(apiKey)
    this.#model      = TextSanitizer.sanitiseModel(model || option.defaultModel)
    this.#endpoint   = TextSanitizer.sanitiseEndpoint(endpoint || option.endpoint)
  }

  // ── Getters ──────────────────────────────────────────────────────────────

  get platformId() { return this.#platformId }
  get apiKey()     { return this.#apiKey }
  get model()      { return this.#model }
  get endpoint()   { return this.#endpoint }

  /** The static platform option record (label, keyLabel, etc.). */
  get option() { return getPlatformOption(this.#platformId) }

  // ── Validation ───────────────────────────────────────────────────────────

  /**
   * Returns true when all required fields are present and the endpoint is HTTPS.
   * @returns {boolean}
   */
  isReady() {
    return (
      Boolean(this.#apiKey) &&
      Boolean(this.#model) &&
      Boolean(this.#endpoint) &&
      EndpointGuard.isHttps(this.#endpoint)
    )
  }

  // ── Immutable updates ────────────────────────────────────────────────────

  /** @param {string} apiKey @returns {PlatformProfile} */
  withApiKey(apiKey) {
    return new PlatformProfile({
      platformId: this.#platformId,
      apiKey,
      model: this.#model,
      endpoint: this.#endpoint,
    })
  }

  /** @param {string} model @returns {PlatformProfile} */
  withModel(model) {
    return new PlatformProfile({
      platformId: this.#platformId,
      apiKey: this.#apiKey,
      model,
      endpoint: this.#endpoint,
    })
  }

  /** @param {string} endpoint @returns {PlatformProfile} */
  withEndpoint(endpoint) {
    return new PlatformProfile({
      platformId: this.#platformId,
      apiKey: this.#apiKey,
      model: this.#model,
      endpoint,
    })
  }

  // ── Serialisation ────────────────────────────────────────────────────────

  /**
   * Returns the plain config object consumed by callOpenAI / callOpenAIJson.
   * @returns {{ platform: object, apiKey: string, model: string, endpoint: string }}
   */
  toRequestConfig() {
    return {
      platform: this.option,
      apiKey:   this.#apiKey,
      endpoint: this.#endpoint,
      model:    this.#model,
    }
  }

  /**
   * Plain object suitable for React state storage.
   * @returns {{ apiKey: string, model: string, endpoint: string }}
   */
  toPlainObject() {
    return {
      apiKey:   this.#apiKey,
      model:    this.#model,
      endpoint: this.#endpoint,
    }
  }

  /**
   * Reconstructs a PlatformProfile from a plain state object.
   * @param {string} platformId
   * @param {{ apiKey: string, model: string, endpoint: string }} plain
   * @returns {PlatformProfile}
   */
  static fromPlainObject(platformId, plain = {}) {
    return new PlatformProfile({
      platformId,
      apiKey:   plain.apiKey   ?? '',
      model:    plain.model    ?? '',
      endpoint: plain.endpoint ?? '',
    })
  }
}
