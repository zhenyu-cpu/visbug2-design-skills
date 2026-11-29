/** Change-record capability. Pure where possible; DOM work stays behind this seam. */
import { parseApplyInput, parseShapeInput, SCHEMA_VERSION } from './schema.js'

const propertyCapability = property => {
  if (/^padding/i.test(property)) return 'padding'
  if (/^margin/i.test(property)) return 'margin'
  if (property === 'color') return 'font'
  if (/background|fill/i.test(property)) return 'hueshift'
  if (/shadow/i.test(property)) return 'boxshadow'
  if (/transform/i.test(property)) return 'move'
  if (/position/i.test(property)) return 'position'
  if (/justify|align|flex|place/i.test(property)) return 'align'
  if (/text/i.test(property)) return 'text'
  if (/selected/i.test(property)) return 'search'
  if (/3d/i.test(property)) return '3d-transform'
  if (property.startsWith('--ring')) return 'shape-ring'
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

const sourceHintOf = element => element?.dataset?.source
  || element?.closest?.('[data-source]')?.dataset?.source
  || null

const anchorOf = element => {
  if (!element) return {pid: 'unknown', selector: '', source: null, signature: null}
  const classes = String(element.className ?? '').trim().split(/\s+/).filter(Boolean).join('.')
  const text = String(element.textContent ?? '').trim().slice(0, 24)
  return {
    pid: pidOf(element),
    selector: selectorOf(element),
    source: sourceHintOf(element),
    signature: `${element.tagName.toLowerCase()}${classes ? `.${classes}` : ''}:${text}`,
  }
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
  if (property.startsWith('--')) {
    return style.getPropertyValue(property).trim() || element.style?.getPropertyValue?.(property).trim() || null
  }
  if (style[property] !== undefined) return style[property]
  const camel = property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())
  return style[camel] ?? element.style?.[property] ?? null
}

const cssProperty = property => property.startsWith('--') || property.includes('-')
  ? property
  : property.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)

const isTextProperty = property => property === 'textContent' || property === 'text'

const readValue = (element, property) => isTextProperty(property)
  ? element?.textContent ?? ''
  : computedValue(element, property) ?? ''

const writeValue = (element, property, value) => {
  if (isTextProperty(property)) {
    element.textContent = String(value)
    return
  }
  element.style.setProperty(cssProperty(property), String(value))
}

const resolveElement = pid => document.querySelector(`[data-pid="${pid}"]`)

const MAX_REBINDS = 30

const anchorCandidates = () => typeof document === 'undefined' || !document.querySelectorAll
  ? []
  : [...document.querySelectorAll('[data-pid], [data-vb-id], [data-source]')]

