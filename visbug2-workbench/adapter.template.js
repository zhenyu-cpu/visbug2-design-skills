/**
 * VisBug2 workbench adapter template.
 * Self-contained: loads the bundled VisBug2 runtime from ./assets.
 * No network or external resource is required.
 */

import { createLocale } from './bridge/locale.js'
import { installPointerGating } from './bridge/events.js'
import { createRecordBridge } from './bridge/records.js'
import { installSidebar } from './bridge/sidebar.js'
import { collectTokens, compareSnapshots } from './bridge/tokens.js'
import { createAnimationInspector } from './bridge/animation.js'

const { locale, t, translateModel } = createLocale(location.search)

const LAB = window.__VISBUG_LAB__ = {
  locale,
  changes: [],
  ops: 0,
  startedAt: performance.now(),
  designVisible: true,
}

installPointerGating(LAB)
let updateBridgeButton = () => {}
let animationInspector = null


if (!customElements.get('vis-bug'))
  await import('./assets/bundle.js')

const VisBugCE = customElements.get('vis-bug')

Object.defineProperty(VisBugCE.prototype, 'toolbar_model', {
  configurable: true,
  set(model) { this.__model = translateModel(model) },
  get() { return this.__model },
})

const originalRender = VisBugCE.prototype.render
VisBugCE.prototype.render = function () {
  return originalRender.call(this)
    .replace('aria-label="Text"', `aria-label="${t('textColor')}"`)
    .replace('aria-label="Background or Fill"', `aria-label="${t('bgColor')}"`)
    .replace('aria-label="Border or Stroke"', `aria-label="${t('borderColor')}"`)
}

const ActionsCE = customElements.get('visbug-selection-actions')
if (ActionsCE) {
  const originalActionsRender = ActionsCE.prototype.render
  ActionsCE.prototype.render = function () {
    const result = originalActionsRender.call(this)
    this.$shadow?.querySelectorAll('[aria-label="Selected element actions"], [title="Selected element actions"]')
      .forEach(node => {
        if (node.getAttribute('aria-label') === 'Selected element actions')
          node.setAttribute('aria-label', t('selectedActions'))
        if (node.getAttribute('title') === 'Selected element actions')
          node.setAttribute('title', t('selectedActions'))
      })
    this.$shadow?.querySelectorAll('.group').forEach(node => {
      Array.from(node.childNodes).forEach(child => {
        if (child.nodeType !== 3) return
        const text = child.textContent.trim()
        if (text === 'Export') child.textContent = t('export')
        if (text === '3D transform') child.textContent = t('transform3d')
      })
    })
    return result
  }
}

const originalToolSelected = VisBugCE.prototype.toolSelected
VisBugCE.prototype.toolSelected = function (...args) {
  if (!LAB.designVisible) return
  LAB.ops += 1
  return originalToolSelected.apply(this, args)
}

let bridgeCopy = () => {}
let bridgeDownload = () => {}


const visbug = document.createElement('vis-bug')
visbug.setAttribute('color-scheme', 'auto')

// VisBug builds demo-tip URLs from tutsBaseURL; relative paths break on nested prototype routes.
visbug.setAttribute('tutsBaseURL', new URL('./assets/tuts/', import.meta.url).href)
installSidebar({
  VisBugCE,
  visbug,
  state: LAB,
  t,
  copy: () => bridgeCopy(),
  export: () => bridgeDownload(),
  animation: () => animationInspector?.open(),
})
document.body.prepend(visbug)

animationInspector = createAnimationInspector({t, visbug})
window.__VISBUG_LAB__.animations = pid => animationInspector.inspect(pid)
window.__VISBUG_LAB__.animationControl = (index, action, time) => animationInspector.control(index, action, time)

const originalSelect = visbug.selectorEngine.select.bind(visbug.selectorEngine)
visbug.selectorEngine.select = (...args) => LAB.designVisible
  ? originalSelect(...args)
  : null

