/** Animation inspection and control through the Web Animations API. */

export const clampTime = (time, duration) => {
  const max = Number.isFinite(duration) ? Math.max(0, duration) : 0
  const value = Number.isFinite(time) ? time : 0
  return Math.min(max, Math.max(0, value))
}

export function serializeAnimation(animation, index = 0) {
  const timing = animation.effect?.getTiming?.() ?? {}
  const duration = Number.isFinite(timing.duration) ? timing.duration : 0
  return {
    index,
    name: animation.animationName || animation.constructor?.name || 'Animation',
    playState: animation.playState || 'idle',
    currentTime: Math.round(clampTime(Number(animation.currentTime) || 0, duration)),
    duration: Math.round(duration),
    playbackRate: animation.playbackRate ?? 1,
  }
}

export function createAnimationInspector({ t, visbug }) {
  let panel = null
  let currentPid = null

  const animationsFor = pid => {
    const element = pid ? document.querySelector(`[data-pid="${pid}"]`) : null
    const list = element?.getAnimations?.({subtree: true}) ?? document.getAnimations?.() ?? []
    return [...list]
  }

  const render = () => {
    if (!panel) return
    const rows = animationsFor(currentPid)
    const target = panel.querySelector('.anim-target')
    if (target) target.textContent = currentPid || '—'
    const list = panel.querySelector('.anim-list')
    if (!list) return
    list.replaceChildren()
    if (!rows.length) {
      const empty = document.createElement('div')
      empty.className = 'anim-empty'
      empty.textContent = t('noAnimations')
      list.append(empty)
      return
    }
    rows.forEach((animation, index) => {
      const info = serializeAnimation(animation, index)
      const row = document.createElement('div')
      row.className = 'anim-row'
      row.innerHTML = `
        <div class="anim-meta"><span class="anim-name"></span><span class="anim-state"></span></div>
        <div class="anim-controls">
          <button type="button" class="anim-toggle"></button>
          <input type="range" class="anim-scrub" min="0" max="100" value="0">
          <span class="anim-time"></span>
        </div>`
      row.querySelector('.anim-name').textContent = info.name
      row.querySelector('.anim-state').textContent = info.playState
      const toggle = row.querySelector('.anim-toggle')
      const scrub = row.querySelector('.anim-scrub')
      const time = row.querySelector('.anim-time')
      toggle.textContent = info.playState === 'running' ? t('pauseAnimation') : t('playAnimation')
      scrub.value = info.duration ? String(Math.round(info.currentTime / info.duration * 100)) : '0'
      time.textContent = `${info.currentTime} / ${info.duration}`
      toggle.addEventListener('click', () => {
        if (animation.playState === 'running') animation.pause()
        else animation.play()
        render()
      })
      scrub.addEventListener('input', () => {
        animation.currentTime = Number(scrub.value) / 100 * info.duration
        render()
      })
      list.append(row)
    })
  }

  const open = pid => {
    currentPid = pid ?? visbug.selectorEngine.selection()?.[0]?.dataset?.pid ?? null
    if (!panel) {
      panel = document.createElement('aside')
      panel.className = 'visbug-animation-panel'
      panel.innerHTML = `
        <div class="anim-header"><strong></strong><button type="button" class="anim-close" aria-label="${t('closePanel')}">×</button></div>
        <div class="anim-target-line">${t('animationTarget')}: <span class="anim-target"></span></div>
        <div class="anim-list"></div>`
      panel.querySelector('strong').textContent = t('animationInspector')
      Object.assign(panel.style, {
        position: 'fixed', left: '118px', top: '265px', width: '280px',
        zIndex: '2147483000', background: '#2d2f33', color: '#e9ecef',
        borderRadius: '12px', padding: '12px', font: '12px/1.5 system-ui, sans-serif',
        boxShadow: '0 .5em 1em rgba(0,0,0,.3)', display: 'none',
      })
      const style = document.createElement('style')
      style.textContent = `
        .visbug-animation-panel .anim-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; }
        .visbug-animation-panel .anim-close { background:transparent; border:0; color:inherit; cursor:pointer; font-size:18px; }
        .visbug-animation-panel .anim-target { display:inline; color:#ff4cf1; }
        .visbug-animation-panel .anim-row { margin-top:8px; padding-top:8px; border-top:1px solid #55585e; }
        .visbug-animation-panel .anim-meta, .visbug-animation-panel .anim-controls { display:flex; justify-content:space-between; gap:8px; align-items:center; }
        .visbug-animation-panel button { background:#e9ecef; color:#18191c; border:0; border-radius:6px; padding:2px 8px; cursor:pointer; }
        .visbug-animation-panel input[type=range] { flex:1; min-width:0; }
        .visbug-animation-panel .anim-empty { opacity:.7; padding:8px 0; }
        @media (prefers-reduced-motion: reduce) { .visbug-animation-panel * { transition:none !important; animation:none !important; } }
      `
      document.head.append(style)
      panel.querySelector('.anim-close').addEventListener('click', () => close())
      document.body.append(panel)
    }
    const show = () => { panel.style.display = 'block'; render() }
    if (document.startViewTransition
      && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(show)
    } else show()
    return inspect(pid)
  }

  const close = () => { if (panel) panel.style.display = 'none' }
  const inspect = pid => animationsFor(pid ?? currentPid).map(serializeAnimation)
  const control = (index, action, time) => {
    const animation = animationsFor(currentPid)[index]
    if (!animation) return null
    if (action === 'play') animation.play()
    else if (action === 'pause') animation.pause()
    else if (action === 'scrub') animation.currentTime = clampTime(time, serializeAnimation(animation, index).duration)
    render()
    return serializeAnimation(animation, index)
  }

  visbug.selectorEngine.onSelectedUpdate(elements => {
    if (!panel || panel.style.display === 'none') return
    currentPid = elements?.[0]?.dataset?.pid ?? null
    render()
  })

  return {open, close, inspect, control, render}
}
