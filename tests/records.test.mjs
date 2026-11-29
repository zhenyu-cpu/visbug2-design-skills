import test from 'node:test'
import assert from 'node:assert/strict'
import { createRecordBridge } from '../visbug2-workbench/bridge/records.js'

const cssName = property => property.startsWith('--') || property.includes('-')
  ? property
  : property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const styleProxy = (values, throwOn = null) => new Proxy({}, {
  get(_target, property) {
    if (property === 'getPropertyValue') return name => values[name] ?? ''
    if (property === 'setProperty') return (name, value) => {
      if (throwOn && name === throwOn) throw new Error('write failed')
      values[name] = String(value)
    }
    return values[cssName(String(property))] ?? values[String(property)] ?? ''
  },
  set(_target, property, value) {
    values[cssName(String(property))] = String(value)
    return true
  },
})

const element = (pid, initial = {}, options = {}) => {
  const values = { ...initial }
  return {
    tagName: 'DIV',
    className: options.className ?? 'box',
    textContent: options.text ?? '',
    dataset: {pid, source: options.source ?? `src/${pid}.tsx:1`},
    styleValues: values,
    style: styleProxy(values, options.throwOn),
    closest: () => null,
  }
}

const install = elements => {
  globalThis.document = {
    querySelector(selector) {
      const match = selector.match(/data-pid="([^"]+)"/)
      return match ? elements[match[1]] ?? null : null
    },
  }
  globalThis.getComputedStyle = (target, pseudo) =>
    pseudo ? styleProxy({}) : styleProxy(target.styleValues)
}

const bridgeFor = () => {
  const undoStack = []
  const redoStack = []
  const history = {
    push(change) {
      undoStack.push(change)
      redoStack.length = 0
      return true
    },
    undo() {
      const change = undoStack.pop()
      if (!change) return false
      change.undo()
      redoStack.push(change)
      return true
    },
    redo() {
      const change = redoStack.pop()
      if (!change) return false
      change.redo()
      undoStack.push(change)
      return true
    },
  }
  const state = {
    changes: [],
    startedAt: performance.now(),
    designVisible: true,
    locale: 'en',
    ops: 0,
  }
  const dict = {
    briefTitle: 'AI change brief',
    briefTarget: 'Target',
    briefAnchor: 'Anchor',
    briefSource: 'Source',
    briefVerified: 'Verified',
    briefNoChanges: 'No changes recorded',
    briefAnchorStatus: 'Anchor status',
    exportInstruction: 'instruction',
  }
  const bridge = createRecordBridge({
    state,
    t: key => dict[key] ?? key,
    visbug: {history},
    updateBridgeButton() {},
  })
  return {bridge, state, undoStack}
}

test('applyBatch writes both changes and reports source anchors', () => {
  const ring = element('ring-core', {'--ring-progress': '76%'}, {source: 'src/ring.tsx:42'})
  const caption = element('ring-caption', {}, {source: 'src/ring.tsx:49', text: '本周完成率'})
  install({'ring-core': ring, 'ring-caption': caption})
  const {bridge, state, undoStack} = bridgeFor()

  const records = bridge.applyBatch([
    {pid: 'ring-core', property: '--ring-progress', value: '60%'},
    {pid: 'ring-caption', property: 'textContent', value: '完成率'},
  ])

  assert.equal(records.length, 2)
  assert.equal(ring.styleValues['--ring-progress'], '60%')
  assert.equal(caption.textContent, '完成率')
  assert.ok(records.every(record => record.verified))
  assert.equal(records[0].anchor.source, 'src/ring.tsx:42')
  assert.equal(state.changes.length, 2)
  assert.equal(undoStack.length, 1)
  assert.match(bridge.briefForAI(), /src\/ring\.tsx:42/)
})

test('applyBatch rolls back every write when one fails', () => {
  const first = element('ring-core', {'--ring-progress': '76%'})
  const second = element('avatar', {'--ring-thickness': '24px'}, {throwOn: '--ring-thickness'})
  install({'ring-core': first, avatar: second})
  const {bridge, state, undoStack} = bridgeFor()

  assert.throws(() => bridge.applyBatch([
    {pid: 'ring-core', property: '--ring-progress', value: '60%'},
    {pid: 'avatar', property: '--ring-thickness', value: '20px'},
  ]), /write failed/)

  assert.equal(first.styleValues['--ring-progress'], '76%')
  assert.equal(undoStack.length, 0)
  assert.equal(state.changes.length, 0)
})

