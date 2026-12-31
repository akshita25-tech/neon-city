import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import {
  createInitialVehiclePhysicsState,
  stepVehiclePhysics,
} from '../../physics/vehiclePhysics'
import {
  consumeVehicleReset,
  liveControls,
  liveTelemetry,
  publishTelemetryIfDue,
  resetLiveTelemetry,
} from '../../state/gameStore'
import { getRoadTextures } from '../../systems/proceduralTextures'

const eulerScratch = new THREE.Euler(0, 0, 0, 'YXZ')
const quatScratch = new THREE.Quaternion()

/**
 * Builds the sleek low-slung sports coupe lower body profile extruded laterally.
 * Local coords inside car: -Z is front, +Z is rear, +Y is up.
 */
function createCoupeBodyGeometry(): THREE.ExtrudeGeometry {
  // Lower body shell profile in (x = -z so front points left, after rotation matches -Z forward)
  const shape = new THREE.Shape()
  shape.moveTo(-2.22, -0.34)
  shape.lineTo(-2.14, -0.09)
  shape.quadraticCurveTo(-1.82, 0.1, -1.08, 0.19)
  shape.lineTo(0.85, 0.24)
  shape.lineTo(2.02, 0.27)
  shape.lineTo(2.22, 0.08)
  shape.lineTo(2.16, -0.32)
  shape.lineTo(1.74, -0.38)
  shape.lineTo(-1.74, -0.38)
  shape.closePath()

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.13,
    bevelSize: 0.075,
    bevelSegments: 4,
    curveSegments: 16,
  })

  geom.center()
  geom.rotateY(-Math.PI / 2)
  geom.computeVertexNormals()
  return geom
}

function createCoupeCabinGeometry(): THREE.ExtrudeGeometry {
  // Sleek fastback glasshouse profile sitting flush on the lower body beltline
  const shape = new THREE.Shape()
  shape.moveTo(-0.98, 0.0)
  shape.quadraticCurveTo(-0.56, 0.36, -0.2, 0.44)
  shape.quadraticCurveTo(0.32, 0.46, 1.15, 0.12)
  shape.lineTo(1.38, 0.0)
  shape.closePath()

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.38,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  })

  geom.center()
  geom.rotateY(-Math.PI / 2)
  geom.computeVertexNormals()
  return geom
}

interface WheelVisualProps {
  position: [number, number, number]
  isFront: boolean
  isLeft: boolean
  steerRef?: React.RefObject<THREE.Group | null>
  spinRef: React.RefObject<THREE.Group | null>
}

function WheelAssembly({ position, isFront, isLeft, steerRef, spinRef }: WheelVisualProps) {
  const { wheelRadius, wheelWidth, rimColor, caliperColor } = GAME_CONFIG.vehicle
  const outerSign = isLeft ? -1 : 1

  const spokes = useMemo(() => [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2), [])

  const wheelContent = (
    <>
      {/* Stationary brake caliper mounted inside steering knuckle */}
      <mesh position={[outerSign * 0.01, 0.06, isFront ? 0.14 : -0.14]} castShadow>
        <boxGeometry args={[0.075, 0.14, 0.095]} />
        <meshStandardMaterial color={caliperColor} metalness={0.35} roughness={0.38} />
      </mesh>

      {/* Rotating tire, alloy barrel, disc rotor & multi-spoke rim */}
      <group ref={spinRef}>
        {/* Tire tread cylinder */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 24]} />
          <meshStandardMaterial color="#16181d" roughness={0.86} metalness={0.05} />
        </mesh>

        {/* Slightly inset sidewall shoulders for crisp profile */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[outerSign * (wheelWidth / 2 + 0.002), 0, 0]}>
          <ringGeometry args={[wheelRadius * 0.62, wheelRadius * 0.94, 24]} />
          <meshStandardMaterial color="#1d2026" roughness={0.82} side={THREE.DoubleSide} />
        </mesh>

        {/* Outer metallic alloy rim lip */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[outerSign * (wheelWidth / 2 + 0.006), 0, 0]}>
          <ringGeometry args={[wheelRadius * 0.56, wheelRadius * 0.65, 24]} />
          <meshStandardMaterial color="#7d8694" metalness={0.92} roughness={0.22} side={THREE.DoubleSide} />
        </mesh>

        {/* Dark rim drum barrel */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[wheelRadius * 0.59, wheelRadius * 0.59, wheelWidth * 0.88, 20]} />
          <meshStandardMaterial color={rimColor} metalness={0.75} roughness={0.35} />
        </mesh>

        {/* Ventilated brake rotor disc */}
        <mesh rotation={[0, Math.PI / 2, 0]} position={[outerSign * 0.04, 0, 0]}>
          <circleGeometry args={[wheelRadius * 0.44, 20]} />
          <meshStandardMaterial color="#68707c" metalness={0.85} roughness={0.35} side={THREE.DoubleSide} />
        </mesh>

        {/* 5 sculpted twin spokes */}
        {spokes.map((angle, idx) => (
          <mesh
            key={idx}
            position={[
              outerSign * (wheelWidth / 2 - 0.025),
              Math.sin(angle) * wheelRadius * 0.31,
              Math.cos(angle) * wheelRadius * 0.31,
            ]}
            rotation={[angle, 0, 0]}
          >
            <boxGeometry args={[0.032, 0.048, wheelRadius * 0.56]} />
            <meshStandardMaterial color="#3c4452" metalness={0.88} roughness={0.24} />
          </mesh>
        ))}

        {/* Center hub cap */}
        <mesh
          rotation={[0, 0, Math.PI / 2]}
          position={[outerSign * (wheelWidth / 2 - 0.01), 0, 0]}
        >
          <cylinderGeometry args={[0.055, 0.06, 0.04, 12]} />
          <meshStandardMaterial color="#8f98a6" metalness={0.92} roughness={0.2} />
        </mesh>
      </group>
    </>
  )

  return (
    <group position={position}>
      {isFront && steerRef ? <group ref={steerRef}>{wheelContent}</group> : wheelContent}
    </group>
  )
}

