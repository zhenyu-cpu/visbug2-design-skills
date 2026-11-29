/**
 * Design-art and style-consistency scoring.
 * Pure functions live in the browser-safe token module so the skill and the
 * measurement harness share one implementation.
 */
import { designArtOf, styleConsistencyOf } from '../../visbug2-workbench/bridge/tokens.js'

export {
  clamp01, pct, px, rgb, numbers, mode, modeShare, contrastRatio,
  designArtOf, styleConsistencyOf, collectTokens, compareSnapshots,
} from '../../visbug2-workbench/bridge/tokens.js'

export const DESIGN_TARGETS = Object.freeze({
  overall: 95,
  designArt: 95,
  styleConsistency: 95,
})

export function scorePages(snapshots, options = {}) {
  const designArt = snapshots.map(s => ({caseId: s.caseId, score: designArtOf(s)}))
  const groupBy = options.groupBy
  let styleConsistency = styleConsistencyOf(snapshots)
  let groups = null
  if (groupBy) {
    const buckets = new Map()
    for (const snapshot of snapshots) {
      const key = snapshot[groupBy] ?? snapshot.manifest?.[groupBy] ?? 'default'
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key).push(snapshot)
    }
    groups = Object.fromEntries([...buckets].map(([key, items]) =>
      [key, {pages: items.length, score: styleConsistencyOf(items)}]))
    const values = [...buckets.values()].map(styleConsistencyOf)
    styleConsistency = values.length
      ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10
      : 0
  }
  return {
    designArt: Math.round(designArt.reduce((a, b) => a + b.score, 0) / (designArt.length || 1) * 10) / 10,
    styleConsistency,
    groups,
    perPage: designArt,
    targets: DESIGN_TARGETS,
    passed: designArt.every(d => d.score >= 95) && styleConsistency >= 95,
  }
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('design-score.mjs')) {
  const fs = await import('node:fs/promises')
  const input = process.argv[2]
  if (!input) {
    console.error('usage: node design-score.mjs <snapshots.json>')
    process.exit(2)
  }
  const payload = JSON.parse(await fs.readFile(input, 'utf8'))
  console.log(JSON.stringify(scorePages(payload.snapshots ?? payload, {groupBy: process.argv[3]}), null, 2))
}
