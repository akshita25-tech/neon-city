import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import { liveTelemetry } from '../../state/gameStore'

const desiredPos = new THREE.Vector3()
const desiredLook = new THREE.Vector3()
const currentLook = new THREE.Vector3()

/**
 * Smooth frame-rate-independent third-person chase camera with velocity-adaptive
 * follow distance, subtle look-ahead, and dynamic FOV speed sensation.
 */
export function ChaseCamera() {
  const { camera } = useThree()
  const initializedRef = useRef(false)
  const lastResetRef = useRef(liveTelemetry.resetCount)

  useEffect(() => {
    initializedRef.current = false
  }, [])

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05)
    const cfg = GAME_CONFIG.camera

    const px = liveTelemetry.positionX
    const py = liveTelemetry.positionY
    const pz = liveTelemetry.positionZ
    const yaw = liveTelemetry.yaw
    const forwardSpeed = liveTelemetry.forwardSpeedMs
    const speedRatio = Math.min(Math.abs(forwardSpeed) / GAME_CONFIG.physics.maxForwardSpeed, 1)

    // Car forward axis is (-sin(yaw), 0, -cos(yaw))
    const fwdX = -Math.sin(yaw)
    const fwdZ = -Math.cos(yaw)

    const followDist = cfg.followDistance + speedRatio * cfg.speedDistanceBoost
    const followHeight = cfg.followHeight + speedRatio * 0.45

    desiredPos.set(
      px - fwdX * followDist,
      Math.max(py + followHeight, cfg.minHeight),
      pz - fwdZ * followDist
    )

    // Look slightly ahead of the car in its travel direction
    const lookAhead = forwardSpeed >= -1 ? cfg.lookAheadDistance : -2.5
    desiredLook.set(px + fwdX * lookAhead, py + cfg.lookAtHeight, pz + fwdZ * lookAhead)

    // Snap immediately on first frame or after vehicle reset (R key)
    if (!initializedRef.current || lastResetRef.current !== liveTelemetry.resetCount) {
      camera.position.copy(desiredPos)
      currentLook.copy(desiredLook)
      camera.lookAt(currentLook)
      initializedRef.current = true
      lastResetRef.current = liveTelemetry.resetCount
      return
    }

    const posAlpha = 1 - Math.exp(-cfg.positionLag * dt)
    const lookAlpha = 1 - Math.exp(-cfg.lookLag * dt)

    camera.position.lerp(desiredPos, posAlpha)
    camera.position.y = Math.max(camera.position.y, cfg.minHeight)
    currentLook.lerp(desiredLook, lookAlpha)
    camera.lookAt(currentLook)

    // Subtle dynamic FOV expansion at high speed
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = cfg.baseFov + speedRatio * (cfg.maxFov - cfg.baseFov)
      const fovAlpha = 1 - Math.exp(-cfg.fovLag * dt)
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov += (targetFov - camera.fov) * fovAlpha
        camera.updateProjectionMatrix()
      }
    }
  })

  return null
}
