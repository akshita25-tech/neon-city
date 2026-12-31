import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GAME_CONFIG } from '../../config/gameConfig'
import { getCityLayout } from '../../systems/cityLayout'
import { getRoadTextures } from '../../systems/proceduralTextures'

/**
 * Generates a soft additive radial glow texture for streetlights projecting on damp asphalt.
 */
function createLightPoolTexture(rgb: string): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grad.addColorStop(0, `rgba(${rgb}, 0.24)`)
  grad.addColorStop(0.45, `rgba(${rgb}, 0.09)`)
  grad.addColorStop(1, `rgba(${rgb}, 0)`)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function Roads() {
  const layout = useMemo(() => getCityLayout(), [])
  const textures = useMemo(() => getRoadTextures(), [])

  const poleRef = useRef<THREE.InstancedMesh>(null)
  const armRef = useRef<THREE.InstancedMesh>(null)
  const headMainRef = useRef<THREE.InstancedMesh>(null)
  const headSideRef = useRef<THREE.InstancedMesh>(null)
  const poolMainRef = useRef<THREE.InstancedMesh>(null)
  const poolSideRef = useRef<THREE.InstancedMesh>(null)

  const mainPoolTex = useMemo(() => createLightPoolTexture('140, 222, 255'), [])
  const sidePoolTex = useMemo(() => createLightPoolTexture('255, 190, 108'), [])

  // Clone road textures with proper tiling ratio per segment type (avoids stretched lane dashes)
  const segmentMaterials = useMemo(() => {
    const createMat = (isMain: boolean, repeatLen: number) => {
      const baseMap = isMain ? textures.mainRoadMap : textures.sideRoadMap
      const map = baseMap.clone()
      map.repeat.set(1, repeatLen)
      map.needsUpdate = true

      const rough = textures.roadRoughnessMap.clone()
      rough.repeat.set(1, repeatLen)
      rough.needsUpdate = true

      const bump = textures.roadBumpMap.clone()
      bump.repeat.set(1, repeatLen * 1.5)
      bump.needsUpdate = true

      return new THREE.MeshStandardMaterial({
        map,
        roughnessMap: rough,
        bumpMap: bump,
        bumpScale: 0.03,
        roughness: 0.78,
        metalness: 0.08,
      })
    }

    // Standard segment lengths appear only twice across our grid
    return {
      mainShort: createMat(true, 2.7), // ~46m
      mainLong: createMat(true, 3.1), // ~53m
      sideShort: createMat(false, 2.7),
      sideLong: createMat(false, 3.1),
    }
  }, [textures])

  // Split lights into cool-cyan main boulevard lamps and warm-amber cross-street lamps
  const { mainLights, sideLights } = useMemo(() => {
    const main = layout.streetLights.filter((l) => l.isMain)
    const side = layout.streetLights.filter((l) => !l.isMain)
    return { mainLights: main, sideLights: side }
  }, [layout.streetLights])

  useEffect(() => {
    const dummy = new THREE.Object3D()
    const allLights = layout.streetLights

    if (poleRef.current && armRef.current) {
      allLights.forEach((light, i) => {
        // Vertical pole shaft
        dummy.position.set(light.x, 4.1, light.z)
        dummy.rotation.set(0, light.yaw, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        poleRef.current!.setMatrixAt(i, dummy.matrix)

        // Cantilevered arm reaching out over the road (+Z local)
        const dirX = Math.sin(light.yaw)
        const dirZ = Math.cos(light.yaw)
        dummy.position.set(light.x + dirX * 1.5, 8.15, light.z + dirZ * 1.5)
        dummy.rotation.set(0, light.yaw, 0)
        dummy.updateMatrix()
        armRef.current!.setMatrixAt(i, dummy.matrix)
      })
      poleRef.current.instanceMatrix.needsUpdate = true
      armRef.current.instanceMatrix.needsUpdate = true
    }

    const populateLampGroup = (
      lights: typeof mainLights,
      headMesh: THREE.InstancedMesh | null,
      poolMesh: THREE.InstancedMesh | null
    ) => {
      if (!headMesh || !poolMesh) return
      lights.forEach((light, i) => {
        const dirX = Math.sin(light.yaw)
        const dirZ = Math.cos(light.yaw)

        dummy.position.set(light.x + dirX * 2.85, 8.02, light.z + dirZ * 2.85)
        dummy.rotation.set(0, light.yaw, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        headMesh.setMatrixAt(i, dummy.matrix)

        dummy.position.set(light.x + dirX * 3.1, 0.02, light.z + dirZ * 3.1)
        dummy.rotation.set(-Math.PI / 2, 0, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        poolMesh.setMatrixAt(i, dummy.matrix)
      })
      headMesh.instanceMatrix.needsUpdate = true
      poolMesh.instanceMatrix.needsUpdate = true
    }

    populateLampGroup(mainLights, headMainRef.current, poolMainRef.current)
    populateLampGroup(sideLights, headSideRef.current, poolSideRef.current)
  }, [layout.streetLights, mainLights, sideLights])

  const sidewalkHeight = GAME_CONFIG.world.sidewalkHeight

  return (
    <group name="roads-and-sidewalks">
      {/* Straight road segments */}
      {layout.roadSegments.map((seg, i) => {
        const isLong = seg.length > 50
        const material = seg.isMain
          ? isLong
            ? segmentMaterials.mainLong
            : segmentMaterials.mainShort
          : isLong
            ? segmentMaterials.sideLong
            : segmentMaterials.sideShort

        const isAlongX = seg.axis === 'x'
        return (
          <mesh
            key={`road-${i}`}
            position={[seg.x, 0.004, seg.z]}
            rotation={[-Math.PI / 2, 0, isAlongX ? Math.PI / 2 : 0]}
            material={material}
            receiveShadow
          >
            <planeGeometry args={[seg.width, seg.length]} />
          </mesh>
        )
      })}

      {/* Intersections with painted crosswalks & stop bars */}
      {layout.intersections.map((inter, i) => (
        <mesh
          key={`inter-${i}`}
          position={[inter.x, 0.008, inter.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[inter.width, inter.depth]} />
          <meshStandardMaterial
            map={textures.intersectionMap}
            roughnessMap={textures.roadRoughnessMap}
            roughness={0.78}
            metalness={0.08}
          />
        </mesh>
      ))}

      {/* Raised concrete sidewalks for every block */}
      {layout.blocks.map((block) => (
        <group key={`sw-${block.id}`}>
          <mesh
            position={[block.centerX, sidewalkHeight / 2, block.centerZ]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[block.width, sidewalkHeight, block.depth]} />
            <meshStandardMaterial
              map={textures.sidewalkMap}
              bumpMap={textures.sidewalkBumpMap}
              bumpScale={0.025}
              color="#636c7a"
              roughness={0.86}
              metalness={0.04}
            />
          </mesh>
          {/* Crisp dark curb bevel rim strip for realistic road-to-sidewalk AO grounding */}
          <mesh
            position={[block.centerX, sidewalkHeight - 0.02, block.centerZ]}
            receiveShadow
          >
            <boxGeometry args={[block.width + 0.14, 0.05, block.depth + 0.14]} />
            <meshStandardMaterial color="#2a303b" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Instanced streetlights — poles & arms */}
      <instancedMesh
        ref={poleRef}
        args={[undefined, undefined, layout.streetLights.length]}
        castShadow
      >
        <cylinderGeometry args={[0.11, 0.16, 8.2, 8]} />
        <meshStandardMaterial color="#272d38" metalness={0.72} roughness={0.42} />
      </instancedMesh>

      <instancedMesh
        ref={armRef}
        args={[undefined, undefined, layout.streetLights.length]}
      >
        <boxGeometry args={[0.14, 0.14, 3.1]} />
        <meshStandardMaterial color="#2b323e" metalness={0.72} roughness={0.4} />
      </instancedMesh>

      {/* Main boulevard ice-cyan LED luminaire heads & asphalt light pools */}
      <instancedMesh
        ref={headMainRef}
        args={[undefined, undefined, mainLights.length]}
      >
        <boxGeometry args={[0.42, 0.12, 0.95]} />
        <meshStandardMaterial
          color="#d2f4ff"
          emissive="#72d9ff"
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={poolMainRef}
        args={[undefined, undefined, mainLights.length]}
      >
        <planeGeometry args={[18, 18]} />
        <meshBasicMaterial
          map={mainPoolTex}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Cross-street warm amber luminaire heads & asphalt light pools */}
      <instancedMesh
        ref={headSideRef}
        args={[undefined, undefined, sideLights.length]}
      >
        <boxGeometry args={[0.42, 0.12, 0.9]} />
        <meshStandardMaterial
          color="#ffe2b5"
          emissive="#ffb154"
          emissiveIntensity={2.5}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh
        ref={poolSideRef}
        args={[undefined, undefined, sideLights.length]}
      >
        <planeGeometry args={[16, 16]} />
        <meshBasicMaterial
          map={sidePoolTex}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </instancedMesh>

      {/* Selective real point lights along the starting vista for rich wet-asphalt & hood speculars */}
      <pointLight position={[36, 8.2, 92]} intensity={32} distance={38} decay={2} color="#8ee2ff" />
      <pointLight position={[36, 8.2, 52]} intensity={32} distance={38} decay={2} color="#8ee2ff" />
      <pointLight position={[36, 8.2, 12]} intensity={32} distance={38} decay={2} color="#ffcf8c" />
    </group>
  )
}
