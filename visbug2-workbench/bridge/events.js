const pointerEvents = new Set(['pointerdown', 'pointermove', 'pointerup',
  'mousedown', 'mousemove', 'mouseup', 'click'])

const wrapTarget = (target, state) => {
  const originalAdd = target.addEventListener.bind(target)
  target.addEventListener = function (type, listener, options) {
    if (!pointerEvents.has(type)) return originalAdd.call(this, type, listener, options)
    const wrapped = event => {
      if (!state.designVisible) return
      return typeof listener === 'function'
        ? listener.call(this, event)
        : listener.handleEvent?.(event)
    }
    return originalAdd.call(this, type, wrapped, options)
  }
}

export function installPointerGating(state) {
  wrapTarget(document, state)
  wrapTarget(document.body, state)
}
