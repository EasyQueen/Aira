import assert from 'node:assert/strict'
import test from 'node:test'
import {
  computeAnchoredPosition,
  computeDockWindowSize,
  generateDockPath,
  normalizeDockEdge,
  resolveDropDock,
} from '../src/dockLayout.ts'

const area1080p = {
  position: { x: 0, y: 0 },
  size: { width: 1920, height: 1040 },
}

test('normalizeDockEdge defaults unknown values to right', () => {
  assert.equal(normalizeDockEdge('top'), 'top')
  assert.equal(normalizeDockEdge('right'), 'right')
  assert.equal(normalizeDockEdge(undefined), 'right')
  assert.equal(normalizeDockEdge('left'), 'right')
})

test('computeDockWindowSize swaps orientation between right and top docks', () => {
  assert.deepEqual(computeDockWindowSize('right', 5), { width: 52, height: 308 })
  assert.deepEqual(computeDockWindowSize('top', 5), { width: 308, height: 52 })
  assert.deepEqual(computeDockWindowSize('right', 0), { width: 52, height: 120 })
  assert.deepEqual(computeDockWindowSize('top', 0), { width: 184, height: 52 })
})

test('computeDockWindowSize clamps wide top dock to monitor logical width', () => {
  assert.deepEqual(computeDockWindowSize('top', 20, 800), { width: 800, height: 52 })
  assert.deepEqual(computeDockWindowSize('top', 5, 800), { width: 308, height: 52 })
})

test('generateDockPath extends past screen edge with zero gap for both orientations', () => {
  const rightPath = generateDockPath(52, 308, 'right')
  assert.ok(rightPath.startsWith('M 52 0'))
  assert.ok(rightPath.includes('L 54 308 L 54 0 Z'))

  const topPath = generateDockPath(308, 52, 'top')
  assert.ok(topPath.startsWith('M 0 0'))
  assert.ok(topPath.includes('L 256 52'))
  assert.ok(topPath.includes('L 308 -2 L 0 -2 Z'))
})

test('dragging near top edge snaps to top and centers horizontal dock on cursor', () => {
  const result = resolveDropDock({
    previousEdge: 'right',
    area: area1080p,
    scaleFactor: 1,
    pointer: { x: 960, y: 40 },
    dragStartWindow: { x: 1868, y: 360 },
    dragStartCursor: { x: 1894, y: 450 },
    rightWindowSize: { width: 52, height: 308 },
    topWindowSize: { width: 308, height: 52 },
  })
  assert.equal(result.edge, 'top')
  assert.equal(result.x, 806)
})

test('dragging vertically along the right edge near top-right corner stays docked right', () => {
  const result = resolveDropDock({
    previousEdge: 'right',
    area: area1080p,
    scaleFactor: 1,
    pointer: { x: 1895, y: 60 },
    dragStartWindow: { x: 1868, y: 360 },
    dragStartCursor: { x: 1895, y: 420 },
    rightWindowSize: { width: 52, height: 308 },
    topWindowSize: { width: 308, height: 52 },
  })
  assert.equal(result.edge, 'right')
  assert.equal(result.y, 0)
})

test('sliding horizontally while already docked at top preserves grab offset', () => {
  const result = resolveDropDock({
    previousEdge: 'top',
    area: area1080p,
    scaleFactor: 1,
    pointer: { x: 600, y: 26 },
    dragStartWindow: { x: 800, y: 0 },
    dragStartCursor: { x: 900, y: 26 },
    rightWindowSize: { width: 52, height: 308 },
    topWindowSize: { width: 308, height: 52 },
  })
  assert.equal(result.edge, 'top')
  assert.equal(result.x, 500)
})

test('dragging down away from top edge returns dock to right edge', () => {
  const result = resolveDropDock({
    previousEdge: 'top',
    area: area1080p,
    scaleFactor: 1,
    pointer: { x: 900, y: 400 },
    dragStartWindow: { x: 800, y: 0 },
    dragStartCursor: { x: 900, y: 26 },
    rightWindowSize: { width: 52, height: 308 },
    topWindowSize: { width: 308, height: 52 },
  })
  assert.equal(result.edge, 'right')
  assert.equal(result.y, 246)
})

test('computeAnchoredPosition places top dock at workArea.y and clamps x on secondary monitor', () => {
  const secondary = {
    position: { x: -1920, y: 0 },
    size: { width: 1920, height: 1080 },
  }
  const pos = computeAnchoredPosition({
    edge: 'top',
    area: secondary,
    scaleFactor: 1.5,
    windowPhysicalSize: { width: 462, height: 78 },
    savedX: -1200,
    hasSavedMonitor: true,
  })
  assert.deepEqual(pos, { x: -1200, y: 0 })

  const clamped = computeAnchoredPosition({
    edge: 'top',
    area: secondary,
    scaleFactor: 1.5,
    windowPhysicalSize: { width: 462, height: 78 },
    savedX: -100,
    hasSavedMonitor: true,
  })
  assert.deepEqual(clamped, { x: -462, y: 0 })
})
