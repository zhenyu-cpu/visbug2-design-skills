/**
 * Explicit skill-ability metrics: restoration fidelity and fine-tuning precision.
 * Pure functions. Inputs come from manifests, snapshots and change records.
 */

import { prepare, writeBackOf, efficiencyOf } from './score.mjs'

const clamp01 = n => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0))
const pct = n => Math.round(clamp01(n) * 1000) / 10

/**
 * How completely a clone reproduces the target page's specified structure.
 */
export function restorationOf({ manifest, snapshot } = {}) {
  const sections = manifest?.sections ?? []
  const present = snapshot?.sections ?? []
  const sectionCoverage = sections.length
    ? sections.filter(s => present.includes(s)).length / sections.length
    : 0

  const expectedPids = manifest?.pids ?? []
  const actualPids = snapshot?.pids ?? []
  const componentCoverage = expectedPids.length
    ? expectedPids.filter(p => actualPids.includes(p)).length / expectedPids.length
    : 0

  const expectedControls = manifest?.expectedControls ?? 0
  const actualControls = snapshot?.controls ?? 0
  const interactionCoverage = expectedControls
    ? clamp01(actualControls / expectedControls)
    : actualControls > 0 ? 1 : 0

  const offline = (snapshot?.externalRequests ?? 1) === 0
    && (snapshot?.imagesLoaded ?? 0) >= 13 ? 1 : 0
  const locale = manifest?.locale
    ? (snapshot?.locale === manifest.locale ? 1 : 0)
    : 1

  return pct(
    0.40 * sectionCoverage
    + 0.25 * componentCoverage
    + 0.15 * interactionCoverage
    + 0.10 * offline
    + 0.10 * locale)
}

/**
 * Fine-tuning ability: landing precision, verified changes, write-back and efficiency.
 */
export function fineTuneOf(results = []) {
  const rows = prepare(results)
  if (!rows.length) return 0
  const precision = rows.reduce((a, r) => a + r.precision, 0) / rows.length
  const verified = rows.filter(r => r.verified).length / rows.length
  return pct(
    0.40 * precision
    + 0.25 * verified
    + 0.20 * writeBackOf(rows)
    + 0.15 * efficiencyOf(rows))
}

export const ABILITY_TARGETS = Object.freeze({
  restoration: 100,
  fineTune: 100,
})

export function abilityScores({ clones = [], results = [] } = {}) {
  const restoration = clones.length
    ? clones.reduce((a, c) => a + restorationOf(c), 0) / clones.length
    : 0
  const fineTune = fineTuneOf(results)
  return {
    restoration: Math.round(restoration * 10) / 10,
    fineTune,
    targets: ABILITY_TARGETS,
    passed: restoration >= 100 && fineTune >= 100,
  }
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('ability-score.mjs')) {
  const fs = await import('node:fs/promises')
  const payload = JSON.parse(await fs.readFile(process.argv[2], 'utf8'))
  console.log(JSON.stringify(abilityScores(payload), null, 2))
}
