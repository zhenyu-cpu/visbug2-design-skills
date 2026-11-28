import test from 'node:test'
import assert from 'node:assert/strict'
import { parseApplyInput, validateCssValue } from '../visbug2-workbench/bridge/schema.js'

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
