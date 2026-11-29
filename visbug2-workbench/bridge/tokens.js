/** Pure design-token extraction and snapshot diffing. Safe in browser and Node. */

export const clamp01 = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0))
export const pct = n => Math.round(clamp01(n) * 1000) / 10

export const px = value => {
  const m = String(value ?? '').match(/^(-?\d+(?:\.\d+)?)px/)
  return m ? Number(m[1]) : null
}

export const rgb = value => {
  const m = String(value ?? '').match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])]
  const h = String(value ?? '').trim().match(/^#([0-9a-f]{6})$/i)
  return h ? [0, 2, 4].map(i => parseInt(h[1].slice(i, i + 2), 16)) : null
}

export const numbers = value => String(value ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? []

export const mode = items => {
  const counts = new Map()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
}

export const modeShare = items => items.length
  ? (counts => Math.max(...counts.values()))(
      items.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map())) / items.length
  : 0

export const contrastRatio = (fg, bg) => {
  const lum = c => {
    const s = c.map(v => {
      const x = v / 255
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]
  }
  const a = lum(fg), b = lum(bg)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const rank = values => {
  const counts = new Map()
  for (const value of values.filter(Boolean)) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()]
    .map(([value, count]) => ({value, count}))
    .sort((a, b) => b.count - a.count || String(a.value).localeCompare(String(b.value)))
}

const firstFamily = value => String(value ?? '').split(',')[0]?.replace(/["']/g, '').trim()

/** Design craft as measurable proxies, 0..100. */
export function designArtOf(snapshot) {
  const elements = snapshot?.elements ?? []
  if (!elements.length) return 0

  const sizes = [...new Set(elements.map(e => px(e.fontSize)).filter(Boolean))].sort((a, b) => a - b)
  const spread = sizes.length > 1 ? sizes.at(-1) / sizes[0] : 1
  const hierarchy = clamp01(
    (sizes.length >= 3 ? 0.5 : sizes.length === 2 ? 0.25 : 0)
    + (spread >= 2.2 && spread <= 6 ? 0.5 : spread > 6 ? 0.25 : 0))

  const families = elements.map(e => firstFamily(e.fontFamily)).filter(Boolean)
  const lineRatios = elements.map(e => {
    const size = px(e.fontSize), line = px(e.lineHeight)
    return size && line ? line / size : null
  }).filter(Boolean)
  const typography = 0.5 * modeShare(families) + 0.5 * (
    lineRatios.length
      ? lineRatios.filter(r => r >= 1.2 && r <= 1.75).length / lineRatios.length
      : 0)

  const colors = [...new Set(elements.map(e => rgb(e.color)?.join(',')).filter(Boolean))]
  const surfaces = [...new Set(elements.map(e => rgb(e.backgroundColor)?.join(',')).filter(Boolean))]
  const palette = [...new Set(colors.concat(surfaces))]
  const pairs = elements.map(e => {
    const fg = rgb(e.color), bg = rgb(e.backgroundColor)
    return fg && bg && fg.join() !== bg.join() ? contrastRatio(fg, bg) : null
  }).filter(Boolean)
  const color = 0.5 * clamp01(palette.length <= 8 ? 1 : 1 - (palette.length - 8) / 20)
    + 0.5 * (pairs.length ? pairs.filter(r => r >= 4.5).length / pairs.length : 0)

  const spacing = [...new Set(elements.flatMap(e =>
    numbers(e.padding).concat(numbers(e.margin))))].filter(n => n > 0)
  const scale = new Set(spacing.map(n => Math.round(n / 4) * 4))
  const rhythm = spacing.length
    ? 0.5 * clamp01(1 - (scale.size - 1) / 8)
      + 0.5 * (spacing.filter(n => n % 4 === 0).length / spacing.length)
    : 0

  const shadows = elements.map(e => e.boxShadow).filter(s => s && s !== 'none')
  const depth = shadows.length
    ? shadows.filter(s => {
        const nums = numbers(s)
        return nums.length >= 2 && (nums[0] !== 0 || nums[1] !== 0)
      }).length / shadows.length
    : 1

  const coverage = clamp01(elements.length / 8)
  return pct(0.20 * hierarchy + 0.20 * typography + 0.20 * color
    + 0.20 * rhythm + 0.10 * depth + 0.10 * coverage)
}

/** Cross-page style agreement, 0..100. */
export function styleConsistencyOf(snapshots) {
  const pages = (snapshots ?? []).filter(s => s.elements?.length)
  if (pages.length < 2) return 0
  const all = pages.flatMap(p => p.elements)
  const families = all.map(e => firstFamily(e.fontFamily)).filter(Boolean)
  const radii = all.map(e => e.borderRadius).filter(v => v && v !== '0px')
  const sizes = all.map(e => px(e.fontSize)).filter(Boolean)
  const scale = new Set(sizes.map(n => Math.round(n / 4) * 4))
  const colors = [...new Set(all.flatMap(e => [e.color, e.backgroundColor])
    .map(rgb).filter(Boolean).map(c => c.join(',')))]
  const shared = colors.filter(c => pages.every(p =>
    p.elements.some(e => [e.color, e.backgroundColor].map(rgb).filter(Boolean)
      .some(x => x.join(',') === c))))
  const colorAgreement = colors.length ? shared.length / colors.length : 0

  const perPageMode = key => {
    const modes = pages.map(p => mode(p.elements.map(e => e[key]).filter(Boolean)))
    return modeShare(modes)
  }

  return pct(
    0.30 * modeShare(families)
    + 0.20 * (radii.length ? modeShare(radii) : 1)
    + 0.20 * perPageMode('fontSize')
    + 0.15 * clamp01(1 - Math.max(0, scale.size - 6) / 10)
    + 0.15 * colorAgreement)
}

/** Ranked design tokens extracted from snapshot rows. */
export function collectTokens(elements) {
  const rows = Array.isArray(elements) ? elements : []
  const colors = rows.flatMap(e => [e.color, e.backgroundColor]).map(v => rgb(v)?.join(','))
  const contrastPairs = rows.map(e => {
    const fg = rgb(e.color), bg = rgb(e.backgroundColor)
    if (!fg || !bg || fg.join() === bg.join()) return null
    const ratio = contrastRatio(fg, bg)
    return {fg: fg.join(','), bg: bg.join(','), ratio: Math.round(ratio * 100) / 100,
      aa: ratio >= 4.5, aaa: ratio >= 7}
  }).filter(Boolean)

  return {
    count: rows.length,
    palette: rank(colors),
    typeScale: rank(rows.map(e => e.fontSize)),
    families: rank(rows.map(e => firstFamily(e.fontFamily))),
    spacingScale: rank(rows.flatMap(e => numbers(e.padding).concat(numbers(e.margin))).filter(n => n > 0)),
    radii: rank(rows.map(e => e.borderRadius).filter(v => v && v !== '0px')),
    shadows: rank(rows.map(e => e.boxShadow).filter(v => v && v !== 'none')),
    contrastPairs,
    designArt: designArtOf({elements: rows}),
  }
}

const FIELD_WEIGHTS = Object.freeze({
  color: 1, backgroundColor: 1, fontSize: 1, fontFamily: 0.6, lineHeight: 0.6,
  borderRadius: 0.8, padding: 1, margin: 1, boxShadow: 0.8,
  display: 0.5, justifyContent: 0.5, width: 0.8, height: 0.8,
  '--ring-progress': 1, '--ring-thickness': 1,
})

const classify = value => {
  if (rgb(value)) return 'color'
  if (px(value) !== null || /^-?\d+(?:\.\d+)?$/.test(String(value ?? '').trim())) return 'numeric'
  return 'categorical'
}

const severityOf = (target, actual) => {
  const kind = classify(target)
  if (kind === 'color') {
    const a = rgb(target), b = rgb(actual)
    if (!b) return 1
    const distance = Math.sqrt(a.reduce((sum, channel, index) => sum + (channel - b[index]) ** 2, 0)) / 441.673
    return clamp01(distance / 0.05)
  }
  if (kind === 'numeric') {
    const a = px(target) ?? Number(target)
    const b = px(actual) ?? Number(actual)
    if (!Number.isFinite(b)) return 1
    return clamp01(Math.abs(a - b) / Math.max(Math.abs(a), 1) / 0.1)
  }
  const normalize = value => kind === 'categorical' && String(value).includes(',')
    ? firstFamily(value)
    : String(value ?? '')
  return normalize(target) === normalize(actual) ? 0 : 1
}

const rowsOf = input => {
  if (Array.isArray(input)) return input
  if (input?.elements) return input.elements
  if (input?.snapshots) return input.snapshots.flatMap(rowsOf)
  return []
}

/** Ranked gaps between a reference snapshot and the current snapshot. */
export function compareSnapshots(reference, actual, options = {}) {
  const fields = options.fields ?? Object.keys(FIELD_WEIGHTS)
  const referenceRows = rowsOf(reference)
  const actualRows = rowsOf(actual)
  const byPid = new Map(actualRows.filter(row => row.pid).map(row => [row.pid, row]))
  const gaps = []
  let total = 0
  let weightedTotal = 0

  for (const row of referenceRows) {
    if (!row.pid) continue
    const current = byPid.get(row.pid)
    if (!current) {
      gaps.push({pid: row.pid, field: '*', target: '[present]', actual: null,
        severity: 1, weight: 1, kind: 'missing'})
      total += 1
      weightedTotal += 1
      continue
    }
    for (const field of fields) {
      if (row[field] === undefined || row[field] === null || row[field] === '') continue
      const weight = FIELD_WEIGHTS[field] ?? 1
      const severity = severityOf(row[field], current[field])
      total += 1
      weightedTotal += weight
      if (severity > 0) {
        gaps.push({
          pid: row.pid,
          field,
          target: row[field],
          actual: current[field] ?? null,
          severity: Math.round(severity * 1000) / 1000,
          weight,
          kind: classify(row[field]),
        })
      }
    }
  }

  gaps.sort((a, b) =>
    b.severity * b.weight - a.severity * a.weight
    || b.severity - a.severity
    || String(a.pid).localeCompare(String(b.pid)))

  const penalty = gaps.reduce((sum, gap) => sum + gap.severity * gap.weight, 0)
  return {
    gaps,
    matched: referenceRows.length - gaps.filter(gap => gap.field === '*').length,
    missing: gaps.filter(gap => gap.field === '*').length,
    score: Math.round(clamp01(1 - penalty / Math.max(weightedTotal, 1)) * 1000) / 10,
  }
}
