/**
 * VisBug2 workbench adapter template.
 * Self-contained: loads the bundled VisBug2 runtime from ./assets.
 * No network or external resource is required.
 */

import { browserLocale, normalizeLocale, t as translate } from './i18n.js'

const override = new URLSearchParams(location.search).get('locale')
const locale = override ? normalizeLocale(override) : browserLocale()
const t = key => translate(locale, key)

const LAB = window.__VISBUG_LAB__ = {
  locale,
  changes: [],
  ops: 0,
  startedAt: performance.now(),
  designVisible: true,
}

const pointerEvents = new Set(['pointerdown', 'pointermove', 'pointerup',
  'mousedown', 'mousemove', 'mouseup', 'click'])
const originalDocumentAdd = document.addEventListener.bind(document)
document.addEventListener = function (type, listener, options) {
  if (!pointerEvents.has(type)) return originalDocumentAdd.call(this, type, listener, options)
  const wrapped = event => {
    if (!LAB.designVisible) return
    return typeof listener === 'function'
      ? listener.call(this, event)
      : listener.handleEvent?.(event)
  }
  return originalDocumentAdd.call(this, type, wrapped, options)
}

const originalBodyAdd = document.body.addEventListener.bind(document.body)
document.body.addEventListener = function (type, listener, options) {
  if (!pointerEvents.has(type)) return originalBodyAdd.call(this, type, listener, options)
  const wrapped = event => {
    if (!LAB.designVisible) return
    return typeof listener === 'function'
      ? listener.call(this, event)
      : listener.handleEvent?.(event)
  }
  return originalBodyAdd.call(this, type, wrapped, options)
}

const translateModel = model => Object.fromEntries(
  Object.entries(model).map(([key, entry]) => {
    const label = String(entry.label)
    const localized = /<u>(.)<\/u>/.test(label)
      ? label.replace(/^.*<u>(.)<\/u>.*<\/span>$/,
          (_, letter) => `<span><u>${letter}</u>${t(entry.tool)}</span>`)
      : t(entry.tool)
    return [key, {
      ...entry,
      label: localized,
      description: t(`${entry.tool}Description`),
      instruction: t(`${entry.tool}Instruction`),
    }]
  }))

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

