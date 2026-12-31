import { GAME_CONFIG } from '../config/gameConfig'
import type { ControlState, VehicleTelemetry } from '../types/game'

/**
 * High-frequency mutable state shared between physics, camera, vehicle visuals, and minimap
 * to avoid React re-renders inside the 60fps Three.js frame loop.
 */
export const liveTelemetry: VehicleTelemetry = {
  speedKmh: 0,
  speedMs: 0,
  forwardSpeedMs: 0,
  gear: 'N',
  rpmNormalized: 0.14,
  steerAngle: 0,
  braking: false,
  reversing: false,
  throttle: 0,
  positionX: GAME_CONFIG.vehicle.spawnPosition[0],
  positionY: GAME_CONFIG.vehicle.bodyCenterY,
  positionZ: GAME_CONFIG.vehicle.spawnPosition[2],
  yaw: GAME_CONFIG.vehicle.spawnYaw,
  pitch: 0,
  roll: 0,
  wheelSpin: 0,
  resetCount: 0,
}

export const liveControls: ControlState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  brake: false,
}

let pendingReset = false

export function requestVehicleReset(): void {
  pendingReset = true
}

export function consumeVehicleReset(): boolean {
  if (!pendingReset) return false
  pendingReset = false
  return true
}

export function resetLiveTelemetry(): void {
  liveTelemetry.speedKmh = 0
  liveTelemetry.speedMs = 0
  liveTelemetry.forwardSpeedMs = 0
  liveTelemetry.gear = 'N'
  liveTelemetry.rpmNormalized = 0.14
  liveTelemetry.steerAngle = 0
  liveTelemetry.braking = false
  liveTelemetry.reversing = false
  liveTelemetry.throttle = 0
  liveTelemetry.positionX = GAME_CONFIG.vehicle.spawnPosition[0]
  liveTelemetry.positionY = GAME_CONFIG.vehicle.bodyCenterY
  liveTelemetry.positionZ = GAME_CONFIG.vehicle.spawnPosition[2]
  liveTelemetry.yaw = GAME_CONFIG.vehicle.spawnYaw
  liveTelemetry.pitch = 0
  liveTelemetry.roll = 0
  liveTelemetry.resetCount += 1
}

type TelemetryListener = (snapshot: VehicleTelemetry) => void

const listeners = new Set<TelemetryListener>()
let lastPublishMs = 0

export function subscribeTelemetry(listener: TelemetryListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function publishTelemetryIfDue(nowMs: number): void {
  const minInterval = 1000 / GAME_CONFIG.hud.telemetryPublishHz
  if (nowMs - lastPublishMs < minInterval) return
  lastPublishMs = nowMs

  if (listeners.size === 0) return
  const snapshot: VehicleTelemetry = { ...liveTelemetry }
  listeners.forEach((fn) => fn(snapshot))
}
