/**
 * security.js — OOP security utilities for the SkillProbe application.
 *
 * Design principles applied here:
 *  - Encapsulation  : each class hides its internal rules behind a clean API.
 *  - Single Responsibility : one class, one security concern.
 *  - Private fields (#) : rules/state cannot be mutated from outside.
 *  - Static factories / helpers where instance state is not needed.
 */

// ─────────────────────────────────────────────────────────────────────────────
// ApiKeyValidator
// ─────────────────────────────────────────────────────────────────────────────

/** Known key-prefix rules per platform id. */
const PLATFORM_KEY_RULES = Object.freeze({
  openai:     { prefixes: ['sk-', 'sk-proj-'], minLength: 40 },
  openrouter: { prefixes: ['sk-or-'],          minLength: 40 },
  groq:       { prefixes: ['gsk_'],            minLength: 40 },
  gemini:     { prefixes: ['AIza'],            minLength: 35 },
  default:    { prefixes: [],                  minLength: 20 },
})

/**
 * Validates an API key against per-platform format rules.
 *
 * @example
 * const validator = new ApiKeyValidator('openai')
 * validator.looksValid('sk-abc123...')  // true
 */
export class ApiKeyValidator {
  /** @type {string} */
  #platformId

  /** @type {{ prefixes: string[], minLength: number }} */
  #rules

  /**
   * @param {string} [platformId='default']
   */
  constructor(platformId = 'default') {
    this.#platformId = platformId
    this.#rules = PLATFORM_KEY_RULES[platformId] ?? PLATFORM_KEY_RULES.default
  }

  /**
   * Validates the raw key value.
   * @param {string} rawKey
   * @returns {{ valid: boolean, reason: string | null }}
   */
  validate(rawKey) {
    const key = String(rawKey ?? '').trim()

    if (!key) {
      return { valid: false, reason: 'API key is required.' }
    }

    if (key.length < this.#rules.minLength) {
      return { valid: false, reason: 'API key appears to be too short.' }
    }

    if (
      this.#rules.prefixes.length > 0 &&
      !this.#rules.prefixes.some((prefix) => key.startsWith(prefix))
    ) {
      return {
        valid: false,
        reason: `Key should start with ${this.#rules.prefixes.join(' or ')}.`,
      }
    }

    return { valid: true, reason: null }
  }

  /**
   * Quick boolean check — suitable for UI feedback.
   * @param {string} rawKey
   * @returns {boolean}
   */
  looksValid(rawKey) {
    return this.validate(rawKey).valid
  }

  /** The platform id this validator was created for. */
  get platformId() {
    return this.#platformId
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// EndpointGuard
// ─────────────────────────────────────────────────────────────────────────────

const ALLOWED_PROTOCOLS = Object.freeze(['https:'])

/**
 * Guards against insecure or malformed endpoint URLs.
 * All methods are static — no instance state is needed.
 *
 * @example
 * EndpointGuard.isHttps('https://api.openai.com/v1/chat/completions') // true
 * EndpointGuard.isHttps('http://...')  // false — blocked
 */
export class EndpointGuard {
  /**
   * Validates a URL string.
   * @param {string} url
   * @returns {{ valid: boolean, reason: string | null }}
   */
  static validate(url) {
    const str = String(url ?? '').trim()

    if (!str) {
      return { valid: false, reason: 'Endpoint URL is required.' }
    }

    let parsed
    try {
      parsed = new URL(str)
    } catch {
      return { valid: false, reason: 'Endpoint is not a valid URL.' }
    }

    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
      return {
        valid: false,
        reason: 'Endpoint must use HTTPS for security.',
      }
    }

    return { valid: true, reason: null }
  }

  /**
   * Returns true when the URL is a valid HTTPS endpoint.
   * @param {string} url
   * @returns {boolean}
   */
  static isHttps(url) {
    return EndpointGuard.validate(url).valid
  }

  /**
   * Strips whitespace from an endpoint string.
   * @param {string} url
   * @returns {string}
   */
  static sanitise(url) {
    return String(url ?? '').trim().replace(/\s+/g, '')
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// TextSanitizer
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sanitises and validates user-supplied text inputs.
 * Prevents over-long inputs, secret leakage in error messages,
 * and normalises field values before they are used.
 */
export class TextSanitizer {
  // Maximum accepted lengths (characters)
  static MAX_API_KEY_LENGTH    = 256
  static MAX_MODEL_LENGTH      = 128
  static MAX_ENDPOINT_LENGTH   = 512
  static MAX_DOCUMENT_LENGTH   = 200_000   // ~200 KB plain text
  static MAX_CHAT_MSG_LENGTH   = 8_000

  /** @param {unknown} value @returns {string} */
  static sanitiseApiKey(value) {
    return String(value ?? '').trim().slice(0, TextSanitizer.MAX_API_KEY_LENGTH)
  }

  /** @param {unknown} value @returns {string} */
  static sanitiseModel(value) {
    return String(value ?? '').trim().slice(0, TextSanitizer.MAX_MODEL_LENGTH)
  }

  /** @param {unknown} value @returns {string} */
  static sanitiseEndpoint(value) {
    return EndpointGuard.sanitise(value).slice(0, TextSanitizer.MAX_ENDPOINT_LENGTH)
  }

  /** @param {unknown} value @returns {string} */
  static sanitiseDocument(value) {
    return String(value ?? '').slice(0, TextSanitizer.MAX_DOCUMENT_LENGTH)
  }

  /** @param {unknown} value @returns {string} */
  static sanitiseChatMessage(value) {
    return String(value ?? '').slice(0, TextSanitizer.MAX_CHAT_MSG_LENGTH)
  }

  /**
   * Redacts API key-like patterns from a string so they are never
   * shown in the UI or captured in error logs.
   * @param {string} message
   * @returns {string}
   */
  static redactSecrets(message) {
    return String(message ?? '')
      .replace(/\bsk-[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
      .replace(/\bsk-proj-[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
      .replace(/\bsk-or-[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
      .replace(/\bAIza[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
      .replace(/\bgsk_[A-Za-z0-9_-]{6,}\b/g, '[REDACTED]')
      .trim()
  }

  /**
   * Returns true when the message indicates an invalid/unauthorized API key.
   * @param {string} message
   * @returns {boolean}
   */
  static isInvalidApiKey(message) {
    const normalized = String(message ?? '').toLowerCase()
    return (
      normalized.includes('invalid api key') ||
      normalized.includes('incorrect api key') ||
      normalized.includes('invalid_api_key') ||
      normalized.includes('unauthorized')
    )
  }

  /**
   * Derives a user-facing error title from an error message string.
   * @param {string} message
   * @returns {string}
   */
  static getErrorTitle(message) {
    const normalized = String(message ?? '').toLowerCase()

    if (normalized.includes('quota') || normalized.includes('billing')) {
      return 'Quota exceeded'
    }
    if (normalized.includes('rate limit')) {
      return 'Rate limit reached'
    }
    if (TextSanitizer.isInvalidApiKey(normalized)) {
      return 'Invalid API key'
    }
    if (
      normalized.includes('network') ||
      normalized.includes('could not be reached')
    ) {
      return 'Connection issue'
    }

    return 'Request failed'
  }
}