// Closed-shadow inputs are reachable through the instance reference stored by VisBug itself.
visbug.setColor = (which, value) => {
  const input = visbug.$shadow?.querySelector(`li#${which} input[type="color"]`)
  if (!input) throw new Error(`color input not found: ${which}`)
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  return value
}

visbug.select = element => {
  visbug.selectorEngine.select(element)
  return element
}

visbug.snapshot = () => Array.from(document.querySelectorAll('[data-pid]')).map(element => {
  const style = getComputedStyle(element)
  return {
    pid: element.dataset.pid,
    source: element.dataset.source || element.closest('[data-source]')?.dataset.source || null,
    color: style.color,
    backgroundColor: style.backgroundColor,
    fontSize: style.fontSize,
    fontFamily: style.fontFamily,
    lineHeight: style.lineHeight,
    borderRadius: style.borderRadius,
    padding: style.padding,
    margin: style.margin,
    boxShadow: style.boxShadow,
    display: style.display,
    justifyContent: style.justifyContent,
    '--ring-progress': style.getPropertyValue('--ring-progress').trim() || null,
    '--ring-thickness': style.getPropertyValue('--ring-thickness').trim() || null,
  }
})

window.__VISBUG_LAB__.designTokens = pid => {
  const rows = visbug.snapshot()
  return collectTokens(pid ? rows.filter(row => row.pid === pid) : rows)
}
window.__VISBUG_LAB__.compare = reference => compareSnapshots(reference, visbug.snapshot())


const originalExec = visbug.execCommand.bind(visbug)
visbug.execCommand = (command, context) => {
  if (!LAB.designVisible) return Promise.resolve(null)
  LAB.ops += 1
  return originalExec(command, context)
}



updateBridgeButton = () => {
  visbug.$shadow?.querySelectorAll('li[data-bridge-action]').forEach(button => {
    const key = button.getAttribute('data-bridge-action')
    const description = key === 'copy'
      ? t('copyDescription')
      : t('exportDescription')
    button.setAttribute('aria-description',
      `${description} · ${LAB.changes.length} ${t('changes')}`)
    const count = button.querySelector('.bridge-count')
    if (count) count.textContent = `${LAB.changes.length} ${t('changes')}`
  })
}


visbug.registerPlugin({
  id: 'design-bridge-actions',
  commands: ['export-changes', 'copy-changes', 'brief-changes'],
  execute: ({query}) => {
    if (query === '/copy-changes') return copyForAI()
    if (query === '/export-changes') return exportForAI()
    if (query === '/brief-changes') return briefForAI()
    return visbug.execCommand('export-html')
  },
})

const bridge = createRecordBridge({state: LAB, t, visbug, updateBridgeButton: () => updateBridgeButton()})
const {
  applyChange, applyBatch, shape, shapeSnapshot, briefForAI, rebindAnchors, anchorStatus,
  undo, redo, result, copyForAI, exportForAI,
} = bridge

bridgeCopy = copyForAI
bridgeDownload = exportForAI
updateBridgeButton()
window.__VISBUG_LAB__.copyForAI = copyForAI
window.__VISBUG_LAB__.exportForAI = exportForAI
window.__VISBUG_LAB__.apply = applyChange
window.__VISBUG_LAB__.applyBatch = applyBatch
window.__VISBUG_LAB__.shape = shape
window.__VISBUG_LAB__.shapeSnapshot = shapeSnapshot
window.__VISBUG_LAB__.snapshot = visbug.snapshot
window.__VISBUG_LAB__.briefForAI = briefForAI
window.__VISBUG_LAB__.rebindAnchors = rebindAnchors
window.__VISBUG_LAB__.anchorStatus = anchorStatus
window.__VISBUG_LAB__.undo = undo
window.__VISBUG_LAB__.redo = redo
window.__VISBUG_LAB__.result = result
