import test from 'node:test'
import assert from 'node:assert/strict'
import { clampTime, serializeAnimation } from '../visbug2-workbench/bridge/animation.js'

test('clampTime stays inside the animation duration', () => {
  assert.equal(clampTime(1500, 1000), 1000)
  assert.equal(clampTime(-20, 1000), 0)
  assert.equal(clampTime(400, 1000), 400)
})

test('serializeAnimation reads WAAPI timing without throwing', () => {
  const animation = {
    animationName: 'fade',
    playState: 'running',
    currentTime: 250,
    playbackRate: 1,
    constructor: {name: 'CSSAnimation'},
    effect: {getTiming: () => ({duration: 1000})},
  }
  assert.deepEqual(serializeAnimation(animation, 2), {
    index: 2,
    name: 'fade',
    playState: 'running',
    currentTime: 250,
    duration: 1000,
    playbackRate: 1,
  })
})

test('serializeAnimation tolerates missing effect data', () => {
  const info = serializeAnimation({currentTime: 10}, 0)
  assert.equal(info.duration, 0)
  assert.equal(info.currentTime, 0)
  assert.equal(info.name, 'Object')
})