export function PlayerVehicle() {
  const rbRef = useRef<RapierRigidBody>(null)
  const chassisRef = useRef<THREE.Group>(null)
  const flSteerRef = useRef<THREE.Group>(null)
  const frSteerRef = useRef<THREE.Group>(null)
  const flSpinRef = useRef<THREE.Group>(null)
  const frSpinRef = useRef<THREE.Group>(null)
  const rlSpinRef = useRef<THREE.Group>(null)
  const rrSpinRef = useRef<THREE.Group>(null)
  const brakeLightMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const reverseLightMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const headlightLeftRef = useRef<THREE.SpotLight>(null)
  const headlightRightRef = useRef<THREE.SpotLight>(null)
  const headTargetLeftRef = useRef<THREE.Object3D>(null)
  const headTargetRightRef = useRef<THREE.Object3D>(null)

  const physicsStateRef = useRef(createInitialVehiclePhysicsState())
  const bodyGeometry = useMemo(() => createCoupeBodyGeometry(), [])
  const cabinGeometry = useMemo(() => createCoupeCabinGeometry(), [])
  const roadTextures = useMemo(() => getRoadTextures(), [])

  const {
    spawnPosition,
    spawnYaw,
    bodyCenterY,
    mass,
    chassisWidth,
    chassisLength,
    wheelBaseHalf,
    trackHalf,
    wheelRadius,
    bodyColor,
    trimColor,
    accentColor,
  } = GAME_CONFIG.vehicle

  // Connect forward headlight targets inside the car local frame
  useEffect(() => {
    if (headlightLeftRef.current && headTargetLeftRef.current) {
      headlightLeftRef.current.target = headTargetLeftRef.current
    }
    if (headlightRightRef.current && headTargetRightRef.current) {
      headlightRightRef.current.target = headTargetRightRef.current
    }
  }, [])

  // Vertical offset so wheel bottoms sit exactly flush on y = 0 when RigidBody rests at y = bodyCenterY
  const wheelY = -(bodyCenterY - wheelRadius)

  useFrame((state, rawDelta) => {
    const rb = rbRef.current
    if (!rb) return
    const physicsState = physicsStateRef.current

    const dt = Math.min(rawDelta, 0.05)

    // Handle R key respawn cleanly
    if (consumeVehicleReset()) {
      rb.setTranslation({ x: spawnPosition[0], y: bodyCenterY + 0.08, z: spawnPosition[2] }, true)
      eulerScratch.set(0, spawnYaw, 0)
      quatScratch.setFromEuler(eulerScratch)
      rb.setRotation(
        { x: quatScratch.x, y: quatScratch.y, z: quatScratch.z, w: quatScratch.w },
        true
      )
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)

      physicsState.steerAngle = 0
      physicsState.pitch = 0
      physicsState.roll = 0
      physicsState.gear = 'N'
      physicsState.rpmNormalized = 0.14
      physicsState.smoothedAccel = 0
      resetLiveTelemetry()
      publishTelemetryIfDue(performance.now())
      return
    }

    const pos = rb.translation()
    const rot = rb.rotation()
    const vel = rb.linvel()

    // Defensive safety floor so vehicle can never fall beneath the road plane
    let vy = vel.y
    if (pos.y < 0.25) {
      rb.setTranslation({ x: pos.x, y: bodyCenterY, z: pos.z }, true)
      vy = 0
    }

    quatScratch.set(rot.x, rot.y, rot.z, rot.w)
    eulerScratch.setFromQuaternion(quatScratch, 'YXZ')
    const yaw = eulerScratch.y

    const out = stepVehiclePhysics(vel.x, vel.z, yaw, liveControls, physicsState, dt)

    rb.setLinvel({ x: out.nextVx, y: vy, z: out.nextVz }, true)
    rb.setAngvel({ x: 0, y: out.nextYawRate, z: 0 }, true)

    // Apply subtle suspension squat/dive & cornering body roll to visual body group
    if (chassisRef.current) {
      const microVibration = Math.sin(state.clock.elapsedTime * 36) * Math.min(out.speedMs / 60, 1) * 0.004
      chassisRef.current.rotation.x = -physicsState.pitch
      chassisRef.current.rotation.z = physicsState.roll
      chassisRef.current.position.y = microVibration
    }

    // Pivot front steering knuckles
    if (flSteerRef.current) flSteerRef.current.rotation.y = physicsState.steerAngle
    if (frSteerRef.current) frSteerRef.current.rotation.y = physicsState.steerAngle

    // Roll all four wheels (negative rotation.x rolls forward along -Z)
    const spin = -physicsState.wheelSpin
    if (flSpinRef.current) flSpinRef.current.rotation.x = spin
    if (frSpinRef.current) frSpinRef.current.rotation.x = spin
    if (rlSpinRef.current) rlSpinRef.current.rotation.x = spin
    if (rrSpinRef.current) rrSpinRef.current.rotation.x = spin

    // Dynamic brake light flare & reverse lamps
    if (brakeLightMatRef.current) {
      brakeLightMatRef.current.emissiveIntensity = out.braking ? 5.2 : 1.7
    }
    if (reverseLightMatRef.current) {
      reverseLightMatRef.current.emissiveIntensity = out.reversing ? 4.2 : 0.08
    }

    // Publish latest state into mutable store (zero React re-renders)
    liveTelemetry.speedKmh = out.speedKmh
    liveTelemetry.speedMs = out.speedMs
    liveTelemetry.forwardSpeedMs = out.forwardSpeedMs
    liveTelemetry.gear = physicsState.gear
    liveTelemetry.rpmNormalized = physicsState.rpmNormalized
    liveTelemetry.steerAngle = physicsState.steerAngle
    liveTelemetry.braking = out.braking
    liveTelemetry.reversing = out.reversing
    liveTelemetry.throttle = out.throttle
    liveTelemetry.positionX = pos.x
    liveTelemetry.positionY = pos.y
    liveTelemetry.positionZ = pos.z
    liveTelemetry.yaw = yaw
    liveTelemetry.pitch = physicsState.pitch
    liveTelemetry.roll = physicsState.roll
    liveTelemetry.wheelSpin = physicsState.wheelSpin

    publishTelemetryIfDue(performance.now())
  })

  return (
    <RigidBody
      ref={rbRef}
      name="player-vehicle"
      type="dynamic"
      colliders={false}
      position={[spawnPosition[0], bodyCenterY, spawnPosition[2]]}
      rotation={[0, spawnYaw, 0]}
      mass={mass}
      ccd
      enabledRotations={[false, true, false]}
      linearDamping={0.12}
      angularDamping={3.2}
      friction={0}
      restitution={0.15}
    >
      {/* Smooth single chassis collider resting flush on y=0 via bottom offset -bodyCenterY */}
      <CuboidCollider
        args={[chassisWidth * 0.48, 0.46, chassisLength * 0.48]}
        position={[0, -bodyCenterY + 0.46, 0]}
      />

      {/* Soft grounded contact AO shadow directly underneath the vehicle */}
      <mesh
        position={[0, -bodyCenterY + 0.018, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[2.95, 5.8]} />
        <meshBasicMaterial
          map={roadTextures.carShadowMap}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Suspended visual body & details */}
      <group ref={chassisRef}>
        {/* Main sculpted sports coupe body shell (pearl titanium metallic clearcoat) */}
        <mesh
          geometry={bodyGeometry}
          position={[0, 0.01, 0]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color={bodyColor}
            metalness={0.55}
            roughness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
            reflectivity={0.95}
          />
        </mesh>

        {/* Sleek sculpted fastback glasshouse canopy sitting flush on beltline */}
        <mesh
          geometry={cabinGeometry}
          position={[0, 0.42, 0.22]}
          castShadow
        >
          <meshPhysicalMaterial
            color="#0d1726"
            metalness={0.35}
            roughness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.02}
            reflectivity={1}
          />
        </mesh>

        {/* Sculpted rear decklid shoulder vents */}
        <mesh position={[-0.36, 0.34, 1.62]}>
          <boxGeometry args={[0.24, 0.025, 0.34]} />
          <meshStandardMaterial color="#121720" roughness={0.55} metalness={0.4} />
        </mesh>
        <mesh position={[0.36, 0.34, 1.62]}>
          <boxGeometry args={[0.24, 0.025, 0.34]} />
          <meshStandardMaterial color="#121720" roughness={0.55} metalness={0.4} />
        </mesh>

        {/* Subtle cyan racing accent pin-stripe along front lip & rocker skirts */}
        <mesh position={[0, -0.34, -2.31]}>
          <boxGeometry args={[1.76, 0.035, 0.06]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.6} />
        </mesh>

        {/* Front carbon splitter */}
        <mesh position={[0, -0.355, -2.2]} castShadow>
          <boxGeometry args={[1.92, 0.05, 0.36]} />
          <meshStandardMaterial color={trimColor} metalness={0.35} roughness={0.42} />
        </mesh>

        {/* Front grille intake */}
        <mesh position={[0, -0.2, -2.28]}>
          <boxGeometry args={[1.36, 0.2, 0.08]} />
          <meshStandardMaterial color="#0b0d11" roughness={0.7} metalness={0.3} />
        </mesh>

        {/* Sculpted hood extractor vent */}
        <mesh position={[0, 0.175, -1.45]} rotation={[0.14, 0, 0]}>
          <boxGeometry args={[0.76, 0.03, 0.44]} />
          <meshStandardMaterial color="#12161d" roughness={0.5} metalness={0.45} />
        </mesh>

        {/* Side skirts */}
        <mesh position={[-0.96, -0.34, 0]} castShadow>
          <boxGeometry args={[0.12, 0.07, 2.38]} />
          <meshStandardMaterial color={trimColor} roughness={0.4} metalness={0.35} />
        </mesh>
        <mesh position={[0.96, -0.34, 0]} castShadow>
          <boxGeometry args={[0.12, 0.07, 2.38]} />
          <meshStandardMaterial color={trimColor} roughness={0.4} metalness={0.35} />
        </mesh>

        {/* Aerodynamic side mirrors */}
        <mesh position={[-0.96, 0.3, -0.58]} castShadow>
          <boxGeometry args={[0.24, 0.09, 0.16]} />
          <meshStandardMaterial color={trimColor} roughness={0.3} metalness={0.5} />
        </mesh>
        <mesh position={[0.96, 0.3, -0.58]} castShadow>
          <boxGeometry args={[0.24, 0.09, 0.16]} />
          <meshStandardMaterial color={trimColor} roughness={0.3} metalness={0.5} />
        </mesh>

        {/* Rear GT Wing & dual swan-neck pylons */}
        <group position={[0, 0.56, 2.02]}>
          <mesh castShadow>
            <boxGeometry args={[1.88, 0.055, 0.36]} />
            <meshStandardMaterial color={trimColor} metalness={0.45} roughness={0.28} />
          </mesh>
          {/* Endplates */}
          <mesh position={[-0.95, 0.01, 0]}>
            <boxGeometry args={[0.035, 0.19, 0.42]} />
            <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.32} />
          </mesh>
          <mesh position={[0.95, 0.01, 0]}>
            <boxGeometry args={[0.035, 0.19, 0.42]} />
            <meshStandardMaterial color={accentColor} metalness={0.4} roughness={0.32} />
          </mesh>
          {/* Pylons */}
          <mesh position={[-0.44, -0.18, -0.05]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.055, 0.34, 0.18]} />
            <meshStandardMaterial color="#1a2029" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0.44, -0.18, -0.05]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.055, 0.34, 0.18]} />
            <meshStandardMaterial color="#1a2029" metalness={0.65} roughness={0.3} />
          </mesh>
        </group>

        {/* Rear diffuser & quad exhaust tips */}
        <mesh position={[0, -0.27, 2.27]}>
          <boxGeometry args={[1.66, 0.2, 0.2]} />
          <meshStandardMaterial color="#12151b" roughness={0.55} metalness={0.4} />
        </mesh>
        {[-0.58, -0.44, 0.44, 0.58].map((ex, i) => (
          <mesh key={i} position={[ex, -0.27, 2.39]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.12, 14]} />
            <meshStandardMaterial color="#8a93a0" metalness={0.95} roughness={0.2} />
          </mesh>
        ))}

        {/* LED Headlight blades */}
        <mesh position={[-0.68, -0.02, -2.28]} rotation={[0, 0.16, 0.06]}>
          <boxGeometry args={[0.42, 0.075, 0.14]} />
          <meshStandardMaterial
            color="#f5fbff"
            emissive="#cceeff"
            emissiveIntensity={3.6}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.68, -0.02, -2.28]} rotation={[0, -0.16, -0.06]}>
          <boxGeometry args={[0.42, 0.075, 0.14]} />
          <meshStandardMaterial
            color="#f5fbff"
            emissive="#cceeff"
            emissiveIntensity={3.6}
            toneMapped={false}
          />
        </mesh>

        {/* Forward headlight beams illuminating asphalt ahead */}
        <object3D ref={headTargetLeftRef} position={[-0.9, -0.9, -20]} />
        <object3D ref={headTargetRightRef} position={[0.9, -0.9, -20]} />
        <spotLight
          ref={headlightLeftRef}
          position={[-0.66, -0.02, -2.4]}
          intensity={38}
          distance={46}
          angle={0.44}
          penumbra={0.62}
          decay={1.45}
          color="#dceeff"
        />
        <spotLight
          ref={headlightRightRef}
          position={[0.66, -0.02, -2.4]}
          intensity={38}
          distance={46}
          angle={0.44}
          penumbra={0.62}
          decay={1.45}
          color="#dceeff"
        />

        {/* Gloss-black recessed taillight housing bezel */}
        <mesh position={[0, 0.12, 2.31]}>
          <boxGeometry args={[1.76, 0.14, 0.06]} />
          <meshStandardMaterial color="#0d1118" roughness={0.35} metalness={0.5} />
        </mesh>

        {/* Full-width LED taillight bar (brightens sharply when braking) */}
        <mesh position={[0, 0.12, 2.345]}>
          <boxGeometry args={[1.66, 0.075, 0.04]} />
          <meshStandardMaterial
            ref={brakeLightMatRef}
            color="#ff4850"
            emissive="#ff1f2d"
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>

        {/* Dual crisp white reverse lamps */}
        <mesh position={[0, 0.02, 2.345]}>
          <boxGeometry args={[0.48, 0.036, 0.04]} />
          <meshStandardMaterial
            ref={reverseLightMatRef}
            color="#f0f4fa"
            emissive="#eef6ff"
            emissiveIntensity={0.08}
            toneMapped={false}
          />
        </mesh>

        {/* Rear illuminated license plate recess */}
        <mesh position={[0, -0.09, 2.345]}>
          <boxGeometry args={[0.52, 0.13, 0.025]} />
          <meshStandardMaterial color="#e8eef5" emissive="#8ab4d8" emissiveIntensity={0.28} />
        </mesh>
      </group>

      {/* Four articulated wheel assemblies resting flush on y=0 */}
      <WheelAssembly
        position={[-trackHalf, wheelY, -wheelBaseHalf]}
        isFront
        isLeft
        steerRef={flSteerRef}
        spinRef={flSpinRef}
      />
      <WheelAssembly
        position={[trackHalf, wheelY, -wheelBaseHalf]}
        isFront
        isLeft={false}
        steerRef={frSteerRef}
        spinRef={frSpinRef}
      />
      <WheelAssembly
        position={[-trackHalf, wheelY, wheelBaseHalf]}
        isFront={false}
        isLeft
        spinRef={rlSpinRef}
      />
      <WheelAssembly
        position={[trackHalf, wheelY, wheelBaseHalf]}
        isFront={false}
        isLeft={false}
        spinRef={rrSpinRef}
      />
    </RigidBody>
  )
}
