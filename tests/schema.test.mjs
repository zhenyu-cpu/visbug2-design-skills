import test from 'node:test'
import assert from 'node:assert/strict'
import { parseApplyInput, parseShapeInput, validateCssValue } from '../visbug2-workbench/bridge/schema.js'

test('accepts normal style and text edits', () => {
  for (const input of [
    {pid: 'ring-core', property: 'padding-left', value: '24px'},
    {pid: 'ring-value', property: 'fontWeight', value: 650},
    {pid: 'ring-caption', property: 'textContent', value: '本周完成率'},
    {pid: 'ring-core', property: '--brand-accent', value: '#0b6e75'},
  ]) {
    assert.equal(parseApplyInput(input).ok, true)
  }
})

test('rejects malformed selectors and properties', () => {
  for (const input of [
    {pid: 'a"]', property: 'color', value: 'red'},
    {pid: '', property: 'color', value: 'red'},
    {pid: 'ring', property: 'color;background:red', value: 'red'},
    {pid: 'ring', property: '', value: 'red'},
  ]) {
    assert.equal(parseApplyInput(input).ok, false)
  }
})

test('rejects script and CSS injection values', () => {
  for (const value of [
    'url(https://evil.test/x.png)',
    'expression(alert(1))',
    'javascript:alert(1)',
    'red; background: url(x)',
    '<img src=x onerror=alert(1)>',
    'red} body{display:none',
    '',
  ]) {
    assert.equal(validateCssValue(value), null)
  }
})

test('keeps valid functional CSS values', () => {
  assert.equal(validateCssValue('rgba(11, 110, 117, .18)'), 'rgba(11, 110, 117, .18)')
  assert.equal(validateCssValue('0 8px 24px rgba(11,110,117,.18)'), '0 8px 24px rgba(11,110,117,.18)')
})

test('rejects unbalanced parentheses', () => {
  for (const value of ['red)', '(red', 'translate(-50%, -50%', 'calc(1px + 2px))']) {
    assert.equal(validateCssValue(value), null)
  }
})

test('parses shape intents into CSS writes', () => {
  const ring = parseShapeInput({pid: 'ring-core', kind: 'ring', progress: 0.6, thickness: 20})
  assert.equal(ring.ok, true)
  assert.deepEqual(ring.value.writes, [
    {property: '--ring-progress', value: '60%'},
    {property: '--ring-thickness', value: '20px'},
  ])
  assert.equal(ring.value.capabilityId, 'shape-ring')

  const circle = parseShapeInput({pid: 'avatar', kind: 'circle', diameter: 80})
  assert.equal(circle.ok, true)
  assert.deepEqual(circle.value.writes.map(write => write.property), ['width', 'height', 'borderRadius'])

  const layout = parseShapeInput({pid: 'radial-menu', kind: 'layout', intent: 'center', axis: 'x'})
  assert.equal(layout.ok, true)
  assert.deepEqual(layout.value.writes, [{property: 'justifyContent', value: 'center'}])
})

test('rejects invalid shape intents', () => {
  for (const input of [
    {pid: 'ring-core', kind: 'ring', progress: 1.4},
    {pid: 'avatar', kind: 'circle'},
    {pid: 'radial-menu', kind: 'layout', intent: 'scatter'},
    {pid: 'a"]', kind: 'ring', progress: 0.5},
  ]) {
    assert.equal(parseShapeInput(input).ok, false)
  }
})
