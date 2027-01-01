export interface ScreenPoint { x: number; y: number }
export interface CameraTransform { x: number; y: number; zoom: number }
export interface PinchState { distance: number; midpoint: ScreenPoint }
export interface CameraMovementInput {
  keys: ReadonlySet<string>
  preset: 'ijkl' | 'qwsd'
  pointerOnWorld: boolean
  pointer: ScreenPoint
  width: number
  height: number
  edgeMargin?: number
}

export function screenPoint(clientX: number, clientY: number): ScreenPoint {
  return { x: clientX, y: clientY }
}

export function screenToWorldPoint(screen: ScreenPoint, camera: CameraTransform, visualOffset: ScreenPoint = { x: 0, y: 0 }): ScreenPoint {
  return {
    x: camera.x + (screen.x - visualOffset.x) / camera.zoom,
    y: camera.y + (screen.y - visualOffset.y) / camera.zoom,
  }
}

export function pinchState(first: ScreenPoint, second: ScreenPoint): PinchState {
  return {
    distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
    midpoint: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
  }
}

export function pinchUpdate(previous: PinchState, next: PinchState) {
  return {
    zoomRatio: next.distance / previous.distance,
    pan: { x: next.midpoint.x - previous.midpoint.x, y: next.midpoint.y - previous.midpoint.y }
  }
}

export function touchExceededTapThreshold(start: ScreenPoint, current: ScreenPoint, threshold = 16): boolean {
  return Math.hypot(current.x - start.x, current.y - start.y) > threshold
}

export function touchPanDelta(previous: ScreenPoint, current: ScreenPoint): ScreenPoint {
  return { x: previous.x - current.x, y: previous.y - current.y }
}

export function cameraMovementIntent(input: CameraMovementInput): ScreenPoint {
  const [up, down, left, right] = input.preset === 'ijkl'
    ? ['i', 'k', 'j', 'l']
    : ['w', 's', 'q', 'd']
  let x = 0, y = 0
  if (input.keys.has(up) || input.keys.has('arrowup')) y--
  if (input.keys.has(down) || input.keys.has('arrowdown')) y++
  if (input.keys.has(left) || input.keys.has('arrowleft')) x--
  if (input.keys.has(right) || input.keys.has('arrowright')) x++
  if (input.pointerOnWorld) {
    const margin = input.edgeMargin ?? 24
    const edgeX = input.pointer.x < margin
      ? -(margin - input.pointer.x) / margin
      : input.pointer.x > input.width - margin
        ? (input.pointer.x - (input.width - margin)) / margin
        : 0
    const edgeY = input.pointer.y < margin
      ? -(margin - input.pointer.y) / margin
      : input.pointer.y > input.height - margin
        ? (input.pointer.y - (input.height - margin)) / margin
        : 0
    x += edgeX
    y += edgeY
  }
  return { x, y }
}

/** Convert keyboard and edge-scroll intent to a time-scaled world-space camera delta. */
export function cameraMovementDelta(input: CameraMovementInput, speed: number, dt: number): ScreenPoint {
  const intent = cameraMovementIntent(input)
  const length = Math.hypot(intent.x, intent.y)
  if (length === 0 || !Number.isFinite(speed) || !Number.isFinite(dt)) return { x: 0, y: 0 }
  const distance = Math.max(0, speed) * Math.max(0, dt) / Math.max(1, length)
  return { x: intent.x * distance, y: intent.y * distance }
}

export interface TouchInputBindings {
  isNuclearObserver(x: number, y: number): boolean
  isMinimap(x: number, y: number): boolean
  nuclearStrikePending(): boolean
  moveAimMarker(x: number, y: number): void
  panMinimap(x: number, y: number): void
  zoomAt(ratio: number, x: number, y: number): void
  pan(x: number, y: number): void
  onTap(x: number, y: number): void
}

/** Own touch gesture state and DOM listeners; game actions stay with the caller. */
export class TouchInputController {
  private gesture: (ScreenPoint & { lastX: number; lastY: number; moved: boolean; minimap: boolean }) | null = null
  private pinch: PinchState | null = null
  private readonly bindings: TouchInputBindings

  constructor(canvas: HTMLCanvasElement, bindings: TouchInputBindings) {
    this.bindings = bindings
    canvas.addEventListener('touchstart', event => this.onTouchStart(event), { passive: false })
    canvas.addEventListener('touchmove', event => this.onTouchMove(event), { passive: false })
    canvas.addEventListener('touchend', event => this.onTouchEnd(event), { passive: false })
    canvas.addEventListener('touchcancel', () => this.reset())
  }

  reset() {
    this.gesture = null
    this.pinch = null
  }

  private onTouchStart(event: TouchEvent) {
    event.preventDefault()
    const touches = Array.from(event.touches)
    if (touches.length === 1) {
      const point = screenPoint(touches[0].clientX, touches[0].clientY)
      if (this.bindings.isNuclearObserver(point.x, point.y)) { this.reset(); return }
      const minimap = this.bindings.isMinimap(point.x, point.y)
      if (this.bindings.nuclearStrikePending()) this.bindings.moveAimMarker(point.x, point.y)
      this.gesture = { ...point, lastX: point.x, lastY: point.y, moved: false, minimap }
      if (minimap && !this.bindings.nuclearStrikePending()) this.bindings.panMinimap(point.x, point.y)
      this.pinch = null
      return
    }
    if (touches.length >= 2) {
      const first = screenPoint(touches[0].clientX, touches[0].clientY)
      const second = screenPoint(touches[1].clientX, touches[1].clientY)
      if ([first, second].some(point => this.bindings.isNuclearObserver(point.x, point.y))) { this.reset(); return }
      this.gesture = null
      this.pinch = pinchState(first, second)
    }
  }

  private onTouchMove(event: TouchEvent) {
    event.preventDefault()
    const touches = Array.from(event.touches)
    if (touches.length >= 2) {
      const first = screenPoint(touches[0].clientX, touches[0].clientY)
      const second = screenPoint(touches[1].clientX, touches[1].clientY)
      const next = pinchState(first, second)
      if (this.pinch) {
        const update = pinchUpdate(this.pinch, next)
        this.bindings.zoomAt(update.zoomRatio, next.midpoint.x, next.midpoint.y)
        this.bindings.pan(update.pan.x, update.pan.y)
      }
      this.pinch = next
      this.gesture = null
      return
    }
    if (touches.length === 1 && this.gesture) {
      const point = screenPoint(touches[0].clientX, touches[0].clientY)
      if (touchExceededTapThreshold(this.gesture, point)) this.gesture.moved = true
      if (this.gesture.minimap) {
        if (!this.bindings.nuclearStrikePending()) this.bindings.panMinimap(point.x, point.y)
      } else if (this.gesture.moved) {
        const delta = touchPanDelta({ x: this.gesture.lastX, y: this.gesture.lastY }, point)
        this.bindings.pan(delta.x, delta.y)
      }
      this.gesture.lastX = point.x
      this.gesture.lastY = point.y
    }
  }

  private onTouchEnd(event: TouchEvent) {
    event.preventDefault()
    if (event.touches.length === 0) {
      if (this.gesture && !this.gesture.moved) this.bindings.onTap(this.gesture.x, this.gesture.y)
      this.reset()
    } else if (event.touches.length === 1) {
      const point = screenPoint(event.touches[0].clientX, event.touches[0].clientY)
      this.gesture = { ...point, lastX: point.x, lastY: point.y, moved: true, minimap: false }
      this.pinch = null
    }
  }
}