const originalSetup = VisBugCE.prototype.setup
VisBugCE.prototype.setup = function () {
  originalSetup.call(this)
  const ol = this.$shadow?.querySelector('ol:not([colors])')
  if (!ol) return

  const style = document.createElement('style')
  style.textContent = `
    /* Layout only: mirror the prototype's placement relationships, keep VisBug's own visuals. */
    :host ol:not([colors]) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0;
      padding: 8px 0;
      margin: 8px 0 8px 16px;
    }
    :host ol:not([colors]) > li {
      box-sizing: border-box;
      flex: 0 0 36px;
      width: 36px;
      height: 36px;
      margin: 1px 4px;
    }
    :host ol[colors] {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 0;
      margin: 8px 0 8px 16px;
    }
    :host ol[colors] > li {
      flex: 0 0 36px;
      width: 36px;
      height: 36px;
      margin: 0;
    }
    :host li[data-bridge-action] { cursor: pointer; }
    :host li[data-bridge-action]:hover { background-color: var(--theme-icon_hover-bg); }
    :host li[data-bridge-action]:active { background-color: var(--theme-icon_active-bg); }
    :host li[data-bridge-toggle] {
      cursor: pointer;
      background: var(--theme-bg) !important;
      box-shadow: 0 0 0 1px var(--theme-icon_color), 0 .25em .5em rgba(0,0,0,.25) !important;
    }
  `
  this.$shadow.appendChild(style)

  const actions = [
    {
      key: 'copy',
      label: t('copyForAI'),
      description: t('copyDescription'),
      icon: '<rect x="4" y="6" width="12" height="14" rx="2"/><rect x="8" y="4" width="12" height="14" rx="2"/>',
      run: () => bridgeCopy(),
    },
    {
      key: 'export',
      label: t('exportForAI'),
      description: t('exportDescription'),
      icon: '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 19h14"/>',
      run: () => bridgeDownload(),
    },
  ]

  for (const action of actions) {
    const li = document.createElement('li')
    li.setAttribute('data-bridge-action', action.key)
    li.setAttribute('aria-label', action.label)
    li.setAttribute('aria-description',
      `${action.description} · ${LAB.changes.length} ${t('changes')}`)
    li.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--theme-icon_color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${action.icon}</svg>
      <aside><figure><figcaption>
        <h2>${action.label}</h2>
        <p>${action.description}</p>
        <p class="bridge-count">${LAB.changes.length} ${t('changes')}</p>
      </figcaption></figure></aside>`
    li.addEventListener('click', event => {
      event.stopPropagation()
      action.run()
    })
    ol.appendChild(li)
  }

  // Bottom-anchored collapse control: part of the rail while expanded,
  // a freely draggable circular control after collapse.
  const colors = this.$shadow.querySelector('ol[colors]')
  let dot = null
  let lastTool = null
  let dotDragged = false
  let suppressNextClick = false
  window.addEventListener('click', event => {
    if (!suppressNextClick) return
    suppressNextClick = false
    event.preventDefault()
    event.stopPropagation()
  }, true)
  let dotDragging = false
  let dotMoved = false
  let dotStartX = 0, dotStartY = 0, dotStartLeft = 0, dotStartTop = 0
  const hitDot = event => {
    if (LAB.designVisible || !dot || dot.style.display === 'none') return false
    const box = dot.getBoundingClientRect()
    return event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom
  }
  window.addEventListener('pointerdown', event => {
    if (!hitDot(event)) return
    event.preventDefault()
    event.stopPropagation()
    dotDragging = true
    dotMoved = false
    dotStartX = event.clientX
    dotStartY = event.clientY
    dotStartLeft = parseFloat(dot.style.left) || 0
    dotStartTop = parseFloat(dot.style.top) || 0
    dot.style.cursor = 'grabbing'
  }, true)
  window.addEventListener('pointermove', event => {
    if (!dotDragging) return
    event.preventDefault()
    event.stopPropagation()
    dot.style.left = `${dotStartLeft + event.clientX - dotStartX}px`
    dot.style.top = `${dotStartTop + event.clientY - dotStartY}px`
    if (Math.hypot(event.clientX - dotStartX, event.clientY - dotStartY) > 4) dotMoved = true
  }, true)
  window.addEventListener('pointerup', event => {
    if (!dotDragging) return
    event.preventDefault()
    event.stopPropagation()
    dotDragging = false
    dot.style.cursor = 'grab'
    if (dotMoved) dotDragged = true
    else { suppressNextClick = true; expand() }
  }, true)

  const setOverlaysVisible = visible => {
    [...document.querySelectorAll('body > *')]
      .filter(el => el.tagName.startsWith('VISBUG') && el.tagName !== 'VIS-BUG')
      .forEach(el => { el.style.display = visible ? '' : 'none' })
  }

  const chevron = visible => visible
    ? '<path d="M15 5l-7 7 7 7"/>'
    : '<path d="M9 5l7 7-7 7"/>'

  const collapse = () => {
    if (!LAB.designVisible) return
    lastTool = visbug.activeTool
    visbug.deactivate_feature?.()
    visbug.selectorEngine.unselect_all?.()

    const li = colors?.querySelector('[data-bridge-toggle]')
    const rect = li?.getBoundingClientRect()
    if (!dot) {
      dot = document.createElement('button')
      dot.className = 'design-bridge-toggle'
      Object.assign(dot.style, {
        position: 'fixed', width: '36px', height: '36px', borderRadius: '50%',
        border: '1px solid #18191c', background: '#fff', color: '#18191c',
        boxShadow: '0 .25em .5em rgba(0,0,0,.25)',
        display: 'grid', placeItems: 'center', padding: '0', cursor: 'grab',
        zIndex: '2147483647',
      })
      document.body.append(dot)
    }

    if (rect) {
      dot.style.left = `${Math.round(rect.left)}px`
      dot.style.top = `${Math.round(rect.top)}px`
    }
    dot.setAttribute('aria-label', t('expandTools'))
    dot.title = t('expandTools')
    dot.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${chevron(false)}</svg>`
    dot.style.display = 'grid'

    LAB.designVisible = false
    visbug.style.display = 'none'
    setOverlaysVisible(false)
    requestAnimationFrame(() => setOverlaysVisible(false))
    document.dispatchEvent(new CustomEvent('visbug-toolbar-toggle', {detail: {visible: false}}))
  }

  const expand = () => {
    if (LAB.designVisible) return
    LAB.designVisible = true
    visbug.style.display = ''
    setOverlaysVisible(true)
    requestAnimationFrame(() => {
      if (dotDragged && dot) {
        const li = colors?.querySelector('[data-bridge-toggle]')
        const lr = li?.getBoundingClientRect()
        const dr = dot.getBoundingClientRect()
        if (lr && dr) {
          const dx = dr.left + dr.width / 2 - (lr.left + lr.width / 2)
          const dy = dr.top + dr.height / 2 - (lr.top + lr.height / 2)
          visbug.style.left = `${(parseFloat(visbug.style.left) || 0) + dx}px`
          visbug.style.top = `${(parseFloat(visbug.style.top) || 0) + dy}px`
        }
      }
      dotDragged = false
      if (dot) dot.style.display = 'none'
      if (lastTool) visbug.toolSelected(lastTool)
    })
    document.dispatchEvent(new CustomEvent('visbug-toolbar-toggle', {detail: {visible: true}}))
  }

  const toggleLi = document.createElement('li')
  toggleLi.setAttribute('data-bridge-toggle', '')
  toggleLi.setAttribute('aria-label', t('collapseTools'))
  toggleLi.setAttribute('aria-description', t('designToggleDescription'))
  toggleLi.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--theme-icon_color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="8" cy="10" r="1" fill="currentColor"/><circle cx="8" cy="14" r="1" fill="currentColor"/>
    ${chevron(true)}
  </svg>`
  toggleLi.addEventListener('click', event => {
    event.stopPropagation()
    collapse()
  })
  colors?.appendChild(toggleLi)

  window.__VISBUG_LAB__.setToolbarVisible = visible => visible ? expand() : collapse()
}

const visbug = document.createElement('vis-bug')
visbug.setAttribute('color-scheme', 'auto')

// VisBug builds demo-tip URLs from tutsBaseURL; relative paths break on nested prototype routes.
visbug.setAttribute('tutsBaseURL', new URL('./assets/tuts/', import.meta.url).href)
document.body.prepend(visbug)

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
  }
})

const propertyCapability = property => {
  if (/^padding/i.test(property)) return 'padding'
  if (/^margin/i.test(property)) return 'margin'
  if (property === 'color') return 'font'
  if (/background|fill/i.test(property)) return 'hueshift'
  if (/shadow/i.test(property)) return 'boxshadow'
  if (/transform/i.test(property)) return 'move'
  if (/position/i.test(property)) return 'position'
  if (/justify|align|flex/i.test(property)) return 'align'
  if (/text/i.test(property)) return 'text'
  if (/selected/i.test(property)) return 'search'
  if (/3d/i.test(property)) return '3d-transform'
  return 'inspector'
}

const pidOf = element => element?.dataset?.pid
  || (element ? `${element.tagName.toLowerCase()}-${[...element.parentNode.children].indexOf(element)}` : 'unknown')

const selectorOf = element => {
  if (!element) return ''
  if (element.dataset.pid) return `[data-pid="${element.dataset.pid}"]`
  const parts = []
  let node = element
  while (node && node !== document.body && parts.length < 6) {
    let part = node.tagName.toLowerCase()
    if (node.id) part += `#${node.id}`
    else if (node.className) part += `.${String(node.className).trim().split(/\s+/).join('.')}`
    parts.unshift(part)
    node = node.parentElement
  }
  return parts.join(' > ')
}

