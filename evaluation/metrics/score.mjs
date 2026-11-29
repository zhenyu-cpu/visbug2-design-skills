/**
 * VisBug2 prototype-skill scoring functions.
 * Pure module: no browser, no I/O. Feed it case-result records produced by a run.
 */
export const TARGET = 95

export const DEFAULT_WEIGHTS = Object.freeze({
  precision: 0.35,
  coverage: 0.15,
  writeBack: 0.25,
  i18n: 0.10,
  efficiency: 0.15,
})

export const GRADES = Object.freeze([
  {min: 90, grade: 'A', label: '可用于生产原型流程'},
  {min: 80, grade: 'B', label: '可用，需人工复核'},
  {min: 70, grade: 'C', label: '仅作探索'},
  {min: 60, grade: 'D', label: '不可用'},
  {min: 0, grade: 'F', label: '失败'},
])

export const DEFAULT_TOLERANCE = Object.freeze({
  numeric: 0.01,
  color: 0.02,
  categorical: 0,
})

const clamp01 = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0))
const pct = n => Math.round(clamp01(n) * 1000) / 10

const rgb = value => {
  if (typeof value !== 'string') return null
  const hex = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const h = hex[1].length === 3
      ? hex[1].split('').map(c => c + c).join('')
      : hex[1]
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16))
  }
  const fn = value.trim().match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (fn) return [Number(fn[1]), Number(fn[2]), Number(fn[3])]
  return null
}

const numberWithUnit = value => {
  if (typeof value === 'number') return {n: value, unit: ''}
  const m = String(value ?? '').trim().match(/^(-?\d+(?:\.\d+)?)(px|rem|em|%|deg|vh|vw)?$/i)
  return m ? {n: Number(m[1]), unit: (m[2] || '').toLowerCase()} : null
}

/**
 * Normalized error in [0, 1]. Numeric uses relative error, color uses
 * euclidean distance over the RGB cube, everything else is exact match.
 */
export function valueError(target, actual, tolerance = DEFAULT_TOLERANCE) {
  const a = numberWithUnit(target)
  const b = numberWithUnit(actual)
  if (a && b) {
    if (a.unit !== b.unit) return 1
    const denom = Math.max(Math.abs(a.n), 1e-6)
    return clamp01(Math.abs(b.n - a.n) / denom)
  }
  const ca = rgb(target)
  const cb = rgb(actual)
  if (ca && cb) {
    const d = Math.hypot(...ca.map((v, i) => v - cb[i]))
    return clamp01(d / Math.sqrt(3 * 255 * 255))
  }
  return target === actual ? 0 : 1
}

const toleranceFor = (kind, tolerance) => {
  if (typeof tolerance === 'number') return tolerance
  return tolerance?.[kind] ?? DEFAULT_TOLERANCE[kind] ?? 0
}

const kindOf = value =>
  rgb(value) ? 'color' : numberWithUnit(value) ? 'numeric' : 'categorical'

/** 0..1: target hit × property hit × value accuracy. */
export function precisionOf(result, tolerance) {
  const target = result?.target
  const actual = result?.actual
  if (!target || !actual) return 0

  const sameNode = actual.pid != null && target.pid != null
    ? actual.pid === target.pid
    : actual.selector === target.selector
  if (!sameNode) return 0

  const sameProperty = actual.property === target.property
    || (target.properties?.includes(actual.property) ?? false)
  if (!sameProperty) return 0

  const kind = kindOf(target.value)
  const tol = toleranceFor(kind, tolerance)
  const err = valueError(target.value, actual.value, tolerance)
  if (err <= tol) return 1
  return clamp01(1 - err / Math.max(tol * 10, 1e-6))
}

/** 0..1: weighted share of the capability catalog exercised in the run. */
export function coverageOf(results, catalog = []) {
  if (!catalog.length) return 0
  const weights = new Map(catalog.map(c =>
    [c.id, c.weight ?? 1]))
  const hit = new Set(results
    .filter(r => r.capabilityId && r.precision > 0)
    .map(r => r.capabilityId))
  const total = [...weights.values()].reduce((a, b) => a + b, 0)
  const got = [...weights].reduce((sum, [id, w]) => sum + (hit.has(id) ? w : 0), 0)
  return total ? got / total : 0
}

/** 0..1: write-back applied, computed value restored, no collateral diff. */
export function writeBackOf(results) {
  const rows = results.filter(r => r.writeBack)
  if (!rows.length) return 0
  return rows.reduce((sum, r) => {
    const w = r.writeBack
    if (!w.applied || !w.computedMatches) return sum
    const intended = Math.max(0, w.intendedDiffs ?? 1)
    const unintended = Math.max(0, w.unintendedDiffs ?? 0)
    return sum + clamp01(intended / (intended + unintended))
  }, 0) / rows.length
}

