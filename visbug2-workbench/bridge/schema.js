/** Typed input boundary for programmatic design edits and intents. */

export const SCHEMA_VERSION = 2

const PID = /^[A-Za-z][A-Za-z0-9_-]*$/
const PROPERTY = /^(?:--[A-Za-z0-9_-]+|[A-Za-z][A-Za-z0-9-]*)$/
const CSS_VALUE = /^(?:[^{}<>\\;]|\([^()]*\))*$/
const LENGTH = /^-?\d+(?:\.\d+)?(?:px|rem|em|%)$/
const SHAPE_KINDS = new Set(['ring', 'circle', 'radius', 'layout'])

const rejects = [
  /url\s*\(/i,
  /expression\s*\(/i,
  /javascript\s*:/i,
  /data\s*:/i,
  /@import/i,
]

const cssProperty = property => property.startsWith('--') || property.includes('-')
  ? property
  : property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const balanced = value => {
  let depth = 0
  let quote = ''
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]
    if (char === '\\') { index += 1; continue }
    if (quote) {
      if (char === quote) quote = ''
      continue
    }
    if (char === '"' || char === "'") { quote = char; continue }
    if (char === '(') depth += 1
    else if (char === ')') {
      depth -= 1
      if (depth < 0) return false
    }
  }
  return depth === 0 && !quote
}

const supportsValue = (value, property) => {
  if (!property || property === 'textContent' || property === 'text') return true
  const supports = globalThis.CSS?.supports
  if (typeof supports !== 'function') return true
  try {
    return supports.call(globalThis.CSS, cssProperty(property), value)
  } catch {
    return true
  }
}

export function validateCssValue(value, property) {
  let text
  if (typeof value === 'number' && Number.isFinite(value)) text = String(value)
  else if (typeof value === 'string') text = value.trim()
  else return null

  if (!text || !balanced(text) || !CSS_VALUE.test(text)) return null
  if (rejects.some(pattern => pattern.test(text))) return null
  if (!supportsValue(text, property)) return null
  return text
}

export function parseApplyInput(input) {
  if (!input || typeof input !== 'object') {
    return {ok: false, error: 'input must be an object'}
  }
  const {pid, property, value, capabilityId, via = 'skill-api'} = input
  if (typeof pid !== 'string' || !PID.test(pid)) return {ok: false, error: 'invalid pid'}
  if (typeof property !== 'string' || !PROPERTY.test(property)) {
    return {ok: false, error: 'invalid property'}
  }
  const safeValue = validateCssValue(value, property)
  if (safeValue === null) return {ok: false, error: 'invalid value'}
  if (capabilityId !== undefined && typeof capabilityId !== 'string') {
    return {ok: false, error: 'invalid capabilityId'}
  }
  if (typeof via !== 'string') return {ok: false, error: 'invalid via'}
  return {ok: true, value: {pid, property, value: safeValue, capabilityId, via}}
}

const percentValue = value => {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1) {
    return `${Math.round(value * 1000) / 10}%`
  }
  if (typeof value === 'string' && /^\d+(?:\.\d+)?%$/.test(value.trim())) return value.trim()
  return null
}

const lengthValue = (value, property = 'width') => {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return `${value}px`
  const text = validateCssValue(value, property)
  return text && LENGTH.test(text) ? text : null
}

const colorValue = value => validateCssValue(value, 'color')

export function parseShapeInput(input) {
  if (!input || typeof input !== 'object') {
    return {ok: false, error: 'input must be an object'}
  }
  const {pid, kind, via = 'skill-api'} = input
  if (typeof pid !== 'string' || !PID.test(pid)) return {ok: false, error: 'invalid pid'}
  if (!SHAPE_KINDS.has(kind)) return {ok: false, error: 'invalid shape kind'}
  if (typeof via !== 'string') return {ok: false, error: 'invalid via'}

  let writes = []
  let capabilityId = 'inspector'
  let params = {}

  if (kind === 'ring') {
    capabilityId = 'shape-ring'
    if (input.progress !== undefined) {
      const progress = percentValue(input.progress)
      if (!progress) return {ok: false, error: 'invalid ring progress'}
      writes.push({property: '--ring-progress', value: progress})
      params.progress = progress
    }
    if (input.label !== undefined) {
      const label = validateCssValue(input.label, 'textContent')
      if (label === null) return {ok: false, error: 'invalid ring label'}
      params.label = label
    }
    if (input.thickness !== undefined) {
      const thickness = lengthValue(input.thickness)
      if (!thickness) return {ok: false, error: 'invalid ring thickness'}
      writes.push({property: '--ring-thickness', value: thickness})
      params.thickness = thickness
    }
    if (input.fill !== undefined) {
      const fill = colorValue(input.fill)
      if (!fill) return {ok: false, error: 'invalid ring fill'}
      writes.push({property: '--ring-fill', value: fill})
      params.fill = fill
    }
    if (input.track !== undefined) {
      const track = colorValue(input.track)
      if (!track) return {ok: false, error: 'invalid ring track'}
      writes.push({property: '--ring-track', value: track})
      params.track = track
    }
  } else if (kind === 'circle') {
    capabilityId = 'shape-circle'
    const diameter = lengthValue(input.diameter)
    if (!diameter) return {ok: false, error: 'invalid circle diameter'}
    writes = [
      {property: 'width', value: diameter},
      {property: 'height', value: diameter},
      {property: 'borderRadius', value: '50%'},
    ]
    params = {diameter}
  } else if (kind === 'radius') {
    capabilityId = 'shape-circle'
    const radius = lengthValue(input.value)
    if (!radius) return {ok: false, error: 'invalid radius'}
    writes = [{property: 'borderRadius', value: radius}]
    params = {radius}
  } else if (kind === 'layout') {
    capabilityId = 'align'
    const intent = input.intent
    if (intent === 'center') {
      const axis = input.axis ?? 'both'
      if (!['x', 'y', 'both'].includes(axis)) return {ok: false, error: 'invalid align axis'}
      writes = axis === 'x'
        ? [{property: 'justifyContent', value: 'center'}]
        : axis === 'y'
          ? [{property: 'alignItems', value: 'center'}]
          : [{property: 'display', value: 'grid'}, {property: 'placeItems', value: 'center'}]
      params = {intent, axis}
    } else if (intent === 'distribute') {
      const gap = input.gap === undefined ? '16px' : lengthValue(input.gap)
      if (!gap) return {ok: false, error: 'invalid distribute gap'}
      writes = [
        {property: 'justifyContent', value: 'space-between'},
        {property: 'gap', value: gap},
      ]
      params = {intent, gap}
    } else {
      return {ok: false, error: 'invalid layout intent'}
    }
  }

  if (!writes.length) return {ok: false, error: 'no shape writes'}
  return {ok: true, value: {pid, kind, writes, capabilityId, params, via}}
}