const flatten = change => change?.changes?.length ? change.changes : [change]

const normalizeValue = value => {
  const s = String(value ?? '').trim().toLowerCase()
  const hex = s.match(/^#([0-9a-f]{6})$/)
  if (hex) {
    const r = parseInt(hex[1].slice(0, 2), 16)
    const g = parseInt(hex[1].slice(2, 4), 16)
    const b = parseInt(hex[1].slice(4, 6), 16)
    return `rgb(${r}, ${g}, ${b})`
  }
  return s
}

const record = change => {
  const now = performance.now()
  for (const item of flatten(change)) {
    const element = item.element
    const property = item.property || item.attribute
      || (item.newText !== undefined ? 'textContent' : 'style')
    const value = item.newValue ?? item.newText ?? item.newPosition?.index ?? ''
    const after = property === 'textContent'
      ? element?.textContent
      : element ? getComputedStyle(element)[property] : null
    const verified = normalizeValue(after) === normalizeValue(value)
    const entry = {
      caseId: `${pidOf(element)}-${property}-${LAB.changes.length + 1}`,
      capabilityId: propertyCapability(property),
      target: {pid: pidOf(element), property, value},
      actual: {
        pid: pidOf(element), property,
        value: property === 'textContent' ? element?.textContent : value,
        selector: selectorOf(element),
      },
      origin: {
        oldValue: item.oldValue ?? item.oldText ?? null,
        newValue: value,
        computedAfter: after,
      },
      verified,
      timestamp: Date.now(),
      elapsedMs: Math.round(now - LAB.startedAt),
      ops: LAB.ops || 1,
    }
    LAB.changes.push(entry)
    if (!verified) (LAB.failures ??= []).push(entry)
  }
  updateBridgeButton()
}

const push = visbug.history.push.bind(visbug.history)
visbug.history.push = change => {
  const ok = push(change)
  if (ok) record(change)
  return ok
}

const originalExec = visbug.execCommand.bind(visbug)
visbug.execCommand = (command, context) => {
  if (!LAB.designVisible) return Promise.resolve(null)
  LAB.ops += 1
  return originalExec(command, context)
}

const exportPayload = async () => ({
  locale: LAB.locale,
  exportedAt: new Date().toISOString(),
  changeCount: LAB.changes.length,
  verifiedCount: LAB.changes.filter(c => c.verified).length,
  failedCount: (LAB.failures ?? []).length,
  failures: LAB.failures ?? [],
  changes: LAB.changes,
  instruction: t('exportInstruction'),
})

const download = payload => {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'})
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `visbug-changes-${LAB.locale}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}

const copyForAI = async () => {
  const payload = await exportPayload()
  const text = JSON.stringify(payload, null, 2)
  try { await navigator.clipboard.writeText(text) } catch {}
  return text
}

const exportForAI = async () => {
  const payload = await exportPayload()
  download(payload)
  return payload
}

const exportAndCopy = async () => {
  const payload = await exportPayload()
  download(payload)
  const text = JSON.stringify(payload, null, 2)
  try { await navigator.clipboard.writeText(text) } catch {}
  return payload
}

const cssProperty = property => property.startsWith('--') || property.includes('-')
  ? property
  : property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

/** Programmatic path: AI applies a change through the skill and gets its record back. */
const applyChange = ({ pid, property, value, capabilityId, via = 'skill-api' }) => {
  if (!LAB.designVisible) return null
  const element = document.querySelector(`[data-pid="${pid}"]`)
  if (!element) throw new Error(`pid not found: ${pid}`)
  const isText = property === 'textContent' || property === 'text'
  const oldValue = isText
    ? element.textContent
    : getComputedStyle(element)[property] || element.style[property] || ''

  const write = next => {
    if (isText) {
      element.textContent = next
      return
    }
    const css = cssProperty(property)
    if (css.startsWith('--') || css.includes('-')) element.style.setProperty(css, String(next))
    else element.style[property] = next
  }

  const change = {
    element,
    property: isText ? 'textContent' : property,
    oldValue,
    newValue: value,
    timestamp: Date.now(),
    via,
    canMerge: () => false,
    undo: () => write(oldValue),
    redo: () => write(value),
  }
  write(value)
  visbug.history.push(change)
  const record = LAB.changes.at(-1)
  return {
    pid: record.target.pid,
    property: record.target.property,
    oldValue: record.origin.oldValue,
    newValue: record.origin.newValue,
    ...record,
    capabilityId: capabilityId ?? record.capabilityId,
    via,
  }
}

const applyChanges = changes => changes.map(applyChange)
const result = () => exportPayload()

const updateBridgeButton = () => {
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
  commands: ['export-changes', 'copy-changes'],
  execute: ({query}) => {
    if (query === '/copy-changes') return copyForAI()
    if (query === '/export-changes') return exportForAI()
    return visbug.execCommand('export-html')
  },
})

bridgeCopy = copyForAI
bridgeDownload = exportForAI
updateBridgeButton()
window.__VISBUG_LAB__.copyForAI = copyForAI
window.__VISBUG_LAB__.exportForAI = exportForAI
window.__VISBUG_LAB__.apply = applyChange
window.__VISBUG_LAB__.applyBatch = applyChanges
window.__VISBUG_LAB__.result = result
