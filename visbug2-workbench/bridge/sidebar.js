/** Sidebar UI: bridge actions, bottom collapse control, draggable collapsed dot. */

export function installSidebar({ VisBugCE, visbug, state, t, copy, export: exportRecord, animation }) {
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
        key: 'animation',
        label: t('animationTools'),
        description: t('animationDescription'),
        icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M14 5v14M3 10h18M3 15h18"/>',
        run: () => animation(),
      },
      {
        key: 'copy',
        label: t('copyForAI'),
        description: t('copyDescription'),
        icon: '<rect x="4" y="6" width="12" height="14" rx="2"/><rect x="8" y="4" width="12" height="14" rx="2"/>',
        run: () => copy(),
      },
      {
        key: 'export',
        label: t('exportForAI'),
        description: t('exportDescription'),
        icon: '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 19h14"/>',
        run: () => exportRecord(),
      },
    ]

    for (const action of actions) {
      const li = document.createElement('li')
      li.setAttribute('data-bridge-action', action.key)
      li.setAttribute('aria-label', action.label)
      li.setAttribute('aria-description',
        `${action.description} · ${state.changes.length} ${t('changes')}`)
      li.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="var(--theme-icon_color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${action.icon}</svg>
        <aside><figure><figcaption>
          <h2>${action.label}</h2>
          <p>${action.description}</p>
          <p class="bridge-count">${state.changes.length} ${t('changes')}</p>
        </figcaption></figure></aside>`
      li.addEventListener('click', event => {
        event.stopPropagation()
        action.run()
      })
      ol.appendChild(li)
    }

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
      if (state.designVisible || !dot || dot.style.display === 'none') return false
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
      if (!state.designVisible) return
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

      state.designVisible = false
      visbug.style.display = 'none'
      setOverlaysVisible(false)
      requestAnimationFrame(() => setOverlaysVisible(false))
      document.dispatchEvent(new CustomEvent('visbug-toolbar-toggle', {detail: {visible: false}}))
    }

    const expand = () => {
      if (state.designVisible) return
      state.designVisible = true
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
}
