import { GAME_CONFIG } from '../config/gameConfig'
import type { ControlState, GearLabel } from '../types/game'

export interface VehiclePhysicsState {
  steerAngle: number
  wheelSpin: number
  pitch: number
  roll: number
  gear: GearLabel
  rpmNormalized: number
  smoothedAccel: number
}

export interface VehicleStepOutput {
  nextVx: number
  nextVz: number
  nextYawRate: number
  forwardSpeedMs: number
  speedMs: number
  speedKmh: number
  braking: boolean
  reversing: boolean
  throttle: number
}

export function createInitialVehiclePhysicsState(): VehiclePhysicsState {
  return {
    steerAngle: 0,
    wheelSpin: 0,
    pitch: 0,
    roll: 0,
    gear: 'N',
    rpmNormalized: 0.14,
    smoothedAccel: 0,
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt))
}

function computeGearAndRpm(
  forwardSpeed: number,
  throttleActive: boolean,
  reversing: boolean
): { gear: GearLabel; rpm: number } {
  const { gearSpeeds } = GAME_CONFIG.physics
  const absSpeed = Math.abs(forwardSpeed)

  if (absSpeed < 0.35 && !throttleActive && !reversing) {
    return { gear: 'N', rpm: 0.13 }
  }
  if (forwardSpeed < -0.35 || reversing) {
    return { gear: 'R', rpm: clamp(0.18 + absSpeed / 22, 0.18, 0.94) }
  }

  for (let i = 0; i < gearSpeeds.length; i++) {
    const top = gearSpeeds[i]
    if (absSpeed <= top || i === gearSpeeds.length - 1) {
      const prev = i === 0 ? 0 : gearSpeeds[i - 1] * 0.72
      const ratio = clamp((absSpeed - prev) / Math.max(1, top - prev), 0, 1)
      const rpm = clamp(0.2 + ratio * 0.76 + (throttleActive ? 0.04 : 0), 0.16, 0.98)
      return { gear: String(i + 1) as GearLabel, rpm }
    }
  }

  return { gear: '6', rpm: 0.9 }
}

/**
 * Pure arcade-sim vehicle physics step computed in the car's local XZ basis.
 * Forward local axis is -Z (yaw = 0 faces north down -Z).
 */
export function stepVehiclePhysics(
  vx: number,
  vz: number,
  yaw: number,
  controls: ControlState,
  state: VehiclePhysicsState,
  dt: number
): VehicleStepOutput {
  const phys = GAME_CONFIG.physics
  const veh = GAME_CONFIG.vehicle

  // Forward unit vector in world XZ (yaw = 0 -> (0, -1), yaw > 0 turns left -> (-sin, -cos))
  const fwdX = -Math.sin(yaw)
  const fwdZ = -Math.cos(yaw)
  // Right unit vector in world XZ (cos, -sin)
  const rightX = Math.cos(yaw)
  const rightZ = -Math.sin(yaw)

  let forwardSpeed = vx * fwdX + vz * fwdZ
  let lateralSpeed = vx * rightX + vz * rightZ

  const steerInput = (controls.left ? 1 : 0) - (controls.right ? 1 : 0)
  const targetSteer = steerInput * phys.maxSteerAngle
  state.steerAngle = damp(state.steerAngle, targetSteer, phys.steerResponse, dt)

  let accel = 0
  let braking = false
  let reversing = false
  let throttle = 0

  if (controls.brake) {
    braking = true
    if (Math.abs(forwardSpeed) > 0.25) {
      accel = -Math.sign(forwardSpeed) * phys.handbrakeForce
    } else {
      forwardSpeed = 0
    }
  } else if (controls.forward) {
    if (forwardSpeed < -0.5) {
      // Braking out of reverse
      braking = true
      accel = phys.brakeForce
    } else {
      throttle = 1
      // Realistic slight torque taper as speed climbs toward top speed
      const speedRatio = clamp(forwardSpeed / phys.maxForwardSpeed, 0, 1)
      const torqueCurve = 1.0 - speedRatio * 0.52
      accel = phys.engineForce * torqueCurve
    }
  } else if (controls.backward) {
    if (forwardSpeed > 0.5) {
      // Foot brake while moving forward
      braking = true
      accel = -phys.brakeForce
    } else {
      reversing = true
      throttle = 0.65
      const revRatio = clamp(Math.abs(forwardSpeed) / phys.maxReverseSpeed, 0, 1)
      accel = -phys.reverseForce * (1 - revRatio * 0.65)
    }
  }

  // Rolling resistance + aerodynamic drag
  const drag = phys.aeroDrag * forwardSpeed * Math.abs(forwardSpeed)
  accel -= drag
  if (!controls.forward && !controls.backward && !controls.brake) {
    if (Math.abs(forwardSpeed) < 0.25) {
      forwardSpeed = 0
    } else {
      accel -= Math.sign(forwardSpeed) * phys.rollingResistance
    }
  }

  const prevForward = forwardSpeed
  forwardSpeed = clamp(
    forwardSpeed + accel * dt,
    -phys.maxReverseSpeed,
    phys.maxForwardSpeed
  )
  const actualAccel = (forwardSpeed - prevForward) / Math.max(dt, 0.0001)

  // Lateral tire friction (drops smoothly during handbrake for controlled power-slides)
  const grip = controls.brake ? phys.handbrakeGrip : phys.lateralGrip
  lateralSpeed = damp(lateralSpeed, 0, grip, dt)

  // Speed-sensitive steering yaw rate (flips naturally while reversing)
  const absSpeed = Math.abs(forwardSpeed)
  const lowSpeedRamp = clamp(absSpeed / 7.5, 0, 1)
  const highSpeedDamp = 1 - clamp((absSpeed - 18) / 56, 0, 0.36)
  const steerDirection = forwardSpeed >= -0.15 ? 1 : -1
  const handbrakeYawBoost = controls.brake && absSpeed > 4 ? 1.25 : 1.0
  const nextYawRate =
    (state.steerAngle / phys.maxSteerAngle) *
    phys.steerSpeed *
    lowSpeedRamp *
    highSpeedDamp *
    steerDirection *
    handbrakeYawBoost

  // Reconstruct world XZ linear velocity
  const nextVx = fwdX * forwardSpeed + rightX * lateralSpeed
  const nextVz = fwdZ * forwardSpeed + rightZ * lateralSpeed

  // Update visual wheel spin, suspension pitch/roll, gear & RPM
  state.wheelSpin += (forwardSpeed / veh.wheelRadius) * dt

  state.smoothedAccel = damp(state.smoothedAccel, actualAccel, 9, dt)
  const targetPitch = clamp(-state.smoothedAccel * 0.0022, -phys.maxPitch, phys.maxPitch)
  const targetRoll = clamp(
    -steerInput * clamp(absSpeed / 16, 0, 1) * phys.maxRoll,
    -phys.maxRoll,
    phys.maxRoll
  )
  state.pitch = damp(state.pitch, targetPitch, phys.pitchResponse, dt)
  state.roll = damp(state.roll, targetRoll, phys.rollResponse, dt)

  const drivetrain = computeGearAndRpm(forwardSpeed, controls.forward, reversing)
  state.gear = drivetrain.gear
  state.rpmNormalized = damp(state.rpmNormalized, drivetrain.rpm, 10, dt)

  const speedMs = Math.hypot(nextVx, nextVz)

  return {
    nextVx,
    nextVz,
    nextYawRate,
    forwardSpeedMs: forwardSpeed,
    speedMs,
    speedKmh: Math.round(speedMs * 3.6),
    braking,
    reversing,
    throttle,
  }
}