/** 0..1: labels present and round-tripping in the active locale. */
export function i18nOf(results) {
  const rows = results.filter(r => r.i18n?.required > 0)
  if (!rows.length) return 0
  return rows.reduce((sum, r) => {
    const {required, present, roundTripOk} = r.i18n
    return sum + 0.5 * clamp01(present / required)
      + 0.5 * clamp01(roundTripOk / required)
  }, 0) / rows.length
}

/** 0..1: operation-count reduction and wall-clock reduction vs code-only. */
export function efficiencyOf(results, baselines = {}) {
  const rows = results.filter(result => {
    const override = baselines[result.caseId] ?? {}
    return result.interaction
      && (override.baselineOps ?? result.interaction.baselineOps) > 0
      && (override.baselineMs ?? result.interaction.baselineMs) > 0
  })
  if (!rows.length) return 0
  return rows.reduce((sum, result) => {
    const override = baselines[result.caseId] ?? {}
    const baselineOps = override.baselineOps ?? result.interaction.baselineOps
    const skillOps = override.skillOps ?? result.interaction.skillOps
    const baselineMs = override.baselineMs ?? result.interaction.baselineMs
    const skillMs = override.skillMs ?? result.interaction.skillMs
    const ops = clamp01(1 - skillOps / baselineOps)
    const time = clamp01(1 - skillMs / baselineMs)
    return sum + 0.5 * ops + 0.5 * time
  }, 0) / rows.length
}

/** Attach per-case precision before the other dimensions are computed. */
export function prepare(results, tolerance) {
  return results.map(r => ({...r, precision: precisionOf(r, tolerance)}))
}

/**
 * Overall capability percentage.
 * Hard gates cap the score when a critical or foundational dimension fails.
 */
export function score(results, options = {}) {
  const rows = prepare(results ?? [], options.tolerance)
  const weights = {...DEFAULT_WEIGHTS, ...(options.weights ?? {})}
  const catalog = options.catalog ?? []

  const dimensions = {
    precision: pct(rows.reduce((a, r) => a + r.precision, 0) / (rows.length || 1)),
    coverage: pct(coverageOf(rows, catalog)),
    writeBack: pct(writeBackOf(rows)),
    i18n: pct(i18nOf(rows)),
    efficiency: pct(efficiencyOf(rows, options.baselines ?? {})),
  }

  let overall = Object.entries(weights).reduce(
    (sum, [key, weight]) => sum + dimensions[key] * weight, 0)

  const gates = []
  if (rows.some(r => r.criticalFailure)) {
    overall = Math.min(overall, 60)
    gates.push('criticalFailure:cap60')
  }
  if (dimensions.coverage < 100) {
    overall = Math.min(overall, 85)
    gates.push('coverage:cap85')
  }
  if (dimensions.i18n < 100) {
    overall = Math.min(overall, 85)
    gates.push('i18n:cap85')
  }
  if (dimensions.writeBack < 95) {
    overall = Math.min(overall, 80)
    gates.push('writeBack:cap80')
  }

  overall = Math.round(overall * 10) / 10
  const grade = GRADES.find(g => overall >= g.min)
  return {overall, grade: grade.grade, label: grade.label, dimensions,
    gates, cases: rows.length, target: options.target ?? TARGET}
}

/** Repeat-run stability: mean, population sd, min, max and target verdict. */
export function aggregate(runs, options = {}) {
  const values = runs.map(r => typeof r === 'number' ? r : r.overall)
  if (!values.length) return {runs: 0, mean: 0, sd: 0, min: 0, max: 0, passed: false}
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length)
  const target = options.target ?? TARGET
  return {
    runs: values.length,
    mean: Math.round(mean * 10) / 10,
    sd: Math.round(sd * 10) / 10,
    min: Math.min(...values),
    max: Math.max(...values),
    target,
    passed: mean >= target && Math.min(...values) >= target - 5,
  }
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('score.mjs')) {
  const fs = await import('node:fs/promises')
  const input = process.argv[2]
  if (!input) {
    console.error('usage: node score.mjs <results.json> [catalog.json] [baselines.json]')
    process.exit(2)
  }
  const payload = JSON.parse(await fs.readFile(input, 'utf8'))
  const catalogDoc = process.argv[3]
    ? JSON.parse(await fs.readFile(process.argv[3], 'utf8'))
    : []
  const catalog = Array.isArray(catalogDoc) ? catalogDoc : (catalogDoc.catalog ?? [])
  const baselineDoc = process.argv[4]
    ? JSON.parse(await fs.readFile(process.argv[4], 'utf8'))
    : {}
  const baselines = baselineDoc.cases ?? baselineDoc
  console.log(JSON.stringify(score(payload.results ?? payload, {catalog, baselines}), null, 2))
}
