/** Change-record capability. Pure where possible; DOM work stays behind this seam. */
import { parseApplyInput, SCHEMA_VERSION } from './schema.js'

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

const computedValue = (element, property) => {
  if (!element) return null
  const style = getComputedStyle(element)
  if (style[property] !== undefined) return style[property]
  const camel = property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
  return style[camel] ?? element.style[property] ?? null
}

const cssProperty = property => property.startsWith('--') || property.includes('-')
  ? property
  : property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

export function createRecordBridge({ state, t, visbug, updateBridgeButton }) {
  const record = change => {
    const now = performance.now()
    for (const item of flatten(change)) {
      const element = item.element
      const property = item.property || item.attribute
        || (item.newText !== undefined ? 'textContent' : 'style')
      const value = item.newValue ?? item.newText ?? item.newPosition?.index ?? ''
      const after = property === 'textContent'
        ? element?.textContent
        : computedValue(element, property)
      const verified = normalizeValue(after) === normalizeValue(value)
      const entry = {
        schemaVersion: SCHEMA_VERSION,
        caseId: `${pidOf(element)}-${property}-${state.changes.length + 1}`,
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
        elapsedMs: Math.round(now - state.startedAt),
        ops: state.ops || 1,
      }
      state.changes.push(entry)
      if (!verified) (state.failures ??= []).push(entry)
    }
    updateBridgeButton()
  }

  const push = visbug.history.push.bind(visbug.history)
  visbug.history.push = change => {
    const ok = push(change)
    if (ok) record(change)
    return ok
  }

  const exportPayload = async () => ({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    changeCount: state.changes.length,
    verifiedCount: state.changes.filter(c => c.verified).length,
    failedCount: (state.failures ?? []).length,
    failures: state.failures ?? [],
    changes: state.changes,
    instruction: t('exportInstruction'),
  })

  const download = payload => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'})
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `visbug-changes-${state.locale}.json`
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

  const applyChange = input => {
    if (!state.designVisible) return null
    const parsed = parseApplyInput(input)
    if (!parsed.ok) throw new TypeError(parsed.error)
    const { pid, property, value, capabilityId, via } = parsed.value
    const element = document.querySelector(`[data-pid="${pid}"]`)
    if (!element) throw new Error(`pid not found: ${pid}`)
    const isText = property === 'textContent' || property === 'text'
    const oldValue = isText
      ? element.textContent
      : computedValue(element, property) || element.style[property] || ''

    const write = next => {
      if (isText) {
        element.textContent = String(next)
        return
      }
      element.style.setProperty(cssProperty(property), String(next))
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
    const recordEntry = state.changes.at(-1)
    return {
      pid: recordEntry.target.pid,
      property: recordEntry.target.property,
      oldValue: recordEntry.origin.oldValue,
      newValue: recordEntry.origin.newValue,
      ...recordEntry,
      capabilityId: capabilityId ?? recordEntry.capabilityId,
      via,
    }
  }

  const applyBatch = changes => {
    if (!Array.isArray(changes)) throw new TypeError('changes must be an array')
    const parsed = changes.map(parseApplyInput)
    const invalid = parsed.find(item => !item.ok)
    if (invalid) throw new TypeError(invalid.error)
    return parsed.map(item => applyChange(item.value))
  }
  const result = () => exportPayload()

  return {record, applyChange, applyBatch, result, copyForAI, exportForAI}
}
