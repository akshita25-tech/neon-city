import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import { getCityLayout } from '../../systems/cityLayout'
import { getBuildingTextureSets } from '../../systems/proceduralTextures'
import type { BuildingSpec } from '../../types/game'

/**
 * BoxGeometry wrapper whose UVs scale proportionally to physical face width/height
 * so procedural facade windows stay crisp and never stretch on wide podiums or tall towers.
 */
function ScaledFacadeBox({
  width,
  height,
  depth,
  position,
  material,
  castShadow = true,
  receiveShadow = true,
}: {
  width: number
  height: number
  depth: number
  position: [number, number, number]
  material: THREE.MeshStandardMaterial
  castShadow?: boolean
  receiveShadow?: boolean
}) {
  const geometry = useMemo(() => {
    const geom = new THREE.BoxGeometry(width, height, depth)
    const uv = geom.attributes.uv
    const tileW = 24
    const tileH = 38

    // Face order on BoxGeometry: +X, -X, +Y, -Y, +Z, -Z (4 verts per face)
    const faceScales: [number, number][] = [
      [depth / tileW, height / tileH],
      [depth / tileW, height / tileH],
      [width / tileW, depth / tileW],
      [width / tileW, depth / tileW],
      [width / tileW, height / tileH],
      [width / tileW, height / tileH],
    ]

    for (let f = 0; f < 6; f++) {
      const [su, sv] = faceScales[f]
      const base = f * 4
      for (let v = 0; v < 4; v++) {
        uv.setXY(base + v, uv.getX(base + v) * Math.max(0.5, su), uv.getY(base + v) * Math.max(0.5, sv))
      }
    }
    uv.needsUpdate = true
    return geom
  }, [width, height, depth])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh
      position={position}
      geometry={geometry}
      material={material}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

function BuildingMesh({
  spec,
  material,
  baseY,
}: {
  spec: BuildingSpec
  material: THREE.MeshStandardMaterial
  baseY: number
}) {
  const { width, depth, height, style, accentColor, hasSpire, hasRooftopUnits, hasHelipad, hasGroundCanopy } =
    spec

  const podiumH = Math.min(8.5, height * 0.22)
  const capColor = '#1c2330'

  return (
    <group position={[spec.x, baseY, spec.z]} rotation={[0, spec.rotationY, 0]}>
      {/* Darkened base apron grounding the facade to the sidewalk */}
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <boxGeometry args={[width + 0.5, 0.44, depth + 0.5]} />
        <meshStandardMaterial color="#181e28" roughness={0.9} />
      </mesh>

      {style === 'setbackTower' ? (
        <>
          <ScaledFacadeBox width={width} height={podiumH} depth={depth} position={[0, podiumH / 2, 0]} material={material} />
          <ScaledFacadeBox
            width={width * 0.84}
            height={height * 0.52}
            depth={depth * 0.84}
            position={[0, podiumH + (height * 0.52) / 2, 0]}
            material={material}
          />
          <ScaledFacadeBox
            width={width * 0.62}
            height={height * 0.28}
            depth={depth * 0.62}
            position={[0, podiumH + height * 0.52 + (height * 0.28) / 2, 0]}
            material={material}
          />
          <mesh position={[0, podiumH + 0.2, 0]}>
            <boxGeometry args={[width + 0.35, 0.4, depth + 0.35]} />
            <meshStandardMaterial color={capColor} roughness={0.6} metalness={0.4} />
          </mesh>
          <mesh position={[0, podiumH + height * 0.52 + 0.2, 0]}>
            <boxGeometry args={[width * 0.84 + 0.3, 0.4, depth * 0.84 + 0.3]} />
            <meshStandardMaterial color={capColor} roughness={0.6} metalness={0.4} />
          </mesh>
        </>
      ) : style === 'cantileverTower' ? (
        <>
          <ScaledFacadeBox
            width={width * 0.72}
            height={height * 0.56}
            depth={depth * 0.72}
            position={[0, (height * 0.56) / 2, 0]}
            material={material}
          />
          <ScaledFacadeBox
            width={width * 0.96}
            height={height * 0.44}
            depth={depth * 0.92}
            position={[width * 0.08, height * 0.56 + (height * 0.44) / 2, 0]}
            material={material}
          />
          <mesh position={[width * 0.08, height * 0.56 - 0.15, 0]}>
            <boxGeometry args={[width * 0.98, 0.32, depth * 0.94]} />
            <meshStandardMaterial color={capColor} roughness={0.5} metalness={0.55} />
          </mesh>
        </>
      ) : style === 'twinPodium' ? (
        <>
          <ScaledFacadeBox width={width} height={podiumH} depth={depth} position={[0, podiumH / 2, 0]} material={material} />
          <ScaledFacadeBox
            width={width * 0.4}
            height={height - podiumH}
            depth={depth * 0.82}
            position={[-width * 0.26, podiumH + (height - podiumH) / 2, 0]}
            material={material}
          />
          <ScaledFacadeBox
            width={width * 0.4}
            height={(height - podiumH) * 0.82}
            depth={depth * 0.82}
            position={[width * 0.26, podiumH + ((height - podiumH) * 0.82) / 2, 0]}
            material={material}
          />
        </>
      ) : (
        /* glassTower or midriseBlock */
        <>
          <ScaledFacadeBox width={width} height={height} depth={depth} position={[0, height / 2, 0]} material={material} />
          <mesh position={[0, height + 0.35, 0]}>
            <boxGeometry args={[width + 0.32, 0.7, depth + 0.32]} />
            <meshStandardMaterial color={capColor} roughness={0.62} metalness={0.35} />
          </mesh>
        </>
      )}

      {/* Ground-level lobby entrance canopy */}
      {hasGroundCanopy && (
        <mesh position={[0, 4.2, depth / 2 + 0.75]} castShadow>
          <boxGeometry args={[Math.min(width * 0.56, 12), 0.32, 1.8]} />
          <meshStandardMaterial color="#1f2733" metalness={0.6} roughness={0.35} />
        </mesh>
      )}

      {/* Subtle architectural neon edge accent at crown */}
      {accentColor && (
        <mesh
          position={[
            0,
            style === 'setbackTower' ? podiumH + height * 0.8 + 0.12 : height + 0.75,
            0,
          ]}
        >
          <boxGeometry
            args={[
              (style === 'setbackTower' ? width * 0.62 : width) + 0.42,
              0.24,
              (style === 'setbackTower' ? depth * 0.62 : depth) + 0.42,
            ]}
          />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={2.0}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Rooftop mechanical penthouse / HVAC units */}
      {hasRooftopUnits && !hasHelipad && (
        <group position={[0, style === 'setbackTower' ? podiumH + height * 0.8 : height, 0]}>
          <mesh position={[-width * 0.14, 1.1, -depth * 0.12]} castShadow>
            <boxGeometry args={[width * 0.22, 2.2, depth * 0.22]} />
            <meshStandardMaterial color="#252c38" roughness={0.8} metalness={0.25} />
          </mesh>
          <mesh position={[width * 0.16, 0.75, depth * 0.14]} castShadow>
            <boxGeometry args={[width * 0.16, 1.5, depth * 0.18]} />
            <meshStandardMaterial color="#2f3745" roughness={0.78} metalness={0.3} />
          </mesh>
        </group>
      )}

      {/* Helipad markings on select flat-top glass towers */}
      {hasHelipad && (
        <group position={[0, height + 0.72, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[Math.min(width, depth) * 0.28, Math.min(width, depth) * 0.34, 24]} />
            <meshBasicMaterial color="#e8b84b" />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.1, 8]} />
            <meshStandardMaterial
              color="#ff5e5e"
              emissive="#ff4040"
              emissiveIntensity={2}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {/* Telecom spire & blinking-style aviation beacon on skyscrapers */}
      {hasSpire && (
        <group
          position={[
            0,
            style === 'setbackTower' ? podiumH + height * 0.8 + 0.2 : height + 0.7,
            0,
          ]}
        >
          <mesh position={[0, 9, 0]}>
            <cylinderGeometry args={[0.08, 0.42, 18, 8]} />
            <meshStandardMaterial color="#404a5c" metalness={0.8} roughness={0.32} />
          </mesh>
          <mesh position={[0, 18.2, 0]}>
            <sphereGeometry args={[0.32, 8, 8]} />
            <meshStandardMaterial
              color="#ff595e"
              emissive="#ff2a3c"
              emissiveIntensity={3.2}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
    </group>
  )
}

export function Buildings() {
  const layout = useMemo(() => getCityLayout(), [])
  const textureSets = useMemo(() => getBuildingTextureSets(), [])
  const distantRef = useRef<THREE.InstancedMesh>(null)

  const materials = useMemo(() => {
    return textureSets.map(
      (set) =>
        new THREE.MeshStandardMaterial({
          map: set.map,
          emissive: '#ffffff',
          emissiveMap: set.emissiveMap,
          emissiveIntensity: 0.78,
          roughnessMap: set.roughnessMap,
          roughness: 0.9,
          metalness: 0.35,
        })
    )
  }, [textureSets])

  // Distant skyline silhouette ring rendered as a single draw call
  useEffect(() => {
    const mesh = distantRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()

    layout.distantTowers.forEach((tower, i) => {
      dummy.position.set(tower.x, tower.height / 2, tower.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(tower.width, tower.height, tower.depth)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)

      color.setRGB(0.18 * tower.shade, 0.24 * tower.shade, 0.34 * tower.shade)
      mesh.setColorAt(i, color)
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [layout.distantTowers])

  const sidewalkY = GAME_CONFIG.world.sidewalkHeight

  return (
    <group name="city-buildings">
      {/* Static physics colliders for every building footprint */}
      <RigidBody type="fixed" colliders={false} restitution={0.22} friction={0.35}>
        {layout.buildings.map((b) => (
          <CuboidCollider
            key={`col-${b.id}`}
            args={[b.width / 2, b.height / 2, b.depth / 2]}
            position={[b.x, sidewalkY + b.height / 2, b.z]}
          />
        ))}
      </RigidBody>

      {/* Detailed procedural buildings */}
      {layout.buildings.map((b) => (
        <BuildingMesh
          key={b.id}
          spec={b}
          material={materials[b.paletteIndex % materials.length]}
          baseY={sidewalkY}
        />
      ))}

      {/* Distant atmospheric skyline ring */}
      <instancedMesh
        ref={distantRef}
        args={[undefined, undefined, layout.distantTowers.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#3c5170" roughness={0.92} metalness={0.08} />
      </instancedMesh>
    </group>
  )
}
