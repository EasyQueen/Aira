export type DockEdge = 'right' | 'top'

export interface PhysicalPoint {
  x: number
  y: number
}

export interface PhysicalRect {
  position: PhysicalPoint
  size: { width: number; height: number }
}

export interface LogicalDimensions {
  width: number
  height: number
}

export const DOCK_THICKNESS = 52
export const DOCK_SHOULDER_PADDING = 44
export const DOCK_BADGE_SIZE = 40
export const DOCK_BADGE_GAP = 5
export const DOCK_EMPTY_RIGHT_HEIGHT = 120
export const DOCK_EMPTY_TOP_WIDTH = 184
export const TOP_SNAP_ZONE_LOGICAL = 96
export const TOP_WINDOW_SNAP_ZONE_LOGICAL = 24

export function normalizeDockEdge(value: unknown): DockEdge {
  return value === 'top' ? 'top' : 'right'
}

export function computeDockWindowSize(
  edge: DockEdge,
  itemCount: number,
  maxLogicalSpan?: number,
): LogicalDimensions {
  if (itemCount <= 0) {
    if (edge === 'top') {
      const width =
        typeof maxLogicalSpan === 'number' && Number.isFinite(maxLogicalSpan) && maxLogicalSpan >= 120
          ? Math.min(DOCK_EMPTY_TOP_WIDTH, Math.floor(maxLogicalSpan))
          : DOCK_EMPTY_TOP_WIDTH
      return { width, height: DOCK_THICKNESS }
    }
    return { width: DOCK_THICKNESS, height: DOCK_EMPTY_RIGHT_HEIGHT }
  }

  // 44px start flare/padding + count * 40px badge + (count - 1) * 5px gap + 44px end flare/padding
  const naturalSpan =
    DOCK_SHOULDER_PADDING * 2 +
    itemCount * DOCK_BADGE_SIZE +
    (itemCount - 1) * DOCK_BADGE_GAP

  const minSpan = DOCK_SHOULDER_PADDING * 2 + DOCK_BADGE_SIZE
  const span =
    typeof maxLogicalSpan === 'number' && Number.isFinite(maxLogicalSpan) && maxLogicalSpan >= minSpan
      ? Math.min(naturalSpan, Math.floor(maxLogicalSpan))
      : naturalSpan

  return edge === 'top'
    ? { width: span, height: DOCK_THICKNESS }
    : { width: DOCK_THICKNESS, height: span }
}

export function generateDockPath(w: number, h: number, edge: DockEdge = 'right'): string {
  if (edge === 'top') {
    // Mirror the vertical edge-docked profile onto the top screen edge:
    // horizontal tangent along y=0, smooth shoulders curving down to y=h,
    // and top fill extended past y=0 so the top stroke is clipped off-screen.
    const y = (value: number) => Number(((value / 52) * h).toFixed(2))
    const outside = -2
    const right = (value: number) => w - value

    return [
      `M 0 0`,
      `C 12 0, 22 ${y(13)}, 22 ${y(27)}`,
      `C 22 ${y(39)}, 28 ${y(49)}, 38 ${y(51)}`,
      `C 43 ${h}, 48 ${h}, 52 ${h}`,
      `L ${right(52)} ${h}`,
      `C ${right(48)} ${h}, ${right(43)} ${h}, ${right(38)} ${y(51)}`,
      `C ${right(28)} ${y(49)}, ${right(22)} ${y(39)}, ${right(22)} ${y(27)}`,
      `C ${right(22)} ${y(13)}, ${right(12)} 0, ${w} 0`,
      `L ${w} ${outside}`,
      `L 0 ${outside}`,
      `Z`,
    ].join(' ')
  }

  // Let each shoulder taper smoothly into the screen edge. The vertical
  // tangent at either end avoids a hard corner; the lower half mirrors it.
  // The screen-side edge runs straight just past the window so the fill covers
  // the last pixel column and its stroke is clipped off-screen.
  const x = (value: number) => Number(((value / 52) * w).toFixed(2))
  const outside = w + 2
  const bottom = (value: number) => h - value

  return [
    `M ${w} 0`,
    `C ${w} 12, ${x(39)} 22, ${x(25)} 22`,
    `C ${x(13)} 22, ${x(3)} 28, ${x(1)} 38`,
    `C 0 43, 0 48, 0 52`,
    `L 0 ${bottom(52)}`,
    `C 0 ${bottom(48)}, 0 ${bottom(43)}, ${x(1)} ${bottom(38)}`,
    `C ${x(3)} ${bottom(28)}, ${x(13)} ${bottom(22)}, ${x(25)} ${bottom(22)}`,
    `C ${x(39)} ${bottom(22)}, ${w} ${bottom(12)}, ${w} ${h}`,
    `L ${outside} ${h}`,
    `L ${outside} 0`,
    `Z`,
  ].join(' ')
}

