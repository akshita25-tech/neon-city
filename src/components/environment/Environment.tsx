import { Environment as DreiEnvironment, Lightformer } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import { liveTelemetry } from '../../state/gameStore'
import { getCityLayout } from '../../systems/cityLayout'
import { getRoadTextures } from '../../systems/proceduralTextures'

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGlowColor;
  uniform vec3 uSunDir;
  varying vec3 vWorldPos;

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizonColor, uZenithColor, pow(h, 0.52));

    // Warm dusk glow hugging the horizon toward the sun azimuth
    float sunAlign = max(dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0);
    float horizonBand = exp(-h * 7.5);
    col += uGlowColor * horizonBand * (0.28 + 0.55 * pow(sunAlign, 3.0));

    // Soft solar disc aura
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += vec3(1.0, 0.85, 0.68) * pow(sunDot, 48.0) * 0.55;

    // Subtle below-horizon fade so ground edges never flash
    if (dir.y < 0.0) {
      col = mix(uHorizonColor, vec3(0.06, 0.09, 0.14), clamp(-dir.y * 6.0, 0.0, 1.0));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`

export function Environment() {
  const layout = useMemo(() => getCityLayout(), [])
  const textures = useMemo(() => getRoadTextures(), [])
  const keyLightRef = useRef<THREE.DirectionalLight>(null)
  const keyTargetRef = useRef<THREE.Object3D>(null)

  const skyMaterial = useMemo(() => {
    const { zenithColor, horizonColor, glowColor, sunPosition } = GAME_CONFIG.atmosphere
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(zenithColor) },
        uHorizonColor: { value: new THREE.Color(horizonColor) },
        uGlowColor: { value: new THREE.Color(glowColor) },
        uSunDir: { value: new THREE.Vector3(...sunPosition).normalize() },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
    })
  }, [])

  useEffect(() => {
    if (keyLightRef.current && keyTargetRef.current) {
      keyLightRef.current.target = keyTargetRef.current
    }
  }, [])

  // Keep directional shadow frustum smoothly centered around the player vehicle
  useFrame(() => {
    const light = keyLightRef.current
    const target = keyTargetRef.current
    if (!light || !target) return

    const px = liveTelemetry.positionX
    const pz = liveTelemetry.positionZ
    // Snap softly in 2m increments to prevent shadow edge shimmering
    const sx = Math.round(px / 2) * 2
    const sz = Math.round(pz / 2) * 2

    target.position.set(sx, 0, sz)
    target.updateMatrixWorld()
    light.position.set(sx + 68, 86, sz - 72)
  })

  const { groundSize, outerBorderPadding } = GAME_CONFIG.world
  const { fogColor, fogNear, fogFar, backgroundColor, hemiSkyColor, hemiGroundColor, hemiIntensity, sunColor, sunIntensity, fillColor, fillIntensity } =
    GAME_CONFIG.atmosphere

  const borderMinX = layout.bounds.minX - outerBorderPadding
  const borderMaxX = layout.bounds.maxX + outerBorderPadding
  const borderMinZ = layout.bounds.minZ - outerBorderPadding
  const borderMaxZ = layout.bounds.maxZ + outerBorderPadding
  const spanX = borderMaxX - borderMinX
  const spanZ = borderMaxZ - borderMinZ
  const midX = (borderMinX + borderMaxX) / 2
  const midZ = (borderMinZ + borderMaxZ) / 2

  return (
    <group name="environment">
      <color attach="background" args={[backgroundColor]} />
      <fog attach="fog" args={[fogColor, fogNear, fogFar]} />

      {/* Atmospheric blue-hour dusk sky dome */}
      <mesh material={skyMaterial} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[760, 32, 20]} />
      </mesh>

      {/* Procedural HDR-like environment reflections for car paint & glass towers */}
      <DreiEnvironment resolution={256} frames={1} environmentIntensity={0.62}>
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
          color="#7fa6d6"
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          position={[20, 4, -22]}
          rotation={[0, -Math.PI / 4, 0]}
          scale={[26, 6, 1]}
          color="#ffd1a1"
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          position={[-22, 5, 16]}
          rotation={[0, Math.PI / 2.6, 0]}
          scale={[24, 5, 1]}
          color="#5ec8eb"
        />
        <Lightformer
          form="ring"
          intensity={0.9}
          position={[0, 6, 20]}
          rotation={[0, Math.PI, 0]}
          scale={12}
          color="#dbe9ff"
        />
      </DreiEnvironment>

      {/* Primary lighting rig */}
      <hemisphereLight args={[hemiSkyColor, hemiGroundColor, hemiIntensity]} />
      <object3D ref={keyTargetRef} />
      <directionalLight
        ref={keyLightRef}
        position={[68, 86, -72]}
        intensity={sunIntensity}
        color={sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-78}
        shadow-camera-right={78}
        shadow-camera-top={78}
        shadow-camera-bottom={-78}
        shadow-camera-near={10}
        shadow-camera-far={260}
        shadow-bias={-0.00045}
        shadow-normalBias={0.04}
        shadow-radius={3}
      />
      <directionalLight
        position={[-90, 52, 85]}
        intensity={fillIntensity}
        color={fillColor}
      />

      {/* Base world ground slab (visual slightly below road surface to prevent z-fighting) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow>
        <planeGeometry args={[groundSize, groundSize]} />
        <meshStandardMaterial
          map={textures.groundGridMap}
          color="#252e3c"
          roughness={0.92}
          metalness={0.05}
        />
      </mesh>

      {/* Thick static Rapier ground collider — top surface sits precisely at y = 0 */}
      <RigidBody type="fixed" colliders={false} friction={0.4} restitution={0.05}>
        <CuboidCollider args={[groundSize / 2, 1.5, groundSize / 2]} position={[0, -1.5, 0]} />

        {/* Perimeter concrete road barriers keeping vehicle inside the city district */}
        <CuboidCollider args={[spanX / 2 + 2, 1.2, 0.8]} position={[midX, 1.0, borderMinZ]} />
        <CuboidCollider args={[spanX / 2 + 2, 1.2, 0.8]} position={[midX, 1.0, borderMaxZ]} />
        <CuboidCollider args={[0.8, 1.2, spanZ / 2 + 2]} position={[borderMinX, 1.0, midZ]} />
        <CuboidCollider args={[0.8, 1.2, spanZ / 2 + 2]} position={[borderMaxX, 1.0, midZ]} />
      </RigidBody>

      {/* Visual perimeter concreteJersey barriers */}
      <group name="perimeter-barriers">
        <mesh position={[midX, 0.55, borderMinZ]} receiveShadow castShadow>
          <boxGeometry args={[spanX + 2, 1.1, 1.0]} />
          <meshStandardMaterial color="#3c4350" roughness={0.85} />
        </mesh>
        <mesh position={[midX, 0.55, borderMaxZ]} receiveShadow castShadow>
          <boxGeometry args={[spanX + 2, 1.1, 1.0]} />
          <meshStandardMaterial color="#3c4350" roughness={0.85} />
        </mesh>
        <mesh position={[borderMinX, 0.55, midZ]} receiveShadow castShadow>
          <boxGeometry args={[1.0, 1.1, spanZ + 2]} />
          <meshStandardMaterial color="#3c4350" roughness={0.85} />
        </mesh>
        <mesh position={[borderMaxX, 0.55, midZ]} receiveShadow castShadow>
          <boxGeometry args={[1.0, 1.1, spanZ + 2]} />
          <meshStandardMaterial color="#3c4350" roughness={0.85} />
        </mesh>
      </group>
    </group>
  )
}
