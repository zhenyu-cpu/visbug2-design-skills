/** Typed input boundary for programmatic design edits. */

export const SCHEMA_VERSION = 1

const PID = /^[A-Za-z][A-Za-z0-9_-]*$/
const PROPERTY = /^(?:--[A-Za-z0-9_-]+|[A-Za-z][A-Za-z0-9-]*)$/
const CSS_VALUE = /^(?:[^{}<>\\;]|\([^()]*\))*$/

const rejects = [
  /url\s*\(/i,
  /expression\s*\(/i,
  /javascript\s*:/i,
  /data\s*:/i,
  /@import/i,
]

export function validateCssValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text || !CSS_VALUE.test(text)) return null
  if (rejects.some(pattern => pattern.test(text))) return null
  return text
}

export function parseApplyInput(input) {
  if (!input || typeof input !== 'object') {
    return {ok: false, error: 'input must be an object'}
  }
  const { pid, property, value, capabilityId, via = 'skill-api' } = input
  if (typeof pid !== 'string' || !PID.test(pid)) return {ok: false, error: 'invalid pid'}
  if (typeof property !== 'string' || !PROPERTY.test(property)) {
    return {ok: false, error: 'invalid property'}
  }
  const safeValue = validateCssValue(value)
  if (safeValue === null) return {ok: false, error: 'invalid value'}
  if (capabilityId !== undefined && typeof capabilityId !== 'string') {
    return {ok: false, error: 'invalid capabilityId'}
  }
  if (typeof via !== 'string') return {ok: false, error: 'invalid via'}
  return {ok: true, value: {pid, property, value: safeValue, capabilityId, via}}
}
