import { useEffect, useState } from 'react'
import { liveControls, requestVehicleReset } from '../state/gameStore'
import type { ControlState } from '../types/game'

function clearControls(): void {
  liveControls.forward = false
  liveControls.backward = false
  liveControls.left = false
  liveControls.right = false
  liveControls.brake = false
}

/**
 * Registers global keyboard listeners for responsive driving controls.
 * Writes directly to the mutable liveControls store to prevent 60fps React re-renders.
 */
export function useVehicleControls(): void {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && e.code === 'KeyR') return

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          liveControls.forward = true
          e.preventDefault()
          break
        case 'KeyS':
        case 'ArrowDown':
          liveControls.backward = true
          e.preventDefault()
          break
        case 'KeyA':
        case 'ArrowLeft':
          liveControls.left = true
          e.preventDefault()
          break
        case 'KeyD':
        case 'ArrowRight':
          liveControls.right = true
          e.preventDefault()
          break
        case 'Space':
          liveControls.brake = true
          e.preventDefault()
          break
        case 'KeyR':
          requestVehicleReset()
          break
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          liveControls.forward = false
          break
        case 'KeyS':
        case 'ArrowDown':
          liveControls.backward = false
          break
        case 'KeyA':
        case 'ArrowLeft':
          liveControls.left = false
          break
        case 'KeyD':
        case 'ArrowRight':
          liveControls.right = false
          break
        case 'Space':
          liveControls.brake = false
          break
      }
    }

    const handleBlur = () => clearControls()
    const handleVisibility = () => {
      if (document.hidden) clearControls()
    }

    window.addEventListener('keydown', handleKeyDown, { passive: false })
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', handleBlur)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', handleBlur)
      document.removeEventListener('visibilitychange', handleVisibility)
      clearControls()
    }
  }, [])
}

/**
 * Lightweight hook used only by the ControlsHint overlay to highlight active keys.
 */
export function useActiveKeySnapshot(): ControlState {
  const [snapshot, setSnapshot] = useState<ControlState>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    brake: false,
  })

  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot((prev) => {
        if (
          prev.forward === liveControls.forward &&
          prev.backward === liveControls.backward &&
          prev.left === liveControls.left &&
          prev.right === liveControls.right &&
          prev.brake === liveControls.brake
        ) {
          return prev
        }
        return { ...liveControls }
      })
    }, 50)
    return () => window.clearInterval(id)
  }, [])

  return snapshot
}