test('shape writes ring semantic variables and syncs its label', () => {
  const label = element('ring-value', {}, {text: '76%'})
  const ring = element('ring-core', {
    '--ring-progress': '76%',
    '--ring-fill': '#0b6e75',
    '--ring-track': '#e3f2ef',
    '--ring-thickness': '24px',
  })
  ring.querySelector = selector => selector === '[data-role="ring-value"]' ? label : null
  install({'ring-core': ring, 'ring-value': label})
  const {bridge} = bridgeFor()

  const records = bridge.shape({
    pid: 'ring-core', kind: 'ring', progress: 0.6, thickness: 20, label: '60%',
  })

  assert.equal(records.length, 3)
  assert.equal(ring.styleValues['--ring-progress'], '60%')
  assert.equal(ring.styleValues['--ring-thickness'], '20px')
  assert.equal(label.textContent, '60%')
  assert.equal(records[0].capabilityId, 'shape-ring')
  assert.deepEqual(records[0].intent, {
    kind: 'ring', progress: '60%', thickness: '20px', label: '60%',
  })
  assert.ok(records.every(record => record.verified))
})

test('shape falls back to a full gradient when semantic variables are absent', () => {
  const ring = element('ring-core', {'--accent': '#0b6e75', '--accent-soft': '#e3f2ef'})
  install({'ring-core': ring})
  const {bridge} = bridgeFor()

  bridge.shape({pid: 'ring-core', kind: 'ring', progress: 0.6})

  assert.equal(
    ring.styleValues.background,
    'conic-gradient(#0b6e75 0 60%, #e3f2ef 60% 100%)',
  )
})

test('undo and redo replay programmatic changes', () => {
  const ring = element('ring-core', {'--ring-progress': '76%'})
  install({'ring-core': ring})
  const {bridge} = bridgeFor()

  bridge.applyChange({pid: 'ring-core', property: '--ring-progress', value: '60%'})
  assert.equal(ring.styleValues['--ring-progress'], '60%')
  assert.equal(bridge.undo(), true)
  assert.equal(ring.styleValues['--ring-progress'], '76%')
  assert.equal(bridge.redo(), true)
  assert.equal(ring.styleValues['--ring-progress'], '60%')
})

test('rebindAnchors reattaches a change to a replaced node', () => {
  const old = element('ring-core', {'--ring-progress': '76%'}, {
    source: 'src/ring.tsx:42', className: 'ring-core', text: 'ring',
  })
  old.isConnected = false
  install({'ring-core': old})
  const {bridge, state} = bridgeFor()
  const record = bridge.applyChange({pid: 'ring-core', property: '--ring-progress', value: '60%'})

  const replacement = element('ring-core', {'--ring-progress': '76%'}, {
    source: 'src/ring.tsx:42', className: 'ring-core', text: 'ring',
  })
  replacement.isConnected = true
  install({'ring-core': replacement})

  const status = bridge.rebindAnchors()
  assert.deepEqual(status, {live: 0, rebound: 1, lost: 0})
  assert.equal(replacement.styleValues['--ring-progress'], '60%')
  assert.equal(state.changes[0].anchorStatus, 'rebound')
  assert.equal(state.changes[0].verified, true)
})

test('rebindAnchors marks unresolved anchors as lost instead of guessing', () => {
  const old = element('ring-core', {'--ring-progress': '76%'}, {source: 'src/ring.tsx:42'})
  install({'ring-core': old})
  const {bridge, state} = bridgeFor()
  const record = bridge.applyChange({pid: 'ring-core', property: '--ring-progress', value: '60%'})

  old.isConnected = false
  install({})

  const status = bridge.rebindAnchors()
  assert.deepEqual(status, {live: 0, rebound: 0, lost: 1})
  assert.equal(state.changes[0].anchorStatus, 'lost')
  assert.equal(state.changes[0].failureReason, 'anchor-lost')
  assert.equal(state.changes[0].verified, false)
  assert.equal(state.failures.length, 1)
  assert.match(bridge.briefForAI(), /Anchor status: lost/)
})