export function createRecordBridge({ state, t, visbug, updateBridgeButton }) {
  const anchorElements = new WeakMap()
  const record = change => {
    const now = performance.now()
    for (const item of flatten(change)) {
      const element = item.element
      const property = item.property || item.attribute
      || (item.newText !== undefined ? 'textContent' : 'style')
      const value = item.newValue ?? item.newText ?? item.newPosition?.index ?? ''
      const after = isTextProperty(property)
        ? element?.textContent
        : computedValue(element, property)
      const verified = normalizeValue(after) === normalizeValue(value)
      const entry = {
        schemaVersion: SCHEMA_VERSION,
        caseId: `${pidOf(element)}-${property}-${state.changes.length + 1}`,
        capabilityId: item.capabilityId || propertyCapability(property),
        intent: item.intent ?? null,
        target: {pid: pidOf(element), property, value},
        actual: {
          pid: pidOf(element), property,
          value: isTextProperty(property) ? element?.textContent : value,
          selector: selectorOf(element),
          source: sourceHintOf(element),
        },
        anchor: anchorOf(element),
        anchorStatus: 'live',
        rebindCount: 0,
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
      anchorElements.set(entry, element)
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

  const markLost = entry => {
    if (entry.anchorStatus === 'lost') return
    entry.anchorStatus = 'lost'
    entry.failureReason = 'anchor-lost'
    entry.verified = false
    entry.origin.computedAfter = null
    if (!(state.failures ?? []).includes(entry)) (state.failures ??= []).push(entry)
  }

  const reapplyAnchor = (entry, element) => {
    writeValue(element, entry.target.property, entry.target.value)
    entry.origin.computedAfter = computedValue(element, entry.target.property)
    entry.verified = normalizeValue(entry.origin.computedAfter) === normalizeValue(entry.target.value)
    if (!entry.verified) markLost(entry)
  }

  const anchorStatus = () => {
    const entries = state.changes
    return {
      live: entries.filter(entry => !entry.anchorStatus || entry.anchorStatus === 'live').length,
      rebound: entries.filter(entry => entry.anchorStatus === 'rebound').length,
      lost: entries.filter(entry => entry.anchorStatus === 'lost').length,
    }
  }

  const rebindAnchors = () => {
    let changed = false
    for (const entry of state.changes) {
      if (entry.anchorStatus === 'lost' || !entry.anchor) continue
      const current = anchorElements.get(entry)
      if (current && current.isConnected !== false && current.dataset?.pid === entry.anchor.pid) continue

      let candidate = null
      if (entry.anchor.selector && typeof document !== 'undefined') {
        try { candidate = document.querySelector(entry.anchor.selector) } catch {}
      }
      const sameIdentity = candidate && candidate.isConnected !== false
        && candidate.dataset?.pid === entry.anchor.pid
        && sourceHintOf(candidate) === entry.anchor.source
      if (!sameIdentity) {
        const matches = anchorCandidates().filter(node =>
          node.isConnected !== false && anchorOf(node).signature === entry.anchor.signature)
        candidate = matches.length === 1 ? matches[0] : null
      }
      if (!candidate || candidate.isConnected === false) {
        markLost(entry)
        changed = true
        continue
      }

      const count = (entry.rebindCount ?? 0) + 1
      if (count > MAX_REBINDS) {
        markLost(entry)
        changed = true
        continue
      }

      anchorElements.set(entry, candidate)
      entry.anchor = anchorOf(candidate)
      entry.target.pid = entry.anchor.pid
      entry.actual.pid = entry.anchor.pid
      entry.actual.selector = entry.anchor.selector
      entry.actual.source = entry.anchor.source
      entry.rebindCount = count
      entry.anchorStatus = 'rebound'
      try { reapplyAnchor(entry, candidate) } catch { markLost(entry) }
      changed = true
    }
    if (changed) updateBridgeButton()
    return anchorStatus()
  }

  const installAnchorObserver = () => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body) return null
    let scheduled = false
    const observer = new MutationObserver(() => {
      if (scheduled) return
      scheduled = true
      const defer = typeof queueMicrotask === 'function' ? queueMicrotask : fn => setTimeout(fn, 0)
      defer(() => {
        scheduled = false
        rebindAnchors()
      })
    })
    observer.observe(document.body, {childList: true, subtree: true, characterData: true})
    return observer
  }

  const briefForAI = () => {
    const lines = [t('briefTitle')]
    if (!state.changes.length) {
      lines.push(t('briefNoChanges'))
      return lines.join('\n')
    }
    for (const change of state.changes) {
      const anchor = change.anchor ?? {}
      lines.push(`- ${t('briefTarget')}: ${change.target.pid} ${change.target.property} `
        + `${change.origin.oldValue} → ${change.origin.newValue}`)
      if (anchor.selector) lines.push(`  ${t('briefAnchor')}: ${anchor.selector}`)
      if (anchor.source) lines.push(`  ${t('briefSource')}: ${anchor.source}`)
      lines.push(`  ${t('briefVerified')}: ${change.verified}`)
      if (change.anchorStatus && change.anchorStatus !== 'live') {
        lines.push(`  ${t('briefAnchorStatus')}: ${change.anchorStatus}`)
      }
      if (change.intent) lines.push(`  intent: ${JSON.stringify(change.intent)}`)
    }
    return lines.join('\n')
  }

  const exportPayload = async () => ({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    changeCount: state.changes.length,
    verifiedCount: state.changes.filter(c => c.verified).length,
    failedCount: (state.failures ?? []).length,
    failures: state.failures ?? [],
    changes: state.changes,
    brief: briefForAI(),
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
    const {pid, property, value, capabilityId, via} = parsed.value
    const element = resolveElement(pid)
    if (!element) throw new Error(`pid not found: ${pid}`)
    const normalizedProperty = isTextProperty(property) ? 'textContent' : property
    const oldValue = readValue(element, normalizedProperty)
    const change = {
      element,
      property: normalizedProperty,
      oldValue,
      newValue: value,
      timestamp: Date.now(),
      via,
      canMerge: () => false,
      undo: () => writeValue(element, normalizedProperty, oldValue),
      redo: () => writeValue(element, normalizedProperty, value),
    }
    if (capabilityId) change.capabilityId = capabilityId
    writeValue(element, normalizedProperty, value)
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
    if (!state.designVisible) return null
    if (!Array.isArray(changes)) throw new TypeError('changes must be an array')
    const parsed = changes.map(parseApplyInput)
    const invalid = parsed.find(item => !item.ok)
    if (invalid) throw new TypeError(invalid.error)

    const prepared = parsed.map(item => {
      const {pid, property, value, capabilityId, via} = item.value
      const element = resolveElement(pid)
      if (!element) throw new Error(`pid not found: ${pid}`)
      const normalizedProperty = isTextProperty(property) ? 'textContent' : property
      return {
        element,
        property: normalizedProperty,
        value,
        oldValue: readValue(element, normalizedProperty),
        capabilityId,
        via,
      }
    })

    const restore = () => {
      for (const item of [...prepared].reverse()) {
        try { writeValue(item.element, item.property, item.oldValue) } catch {}
      }
    }

    const before = state.changes.length
    try {
      for (const item of prepared) writeValue(item.element, item.property, item.value)
    } catch (error) {
      restore()
      throw error
    }

    const changeItems = prepared.map((item, index) => ({
      element: item.element,
      property: item.property,
      oldValue: item.oldValue,
      newValue: item.value,
      capabilityId: item.capabilityId,
      intent: item.intent ?? changes[index]?.intent ?? null,
      via: item.via,
    }))
    const change = {
      changes: changeItems,
      property: 'batch',
      oldValue: '',
      newValue: '',
      timestamp: Date.now(),
      via: 'skill-api-batch',
      canMerge: () => false,
      undo: () => restore(),
      redo: () => prepared.forEach(item => writeValue(item.element, item.property, item.value)),
    }
    visbug.history.push(change)
    return state.changes.slice(before)
  }

  const shape = input => {
    const parsed = parseShapeInput(input)
    if (!parsed.ok) throw new TypeError(parsed.error)
    const {pid, kind, writes, capabilityId, params, via} = parsed.value
    const element = resolveElement(pid)
    if (!element) throw new Error(`pid not found: ${pid}`)

    let finalWrites = writes
    if (kind === 'ring' && !computedValue(element, '--ring-progress')) {
      const style = getComputedStyle(element)
      const progress = params.progress ?? '0%'
      const fill = params.fill || style.getPropertyValue('--accent').trim() || '#0b6e75'
      const track = params.track || style.getPropertyValue('--accent-soft').trim() || '#e3f2ef'
      finalWrites = [{
        property: 'background',
        value: `conic-gradient(${fill} 0 ${progress}, ${track} ${progress} 100%)`,
      }]
      if (params.thickness) finalWrites.push({property: 'padding', value: params.thickness})
    }

    const targets = finalWrites.map(write => ({
      pid,
      property: write.property,
      value: write.value,
      capabilityId,
      intent: {kind, ...params},
      via,
    }))
    if (kind === 'ring' && params.label !== undefined) {
      const labelPid = element.querySelector?.('[data-role="ring-value"]')?.dataset?.pid
      if (labelPid) {
        targets.push({
          pid: labelPid,
          property: 'textContent',
          value: params.label,
          capabilityId,
          intent: {kind, ...params},
          via,
        })
      }
    }
    return applyBatch(targets)
  }

  const shapeSnapshot = pid => {
    const element = resolveElement(pid)
    if (!element) return null
    const style = getComputedStyle(element)
    let beforeInset = null
    try { beforeInset = getComputedStyle(element, '::before').inset } catch {}
    return {
      pid,
      anchor: anchorOf(element),
      width: style.width,
      height: style.height,
      borderRadius: style.borderRadius,
      backgroundImage: style.backgroundImage,
      ring: {
        progress: style.getPropertyValue('--ring-progress').trim() || null,
        fill: style.getPropertyValue('--ring-fill').trim() || null,
        track: style.getPropertyValue('--ring-track').trim() || null,
        thickness: style.getPropertyValue('--ring-thickness').trim() || null,
      },
      beforeInset,
    }
  }

  const undo = () => visbug.history.undo()
  const redo = () => visbug.history.redo()
  const result = () => exportPayload()
  installAnchorObserver()

  return {
    record,
    applyChange,
    applyBatch,
    shape,
    briefForAI,
    rebindAnchors,
    anchorStatus,
    undo,
    redo,
    result,
    copyForAI,
    exportForAI,
  }
}
