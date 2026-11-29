/**
 * Aggregate browser-measured timing samples into score.mjs baseline overrides.
 * Input is produced by the browser measurement run recorded in the report.
 */
import { readFile, writeFile } from 'node:fs/promises'

const rawPath = process.argv[2] ?? 'baseline-raw.json'
const outPath = process.argv[3] ?? 'baseline-measured.json'

const median = values => {
  const sorted = [...values].filter(Number.isFinite).sort((a, b) => a - b)
  if (!sorted.length) return 0
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const round = value => Math.round(value * 1000) / 1000

const raw = JSON.parse(await readFile(rawPath, 'utf8'))
const cases = {}
for (const [caseId, sample] of Object.entries(raw.cases ?? {})) {
  const baselineMs = round(median(sample.directMs) * (sample.baselineOps ?? 1))
  const skillMs = round(median(sample.skillMs) * (sample.skillOps ?? 1))
  if (baselineMs <= 0) continue
  cases[caseId] = {
    baselineOps: sample.baselineOps ?? 1,
    skillOps: sample.skillOps ?? 1,
    baselineMs,
    skillMs,
    directPerOpMs: round(median(sample.directMs)),
    skillPerOpMs: round(median(sample.skillMs)),
  }
}

const payload = {
  version: 1,
  measuredAt: raw.measuredAt ?? new Date().toISOString().slice(0, 10),
  method: raw.method ?? 'Chromium relay: median of batched direct DOM writes and LAB.apply calls',
  cases,
}
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`)
console.log(JSON.stringify({cases: Object.keys(cases).length, output: outPath}))
