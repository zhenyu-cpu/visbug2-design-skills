import test from 'node:test'
import assert from 'node:assert/strict'
import {
  collectTokens,
  compareSnapshots,
  designArtOf,
  styleConsistencyOf,
} from '../visbug2-workbench/bridge/tokens.js'
import { designArtOf as scoreDesignArt } from '../evaluation/metrics/design-score.mjs'

const row = (pid, overrides = {}) => ({
  pid,
  color: '#16333a',
  backgroundColor: '#ffffff',
  fontSize: '16px',
  fontFamily: 'system-ui',
  lineHeight: '24px',
  borderRadius: '8px',
  padding: '16px 24px',
  margin: '12px',
  boxShadow: 'none',
  display: 'block',
  justifyContent: 'normal',
  ...overrides,
})

test('collectTokens ranks palette, type scale and spacing scale', () => {
  const tokens = collectTokens([
    row('a'),
    row('b', {color: '#0b6e75', fontSize: '32px', padding: '24px 24px'}),
    row('c', {fontSize: '32px', margin: '8px'}),
  ])

  assert.equal(tokens.count, 3)
  assert.deepEqual(tokens.typeScale[0], {value: '32px', count: 2})
  assert.ok(tokens.palette.some(item => item.value === '22,51,58'))
  assert.ok(tokens.spacingScale.some(item => item.value === 24 && item.count >= 3))
  assert.equal(tokens.families[0].value, 'system-ui')
  assert.ok(tokens.designArt >= 0 && tokens.designArt <= 100)
})

test('compareSnapshots ranks gaps and reports missing targets', () => {
  const reference = [
    row('ring-core', {color: '#0b6e75'}),
    row('ring-value', {fontSize: '44px'}),
  ]
  const actual = [
    row('ring-core', {color: '#e07a4f'}),
  ]

  const diff = compareSnapshots(reference, actual)

  assert.equal(diff.missing, 1)
  assert.ok(diff.gaps.some(gap => gap.field === '*' && gap.pid === 'ring-value'))
  assert.ok(diff.gaps.some(gap => gap.pid === 'ring-core' && gap.field === 'color' && gap.severity > 0))
  assert.ok(diff.gaps[0].severity >= diff.gaps.at(-1).severity)
  assert.ok(diff.score < 100)
})

test('compareSnapshots treats exact snapshots as fully matched', () => {
  const snapshot = [row('ring-core'), row('avatar', {'--ring-progress': '76%'})]
  const diff = compareSnapshots(snapshot, snapshot)
  assert.equal(diff.gaps.length, 0)
  assert.equal(diff.score, 100)
})

test('design score reuses the shared token implementation', () => {
  const snapshot = {elements: [row('a'), row('b'), row('c'), row('d')]}
  assert.equal(scoreDesignArt(snapshot), designArtOf(snapshot))
  assert.equal(styleConsistencyOf([snapshot, snapshot]), 100)
})
