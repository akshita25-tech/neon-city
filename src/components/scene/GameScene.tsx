import { Canvas } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Suspense } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import { Buildings } from '../buildings/Buildings'
import { ChaseCamera } from '../camera/ChaseCamera'
import { Environment } from '../environment/Environment'
import { Roads } from '../roads/Roads'
import { PlayerVehicle } from '../vehicle/PlayerVehicle'

export function GameScene() {
  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{
          fov: GAME_CONFIG.camera.baseFov,
          near: 0.2,
          far: 1100,
          position: [
            GAME_CONFIG.vehicle.spawnPosition[0],
            GAME_CONFIG.camera.followHeight,
            GAME_CONFIG.vehicle.spawnPosition[2] + GAME_CONFIG.camera.followDistance,
          ],
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <Suspense fallback={null}>
          <Roads />
          <Physics
            gravity={[0, GAME_CONFIG.world.gravity, 0]}
            timeStep="vary"
            interpolate
          >
            <Environment />
            <Buildings />
            <PlayerVehicle />
          </Physics>
          <ChaseCamera />
        </Suspense>
      </Canvas>
    </div>
  )
}
