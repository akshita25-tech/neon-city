import { useEffect, useMemo, useRef } from 'react'
import { GAME_CONFIG } from '../../config/gameConfig'
import { liveTelemetry } from '../../state/gameStore'
import { getCityLayout } from '../../systems/cityLayout'

const MAP_PX = 168

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const layout = useMemo(() => getCityLayout(), [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = MAP_PX * dpr
    canvas.height = MAP_PX * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const radius = GAME_CONFIG.hud.minimapRadiusMeters
    const scale = (MAP_PX * 0.5) / radius
    const center = MAP_PX / 2

    let rafId = 0

    const render = () => {
      const px = liveTelemetry.positionX
      const pz = liveTelemetry.positionZ
      const yaw = liveTelemetry.yaw

      ctx.clearRect(0, 0, MAP_PX, MAP_PX)

      // Dark radar background
      ctx.fillStyle = 'rgba(10, 15, 24, 0.92)'
      ctx.fillRect(0, 0, MAP_PX, MAP_PX)

      // Subtle concentric range rings
      ctx.strokeStyle = 'rgba(148, 184, 218, 0.09)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(center, center, MAP_PX * 0.24, 0, Math.PI * 2)
      ctx.arc(center, center, MAP_PX * 0.42, 0, Math.PI * 2)
      ctx.stroke()

      ctx.save()
      ctx.translate(center - px * scale, center - pz * scale)

      // Draw roads (north-up: world -Z is up)
      for (const xr of layout.xRoads) {
        const w = xr.width * scale
        ctx.fillStyle = xr.isMain ? 'rgba(92, 128, 162, 0.55)' : 'rgba(72, 92, 118, 0.42)'
        ctx.fillRect(
          xr.center * scale - w / 2,
          layout.bounds.minZ * scale,
          w,
          (layout.bounds.maxZ - layout.bounds.minZ) * scale
        )
      }
      for (const zr of layout.zRoads) {
        const h = zr.width * scale
        ctx.fillStyle = zr.isMain ? 'rgba(92, 128, 162, 0.55)' : 'rgba(72, 92, 118, 0.42)'
        ctx.fillRect(
          layout.bounds.minX * scale,
          zr.center * scale - h / 2,
          (layout.bounds.maxX - layout.bounds.minX) * scale,
          h
        )
      }

      // Draw building footprints
      ctx.fillStyle = 'rgba(205, 222, 242, 0.14)'
      ctx.strokeStyle = 'rgba(205, 222, 242, 0.18)'
      ctx.lineWidth = 0.6
      for (const b of layout.buildings) {
        const bx = (b.x - b.width / 2) * scale
        const bz = (b.z - b.depth / 2) * scale
        const bw = b.width * scale
        const bd = b.depth * scale
        ctx.fillRect(bx, bz, bw, bd)
        ctx.strokeRect(bx, bz, bw, bd)
      }

      // Center city origin marker
      ctx.fillStyle = 'rgba(32, 201, 232, 0.6)'
      ctx.beginPath()
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2)
      ctx.fill()

      ctx.restore()

      // Player heading cone & directional chevron
      // yaw = 0 faces -Z (canvas up = -Y) -> canvas angle = -yaw
      ctx.save()
      ctx.translate(center, center)
      ctx.rotate(-yaw)

      // Subtle vision cone
      const cone = ctx.createRadialGradient(0, 0, 2, 0, -14, 24)
      cone.addColorStop(0, 'rgba(110, 214, 255, 0.34)')
      cone.addColorStop(1, 'rgba(110, 214, 255, 0)')
      ctx.fillStyle = cone
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.arc(0, 0, 26, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52)
      ctx.closePath()
      ctx.fill()

      // Chevron marker
      ctx.fillStyle = '#e8f7ff'
      ctx.strokeStyle = '#0c1622'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(0, -7.5)
      ctx.lineTo(5.2, 5.5)
      ctx.lineTo(0, 2.8)
      ctx.lineTo(-5.2, 5.5)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      ctx.restore()

      // Subtle inner vignette rim
      ctx.strokeStyle = 'rgba(200, 224, 248, 0.16)'
      ctx.lineWidth = 1
      ctx.strokeRect(0.5, 0.5, MAP_PX - 1, MAP_PX - 1)

      rafId = window.requestAnimationFrame(render)
    }

    rafId = window.requestAnimationFrame(render)
    return () => window.cancelAnimationFrame(rafId)
  }, [layout])

  return (
    <div id="hud-minimap" className="hud-panel relative overflow-hidden rounded-xl p-1.5">
      <div className="relative overflow-hidden rounded-lg">
        <canvas
          ref={canvasRef}
          style={{ width: MAP_PX, height: MAP_PX }}
          className="block"
          aria-label="City minimap showing roads, buildings, and vehicle position"
        />
        <span className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-widest text-slate-300">
          N
        </span>
      </div>
      <div className="mt-1 flex items-center justify-between px-1 font-mono text-[9px] tracking-[0.16em] text-slate-400">
        <span>METRO GRID</span>
        <span className="text-sky-300/80">SECTOR 04</span>
      </div>
    </div>
  )
}
