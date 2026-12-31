import * as THREE from 'three'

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

export interface RoadTextureSet {
  mainRoadMap: THREE.CanvasTexture
  sideRoadMap: THREE.CanvasTexture
  roadRoughnessMap: THREE.CanvasTexture
  roadBumpMap: THREE.CanvasTexture
  intersectionMap: THREE.CanvasTexture
  sidewalkMap: THREE.CanvasTexture
  sidewalkBumpMap: THREE.CanvasTexture
  carShadowMap: THREE.CanvasTexture
  groundGridMap: THREE.CanvasTexture
}

export interface BuildingMaterialSet {
  map: THREE.CanvasTexture
  emissiveMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.needsUpdate = true
  return tex
}

function drawAsphaltGrain(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  baseLuminance: number
): void {
  const rng = createRng(seed)
  ctx.fillStyle = `rgb(${baseLuminance}, ${baseLuminance + 3}, ${baseLuminance + 8})`
  ctx.fillRect(0, 0, size, size)

  // Subtle macro variation patches
  for (let i = 0; i < 42; i++) {
    const px = rng() * size
    const py = rng() * size
    const rx = 24 + rng() * 90
    const ry = 24 + rng() * 90
    const delta = Math.round((rng() - 0.5) * 14)
    const lum = baseLuminance + delta
    ctx.fillStyle = `rgba(${lum}, ${lum + 3}, ${lum + 8}, 0.16)`
    ctx.beginPath()
    ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  // Fine mineral aggregate specks
  for (let i = 0; i < 12000; i++) {
    const x = rng() * size
    const y = rng() * size
    const bright = rng() > 0.5
    const v = bright ? baseLuminance + 14 + Math.floor(rng() * 18) : baseLuminance - 10 - Math.floor(rng() * 8)
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 6}, ${0.18 + rng() * 0.25})`
    ctx.fillRect(x, y, 1.5, 1.5)
  }
}

function buildRoadCanvas(isMain: boolean): HTMLCanvasElement {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  // Road runs vertically along V (y axis of canvas), lanes span U (x axis)
  drawAsphaltGrain(ctx, size, isMain ? 101 : 202, 34)

  // Tire track polishing darkened strips
  const tracks = isMain ? [0.16, 0.24, 0.36, 0.44, 0.56, 0.64, 0.76, 0.84] : [0.22, 0.34, 0.66, 0.78]
  for (const t of tracks) {
    const grad = ctx.createLinearGradient(t * size - 18, 0, t * size + 18, 0)
    grad.addColorStop(0, 'rgba(18, 22, 28, 0)')
    grad.addColorStop(0.5, 'rgba(18, 22, 28, 0.36)')
    grad.addColorStop(1, 'rgba(18, 22, 28, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(t * size - 18, 0, 36, size)
  }

  // Subtle curb shadow AO along both road edges
  const leftAO = ctx.createLinearGradient(0, 0, 36, 0)
  leftAO.addColorStop(0, 'rgba(8, 10, 14, 0.72)')
  leftAO.addColorStop(1, 'rgba(8, 10, 14, 0)')
  ctx.fillStyle = leftAO
  ctx.fillRect(0, 0, 36, size)

  const rightAO = ctx.createLinearGradient(size, 0, size - 36, 0)
  rightAO.addColorStop(0, 'rgba(8, 10, 14, 0.72)')
  rightAO.addColorStop(1, 'rgba(8, 10, 14, 0)')
  ctx.fillStyle = rightAO
  ctx.fillRect(size - 36, 0, 36, size)

  // Outer crisp white edge lines
  ctx.fillStyle = 'rgba(220, 226, 232, 0.78)'
  ctx.fillRect(22, 0, 5, size)
  ctx.fillRect(size - 27, 0, 5, size)

  // Double amber-yellow centerline
  ctx.fillStyle = 'rgba(226, 166, 58, 0.9)'
  ctx.fillRect(size / 2 - 7, 0, 5, size)
  ctx.fillRect(size / 2 + 2, 0, 5, size)

  // Dashed white lane dividers on 4-lane main avenues
  if (isMain) {
    ctx.fillStyle = 'rgba(225, 232, 238, 0.72)'
    const dashCount = 4
    const dashStep = size / dashCount
    for (let i = 0; i < dashCount; i++) {
      const y = i * dashStep + 22
      ctx.fillRect(size * 0.275 - 2.5, y, 5, dashStep * 0.45)
      ctx.fillRect(size * 0.725 - 2.5, y, 5, dashStep * 0.45)
    }
  }

  return canvas
}

function buildRoadRoughnessCanvas(): HTMLCanvasElement {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rng = createRng(303)

  // Slightly damp dusk asphalt: base medium-rough (168/255 ≈ 0.66)
  ctx.fillStyle = 'rgb(168, 168, 168)'
  ctx.fillRect(0, 0, size, size)

  // Glossier damp patches reflecting city light
  for (let i = 0; i < 28; i++) {
    const px = rng() * size
    const py = rng() * size
    const rx = 28 + rng() * 96
    const ry = 40 + rng() * 110
    const grad = ctx.createRadialGradient(px, py, 0, px, py, Math.max(rx, ry))
    grad.addColorStop(0, 'rgba(85, 85, 85, 0.55)')
    grad.addColorStop(1, 'rgba(168, 168, 168, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Polished tire tracks (lower roughness = subtle sheen)
  const tracks = [0.22, 0.34, 0.66, 0.78]
  for (const t of tracks) {
    const grad = ctx.createLinearGradient(t * size - 22, 0, t * size + 22, 0)
    grad.addColorStop(0, 'rgba(168, 168, 168, 0)')
    grad.addColorStop(0.5, 'rgba(105, 105, 105, 0.55)')
    grad.addColorStop(1, 'rgba(168, 168, 168, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(t * size - 22, 0, 44, size)
  }

  // Micro-roughness grain
  for (let i = 0; i < 6500; i++) {
    const v = 135 + Math.floor(rng() * 75)
    ctx.fillStyle = `rgba(${v},${v},${v},0.3)`
    ctx.fillRect(rng() * size, rng() * size, 2, 2)
  }

  return canvas
}

function buildRoadBumpCanvas(): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rng = createRng(404)

  ctx.fillStyle = 'rgb(128, 128, 128)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 14000; i++) {
    const v = 70 + Math.floor(rng() * 115)
    ctx.fillStyle = `rgba(${v},${v},${v},0.55)`
    ctx.fillRect(rng() * size, rng() * size, 1.5, 1.5)
  }
  return canvas
}

function buildIntersectionCanvas(): HTMLCanvasElement {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  drawAsphaltGrain(ctx, size, 505, 34)

  // Subtle darker intersection wear center
  const centerGrad = ctx.createRadialGradient(size / 2, size / 2, 24, size / 2, size / 2, size * 0.42)
  centerGrad.addColorStop(0, 'rgba(16, 20, 26, 0.28)')
  centerGrad.addColorStop(1, 'rgba(16, 20, 26, 0)')
  ctx.fillStyle = centerGrad
  ctx.fillRect(0, 0, size, size)

  // Zebra crosswalk bars on all 4 approaches
  ctx.fillStyle = 'rgba(222, 228, 236, 0.74)'
  const stripeCount = 9
  const pad = 62
  const span = size - pad * 2
  const step = span / stripeCount
  const barW = step * 0.56
  const barLen = 42

  for (let i = 0; i < stripeCount; i++) {
    const p = pad + i * step + (step - barW) / 2
    // Top & bottom
    ctx.fillRect(p, 16, barW, barLen)
    ctx.fillRect(p, size - 16 - barLen, barW, barLen)
    // Left & right
    ctx.fillRect(16, p, barLen, barW)
    ctx.fillRect(size - 16 - barLen, p, barLen, barW)
  }

  // Stop bars just behind crosswalks
  ctx.fillStyle = 'rgba(232, 236, 240, 0.82)'
  ctx.fillRect(42, 6, size / 2 - 48, 6)
  ctx.fillRect(size / 2 + 6, size - 12, size / 2 - 48, 6)
  ctx.fillRect(6, size / 2 + 6, 6, size / 2 - 48)
  ctx.fillRect(size - 12, 42, 6, size / 2 - 48)

  return canvas
}

function buildSidewalkCanvas(): { map: HTMLCanvasElement; bump: HTMLCanvasElement } {
  const size = 256
  const map = document.createElement('canvas')
  map.width = size
  map.height = size
  const ctx = map.getContext('2d')!

  const bump = document.createElement('canvas')
  bump.width = size
  bump.height = size
  const bctx = bump.getContext('2d')!

  const rng = createRng(606)
  ctx.fillStyle = '#4c535f'
  ctx.fillRect(0, 0, size, size)
  bctx.fillStyle = 'rgb(140, 140, 140)'
  bctx.fillRect(0, 0, size, size)

  // Concrete paver tiles (4x4 grid)
  const cells = 4
  const step = size / cells
  for (let gx = 0; gx < cells; gx++) {
    for (let gy = 0; gy < cells; gy++) {
      const shade = 74 + Math.floor((rng() - 0.5) * 16)
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4)

      bctx.fillStyle = `rgb(${145 + Math.floor((rng() - 0.5) * 18)}, 145, 145)`
      bctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4)
    }
  }

  // Mortar joints
  ctx.strokeStyle = 'rgba(26, 31, 38, 0.85)'
  ctx.lineWidth = 3
  bctx.strokeStyle = 'rgb(60, 60, 60)'
  bctx.lineWidth = 3
  for (let i = 0; i <= cells; i++) {
    const p = i * step
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, size)
    ctx.moveTo(0, p)
    ctx.lineTo(size, p)
    ctx.stroke()

    bctx.beginPath()
    bctx.moveTo(p, 0)
    bctx.lineTo(p, size)
    bctx.moveTo(0, p)
    bctx.lineTo(size, p)
    bctx.stroke()
  }

  // Fine stone speckle
  for (let i = 0; i < 4000; i++) {
    const alpha = 0.08 + rng() * 0.14
    const light = rng() > 0.5 ? 255 : 0
    ctx.fillStyle = `rgba(${light},${light},${light},${alpha})`
    ctx.fillRect(rng() * size, rng() * size, 1.5, 1.5)
  }

  return { map, bump }
}

function buildCarShadowCanvas(): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.clearRect(0, 0, size, size)
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size * 0.48)
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.86)')
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.52)')
  grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)')
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  return canvas
}

function buildGroundGridCanvas(): HTMLCanvasElement {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rng = createRng(707)

  ctx.fillStyle = '#1d2430'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 2400; i++) {
    const v = 22 + Math.floor(rng() * 18)
    ctx.fillStyle = `rgba(${v}, ${v + 5}, ${v + 12}, 0.4)`
    ctx.fillRect(rng() * size, rng() * size, 2, 2)
  }
  return canvas
}

let cachedRoadTextures: RoadTextureSet | null = null

export function getRoadTextures(): RoadTextureSet {
  if (cachedRoadTextures) return cachedRoadTextures

  const mainRoadCanvas = buildRoadCanvas(true)
  const sideRoadCanvas = buildRoadCanvas(false)
  const roughCanvas = buildRoadRoughnessCanvas()
  const bumpCanvas = buildRoadBumpCanvas()
  const interCanvas = buildIntersectionCanvas()
  const sidewalk = buildSidewalkCanvas()
  const shadowCanvas = buildCarShadowCanvas()
  const groundCanvas = buildGroundGridCanvas()

  cachedRoadTextures = {
    mainRoadMap: finalizeTexture(mainRoadCanvas, 1, 1, true),
    sideRoadMap: finalizeTexture(sideRoadCanvas, 1, 1, true),
    roadRoughnessMap: finalizeTexture(roughCanvas, 1, 1, false),
    roadBumpMap: finalizeTexture(bumpCanvas, 1, 2, false),
    intersectionMap: finalizeTexture(interCanvas, 1, 1, true),
    sidewalkMap: finalizeTexture(sidewalk.map, 4, 4, true),
    sidewalkBumpMap: finalizeTexture(sidewalk.bump, 4, 4, false),
    carShadowMap: finalizeTexture(shadowCanvas, 1, 1, true),
    groundGridMap: finalizeTexture(groundCanvas, 48, 48, true),
  }

  return cachedRoadTextures
}

const BUILDING_PALETTES = [
  {
    name: 'curtainGlass',
    wall: '#202b3a',
    mullion: '#3a4a5e',
    windowOff: '#121c29',
    windowWarm: '#ffcf8f',
    windowCool: '#9ad6ff',
    litChance: 0.44,
    cols: 8,
    rows: 16,
    frameRough: 0.36,
    glassRough: 0.14,
    seed: 1001,
  },
  {
    name: 'warmConcrete',
    wall: '#3c3e45',
    mullion: '#53565e',
    windowOff: '#141922',
    windowWarm: '#ffd29a',
    windowCool: '#b8dcf8',
    litChance: 0.36,
    cols: 6,
    rows: 14,
    frameRough: 0.82,
    glassRough: 0.18,
    seed: 2002,
  },
  {
    name: 'anodizedDark',
    wall: '#191f28',
    mullion: '#2c3544',
    windowOff: '#0e141d',
    windowWarm: '#ffbc72',
    windowCool: '#7ed5f2',
    litChance: 0.48,
    cols: 10,
    rows: 18,
    frameRough: 0.42,
    glassRough: 0.12,
    seed: 3003,
  },
  {
    name: 'slateStone',
    wall: '#2f353f',
    mullion: '#474f5c',
    windowOff: '#141a24',
    windowWarm: '#ffe0aa',
    windowCool: '#a4d8f2',
    litChance: 0.34,
    cols: 5,
    rows: 12,
    frameRough: 0.78,
    glassRough: 0.16,
    seed: 4004,
  },
] as const

let cachedBuildingSets: BuildingMaterialSet[] | null = null

export function getBuildingTextureSets(): BuildingMaterialSet[] {
  if (cachedBuildingSets) return cachedBuildingSets

  cachedBuildingSets = BUILDING_PALETTES.map((pal) => {
    const w = 512
    const h = 512
    const mapC = document.createElement('canvas')
    mapC.width = w
    mapC.height = h
    const mctx = mapC.getContext('2d')!

    const emC = document.createElement('canvas')
    emC.width = w
    emC.height = h
    const ectx = emC.getContext('2d')!

    const rC = document.createElement('canvas')
    rC.width = w
    rC.height = h
    const rctx = rC.getContext('2d')!

    const rng = createRng(pal.seed)

    // Base structural facade
    mctx.fillStyle = pal.wall
    mctx.fillRect(0, 0, w, h)
    ectx.fillStyle = '#000000'
    ectx.fillRect(0, 0, w, h)

    const fVal = Math.round(pal.frameRough * 255)
    rctx.fillStyle = `rgb(${fVal},${fVal},${fVal})`
    rctx.fillRect(0, 0, w, h)

    const gVal = Math.round(pal.glassRough * 255)
    const cellW = w / pal.cols
    const cellH = h / pal.rows

    for (let r = 0; r < pal.rows; r++) {
      // Floor slab band accent
      const isMechanicalFloor = r === Math.floor(pal.rows * 0.45) || r === 0
      const floorLitBias = rng() < 0.25 ? 0.26 : 0

      mctx.fillStyle = pal.mullion
      mctx.fillRect(0, r * cellH, w, 4)

      for (let c = 0; c < pal.cols; c++) {
        const px = c * cellW + 5
        const py = r * cellH + 6
        const pw = cellW - 10
        const ph = cellH - 10

        if (isMechanicalFloor && r > 0) {
          // Dark louvered mechanical floor
          mctx.fillStyle = '#141920'
          mctx.fillRect(px, py, pw, ph)
          continue
        }

        // Roughness: smooth reflective glass
        rctx.fillStyle = `rgb(${gVal},${gVal},${gVal})`
        rctx.fillRect(px, py, pw, ph)

        const isLit = rng() < pal.litChance + floorLitBias
        if (isLit) {
          const isWarm = rng() < 0.66
          const baseCol = isWarm ? pal.windowWarm : pal.windowCool
          const dim = 0.48 + rng() * 0.52

          mctx.fillStyle = baseCol
          mctx.globalAlpha = dim * 0.92
          mctx.fillRect(px, py, pw, ph)
          mctx.globalAlpha = 1

          ectx.fillStyle = baseCol
          ectx.globalAlpha = dim * 0.78
          ectx.fillRect(px, py, pw, ph)
          ectx.globalAlpha = 1

          // Subtle horizontal blind/interior desk silhouettes inside lit windows
          if (rng() < 0.55) {
            ectx.fillStyle = 'rgba(0,0,0,0.42)'
            ectx.fillRect(px, py + ph * (0.55 + rng() * 0.2), pw, ph * 0.35)
          }
        } else {
          // Unlit glass reflects slight sky tint
          mctx.fillStyle = pal.windowOff
          mctx.fillRect(px, py, pw, ph)
          if (rng() < 0.3) {
            mctx.fillStyle = 'rgba(110, 150, 195, 0.12)'
            mctx.fillRect(px, py, pw, ph * 0.45)
          }
        }
      }
    }

    // Subtle ground-to-roof ambient occlusion gradient at bottom edge
    const baseAO = mctx.createLinearGradient(0, h - 64, 0, h)
    baseAO.addColorStop(0, 'rgba(0, 0, 0, 0)')
    baseAO.addColorStop(1, 'rgba(0, 0, 0, 0.55)')
    mctx.fillStyle = baseAO
    mctx.fillRect(0, h - 64, w, 64)

    return {
      map: finalizeTexture(mapC, 1, 1, true),
      emissiveMap: finalizeTexture(emC, 1, 1, true),
      roughnessMap: finalizeTexture(rC, 1, 1, false),
    }
  })

  return cachedBuildingSets
}
