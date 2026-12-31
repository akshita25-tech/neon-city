import { GAME_CONFIG } from '../config/gameConfig'
import type {
  BuildingSpec,
  BuildingStyle,
  CityBlockRect,
  CityLayoutData,
  DistantTowerSpec,
  IntersectionRect,
  RoadAxisInfo,
  RoadSegmentRect,
  StreetLightSpec,
} from '../types/game'

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ACCENT_COLORS = ['#20c9e8', '#f59e42', '#e85d75', '#42d9a4']

export function buildCityLayout(): CityLayoutData {
  const {
    citySeed,
    xRoadCenters,
    zRoadCenters,
    mainRoadWidth,
    sideRoadWidth,
    mainRoadIndices,
    sidewalkWidth,
    streetLightSpacing,
  } = GAME_CONFIG.world

  const rng = createRng(citySeed)

  const xRoads: RoadAxisInfo[] = xRoadCenters.map((center, idx) => {
    const isMain = mainRoadIndices.includes(idx)
    return { center, width: isMain ? mainRoadWidth : sideRoadWidth, isMain }
  })

  const zRoads: RoadAxisInfo[] = zRoadCenters.map((center, idx) => {
    const isMain = mainRoadIndices.includes(idx)
    return { center, width: isMain ? mainRoadWidth : sideRoadWidth, isMain }
  })

  const intersections: IntersectionRect[] = []
  for (const xr of xRoads) {
    for (const zr of zRoads) {
      intersections.push({
        x: xr.center,
        z: zr.center,
        width: xr.width,
        depth: zr.width,
        isMainX: xr.isMain,
        isMainZ: zr.isMain,
      })
    }
  }

  const roadSegments: RoadSegmentRect[] = []
  const streetLights: StreetLightSpec[] = []

  // Road segments running along Z (for each X road)
  for (const xr of xRoads) {
    for (let i = 0; i < zRoads.length - 1; i++) {
      const zStart = zRoads[i].center + zRoads[i].width / 2
      const zEnd = zRoads[i + 1].center - zRoads[i + 1].width / 2
      const length = zEnd - zStart
      const midZ = (zStart + zEnd) / 2
      if (length <= 1) continue

      roadSegments.push({
        x: xr.center,
        z: midZ,
        length,
        width: xr.width,
        axis: 'z',
        isMain: xr.isMain,
      })

      // Streetlights on both sides of this segment
      const inset = 5.5
      const span = length - inset * 2
      const count = Math.max(1, Math.floor(span / streetLightSpacing) + 1)
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 0.5 : k / (count - 1)
        const lz = zStart + inset + t * span
        const offset = xr.width / 2 + 1.05
        // West side facing +X (yaw = +PI/2)
        streetLights.push({
          x: xr.center - offset,
          z: lz,
          yaw: Math.PI / 2,
          isMain: xr.isMain,
        })
        // East side facing -X (yaw = -PI/2)
        streetLights.push({
          x: xr.center + offset,
          z: lz,
          yaw: -Math.PI / 2,
          isMain: xr.isMain,
        })
      }
    }
  }

  // Road segments running along X (for each Z road)
  for (const zr of zRoads) {
    for (let i = 0; i < xRoads.length - 1; i++) {
      const xStart = xRoads[i].center + xRoads[i].width / 2
      const xEnd = xRoads[i + 1].center - xRoads[i + 1].width / 2
      const length = xEnd - xStart
      const midX = (xStart + xEnd) / 2
      if (length <= 1) continue

      roadSegments.push({
        x: midX,
        z: zr.center,
        length,
        width: zr.width,
        axis: 'x',
        isMain: zr.isMain,
      })

      const inset = 6.0
      const span = length - inset * 2
      const count = Math.max(1, Math.floor(span / (streetLightSpacing + 4)) + 1)
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 0.5 : k / (count - 1)
        const lx = xStart + inset + t * span
        const offset = zr.width / 2 + 1.05
        // North side facing +Z (yaw = 0)
        streetLights.push({
          x: lx,
          z: zr.center - offset,
          yaw: 0,
          isMain: zr.isMain,
        })
        // South side facing -Z (yaw = PI)
        streetLights.push({
          x: lx,
          z: zr.center + offset,
          yaw: Math.PI,
          isMain: zr.isMain,
        })
      }
    }
  }

  // City blocks & procedural buildings
  const blocks: CityBlockRect[] = []
  const buildings: BuildingSpec[] = []

  for (let ix = 0; ix < xRoads.length - 1; ix++) {
    for (let iz = 0; iz < zRoads.length - 1; iz++) {
      const minX = xRoads[ix].center + xRoads[ix].width / 2
      const maxX = xRoads[ix + 1].center - xRoads[ix + 1].width / 2
      const minZ = zRoads[iz].center + zRoads[iz].width / 2
      const maxZ = zRoads[iz + 1].center - zRoads[iz + 1].width / 2
      const width = maxX - minX
      const depth = maxZ - minZ
      const centerX = (minX + maxX) / 2
      const centerZ = (minZ + maxZ) / 2
      const distFromCore = Math.hypot(centerX, centerZ)

      const district: CityBlockRect['district'] =
        distFromCore < 88 ? 'core' : distFromCore < 145 ? 'midtown' : 'outer'

      blocks.push({
        id: `block-${ix}-${iz}`,
        minX,
        maxX,
        minZ,
        maxZ,
        centerX,
        centerZ,
        width,
        depth,
        district,
      })

      // Keep clear buildable footprint inside the raised sidewalk + setback margin
      const margin = sidewalkWidth + 1.4
      const buildableW = width - margin * 2
      const buildableD = depth - margin * 2
      if (buildableW < 10 || buildableD < 10) continue

      const subdivideChance = district === 'core' ? 0.55 : district === 'midtown' ? 0.8 : 0.9
      const isCentralHero = ix === 2 && iz === 2

      if (isCentralHero) {
        // Signature centerpiece skyscraper right at city origin (0, 0)
        buildings.push({
          id: `b-${ix}-${iz}-hero`,
          x: centerX,
          z: centerZ,
          width: buildableW * 0.72,
          depth: buildableD * 0.72,
          height: 112,
          style: 'setbackTower',
          paletteIndex: 0,
          accentColor: '#20c9e8',
          hasSpire: true,
          hasRooftopUnits: true,
          hasHelipad: false,
          hasGroundCanopy: true,
          rotationY: 0,
        })
        continue
      }

      if (rng() > subdivideChance) {
        // Single landmark building on the block
        const stylePool: BuildingStyle[] =
          district === 'core'
            ? ['glassTower', 'setbackTower', 'cantileverTower', 'twinPodium']
            : ['midriseBlock', 'setbackTower', 'glassTower']
        const style = stylePool[Math.floor(rng() * stylePool.length)]
        const height =
          district === 'core'
            ? 56 + rng() * 44
            : district === 'midtown'
              ? 34 + rng() * 28
              : 18 + rng() * 18

        buildings.push({
          id: `b-${ix}-${iz}-0`,
          x: centerX,
          z: centerZ,
          width: buildableW * (0.76 + rng() * 0.16),
          depth: buildableD * (0.76 + rng() * 0.16),
          height,
          style,
          paletteIndex: Math.floor(rng() * 4),
          accentColor: rng() < 0.55 ? ACCENT_COLORS[Math.floor(rng() * ACCENT_COLORS.length)] : null,
          hasSpire: height > 65 && rng() < 0.55,
          hasRooftopUnits: true,
          hasHelipad: style === 'glassTower' && height > 48 && rng() < 0.4,
          hasGroundCanopy: rng() < 0.65,
          rotationY: 0,
        })
      } else {
        // Split block into 2x2 or 2x1 architectural parcels with narrow pedestrian alleys
        const gap = 3.2
        const splitBoth = rng() < 0.68
        const cols = 2
        const rows = splitBoth ? 2 : 1
        const cellW = (buildableW - gap * (cols - 1)) / cols
        const cellD = (buildableD - gap * (rows - 1)) / rows

        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            const bx = centerX - buildableW / 2 + cellW / 2 + c * (cellW + gap)
            const bz = centerZ - buildableD / 2 + cellD / 2 + r * (cellD + gap)
            const stylePool: BuildingStyle[] =
              district === 'core'
                ? ['glassTower', 'setbackTower', 'cantileverTower']
                : district === 'midtown'
                  ? ['midriseBlock', 'glassTower', 'setbackTower']
                  : ['midriseBlock', 'midriseBlock', 'glassTower']
            const style = stylePool[Math.floor(rng() * stylePool.length)]
            const height =
              district === 'core'
                ? 36 + rng() * 52
                : district === 'midtown'
                  ? 22 + rng() * 34
                  : 12 + rng() * 22

            const bw = cellW * (0.8 + rng() * 0.16)
            const bd = cellD * (0.8 + rng() * 0.16)

            buildings.push({
              id: `b-${ix}-${iz}-${c}-${r}`,
              x: bx,
              z: bz,
              width: bw,
              depth: bd,
              height,
              style,
              paletteIndex: Math.floor(rng() * 4),
              accentColor:
                rng() < 0.34 ? ACCENT_COLORS[Math.floor(rng() * ACCENT_COLORS.length)] : null,
              hasSpire: height > 60 && rng() < 0.35,
              hasRooftopUnits: rng() < 0.78,
              hasHelipad: false,
              hasGroundCanopy: rng() < 0.45,
              rotationY: 0,
            })
          }
        }
      }
    }
  }

  // Distant silhouette skyline ring so the city stretches seamlessly into fog
  const distantTowers: DistantTowerSpec[] = []
  const ringCount = 68
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2 + (rng() - 0.5) * 0.08
    const radius = 255 + rng() * 165
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    distantTowers.push({
      x,
      z,
      width: 18 + rng() * 34,
      depth: 18 + rng() * 34,
      height: 28 + rng() * 110,
      shade: 0.75 + rng() * 0.45,
    })
  }

  const bounds = {
    minX: xRoads[0].center - xRoads[0].width / 2,
    maxX: xRoads[xRoads.length - 1].center + xRoads[xRoads.length - 1].width / 2,
    minZ: zRoads[0].center - zRoads[0].width / 2,
    maxZ: zRoads[zRoads.length - 1].center + zRoads[zRoads.length - 1].width / 2,
  }

  return {
    xRoads,
    zRoads,
    intersections,
    roadSegments,
    blocks,
    buildings,
    streetLights,
    distantTowers,
    bounds,
  }
}

let cachedLayout: CityLayoutData | null = null

export function getCityLayout(): CityLayoutData {
  if (!cachedLayout) {
    cachedLayout = buildCityLayout()
  }
  return cachedLayout
}
