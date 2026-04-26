/**
 * utils.js — Shared utility functions used across the application.
 */

/**
 * Coerces a value to a string array.
 * @param {unknown} value
 * @returns {string[]}
 */
export function asStringArray(value) {
  return Array.isArray(value) ? value.map((item) => String(item)) : []
}

/**
 * Recursively freezes an object so it cannot be mutated.
 * Useful for declaring constant configuration structures.
 * @template T
 * @param {T} obj
 * @returns {Readonly<T>}
 */
export function deepFreeze(obj) {
  if (obj === null || typeof obj !== 'object') return obj
  Object.getOwnPropertyNames(obj).forEach((name) => {
    deepFreeze(obj[name])
  })
  return Object.freeze(obj)
}

/**
 * Returns a shallow copy of an object with the given key patched.
 * @param {object} obj
 * @param {string} key
 * @param {object} patch
 * @returns {object}
 */
export function patchKey(obj, key, patch) {
  return {
    ...obj,
    [key]: { ...obj[key], ...patch },
  }
}