export interface DropDockInput {
  previousEdge: DockEdge
  area: PhysicalRect
  scaleFactor: number
  pointer: PhysicalPoint
  dragStartWindow: PhysicalPoint
  dragStartCursor: PhysicalPoint
  rightWindowSize: LogicalDimensions
  topWindowSize: LogicalDimensions
}

export interface DropDockResult {
  edge: DockEdge
  x?: number
  y?: number
}

export function resolveDropDock(input: DropDockInput): DropDockResult {
  const scale = input.scaleFactor || 1
  const area = input.area
  const dropWindowX = input.dragStartWindow.x + (input.pointer.x - input.dragStartCursor.x)
  const dropWindowY = input.dragStartWindow.y + (input.pointer.y - input.dragStartCursor.y)

  const distTop = Math.max(0, input.pointer.y - area.position.y)
  const distRight = Math.max(0, area.position.x + area.size.width - input.pointer.x)
  const windowTopDist = dropWindowY - area.position.y

  const topZone = Math.round(TOP_SNAP_ZONE_LOGICAL * scale)
  const windowTopZone = Math.round(TOP_WINDOW_SNAP_ZONE_LOGICAL * scale)
  const nearTop = distTop <= topZone || windowTopDist <= windowTopZone
  const edge: DockEdge = nearTop && distTop <= distRight ? 'top' : 'right'

  if (edge === 'top') {
    const winW = Math.round(input.topWindowSize.width * scale)
    const maxX = Math.max(area.position.x, area.position.x + area.size.width - winW)
    const rawX = input.previousEdge === 'top' ? dropWindowX : input.pointer.x - winW / 2
    const finalX = Math.round(Math.max(area.position.x, Math.min(maxX, rawX)))
    return { edge: 'top', x: finalX }
  }

  const winH = Math.round(input.rightWindowSize.height * scale)
  const maxY = Math.max(area.position.y, area.position.y + area.size.height - winH)
  const rawY = input.previousEdge === 'right' ? dropWindowY : input.pointer.y - winH / 2
  const finalY = Math.round(Math.max(area.position.y, Math.min(maxY, rawY)))
  return { edge: 'right', y: finalY }
}

export interface AnchorPositionInput {
  edge: DockEdge
  area: PhysicalRect
  scaleFactor: number
  windowPhysicalSize: { width: number; height: number }
  savedX?: number
  savedY?: number
  hasSavedMonitor: boolean
}

export function computeAnchoredPosition(input: AnchorPositionInput): PhysicalPoint {
  const scale = input.scaleFactor || 1
  const area = input.area
  const winW = input.windowPhysicalSize.width
  const winH = input.windowPhysicalSize.height

  if (input.edge === 'top') {
    const maxX = Math.max(area.position.x, area.position.x + area.size.width - winW)
    let targetX: number
    if (typeof input.savedX === 'number' && Number.isFinite(input.savedX)) {
      const savedX = input.hasSavedMonitor ? input.savedX : input.savedX * scale
      targetX = Math.round(Math.max(area.position.x, Math.min(maxX, savedX)))
    } else {
      targetX = Math.round(area.position.x + (maxX - area.position.x) / 2)
    }
    return { x: targetX, y: area.position.y }
  }

  const targetX = area.position.x + area.size.width - winW
  const maxY = Math.max(area.position.y, area.position.y + area.size.height - winH)
  let targetY: number
  if (typeof input.savedY === 'number' && Number.isFinite(input.savedY)) {
    // Older settings stored logical Y. New positions use physical pixels.
    const savedY = input.hasSavedMonitor ? input.savedY : input.savedY * scale
    targetY = Math.round(Math.max(area.position.y, Math.min(maxY, savedY)))
  } else {
    targetY = Math.round(area.position.y + (maxY - area.position.y) / 2)
  }
  return { x: targetX, y: targetY }
}
