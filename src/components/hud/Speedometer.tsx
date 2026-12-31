import { useEffect, useState } from 'react'
import { GAME_CONFIG } from '../../config/gameConfig'
import { liveTelemetry, subscribeTelemetry } from '../../state/gameStore'
import type { VehicleTelemetry } from '../../types/game'

const TOTAL_SEGMENTS = 28

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

export function Speedometer() {
  const [data, setData] = useState<VehicleTelemetry>(() => ({ ...liveTelemetry }))

  useEffect(() => {
    return subscribeTelemetry((snapshot) => setData(snapshot))
  }, [])

  const litSegments = Math.round(data.rpmNormalized * TOTAL_SEGMENTS)
  const isReverse = data.gear === 'R'
  const isRedline = data.rpmNormalized > 0.86

  const brakeBarWidth = data.braking ? 100 : 0
  const throttleBarWidth = Math.round(data.throttle * 100)

  return (
    <div
      id="hud-speedometer"
      className="hud-panel relative w-[248px] rounded-xl px-4 pt-3 pb-3.5 text-slate-100"
    >
      {/* Curved segmented RPM arc */}
      <svg
        viewBox="0 0 200 72"
        className="mx-auto mb-1 block h-[68px] w-full overflow-visible"
        aria-hidden="true"
      >
        {Array.from({ length: TOTAL_SEGMENTS }).map((_, i) => {
          const t = i / (TOTAL_SEGMENTS - 1)
          // Wide clean 180-degree top arch centered at (100, 70)
          const angle = -180 + t * 180
          const rInner = 64
          const rOuter = 74 + (t > 0.82 ? 3 : 0)
          const p1 = polarToCartesian(100, 68, rInner, angle)
          const p2 = polarToCartesian(100, 68, rOuter, angle)
          const active = i < litSegments

          let stroke = 'rgba(148, 163, 184, 0.2)'
          if (active) {
            if (t > 0.84) stroke = '#ff4d5a'
            else if (t > 0.68) stroke = '#f5a84b'
            else stroke = '#d8f4ff'
          }

          return (
            <line
              key={i}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={stroke}
              strokeWidth={active ? 3.4 : 2.2}
              strokeLinecap="round"
            />
          )
        })}
        <text
          x="100"
          y="58"
          textAnchor="middle"
          fill="rgba(148, 163, 184, 0.65)"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
          letterSpacing="2"
        >
          RPM × 1000
        </text>
      </svg>

      {/* Main digital speed + gear readout */}
      <div className="relative z-10 flex items-end justify-between px-1">
        <div>
          <div
            className="font-mono text-[46px] leading-none font-bold tracking-tight text-white tabular-nums hud-text-shadow"
            aria-label="Current speed in kilometers per hour"
          >
            {String(data.speedKmh).padStart(3, '0')}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="font-display text-[11px] font-semibold tracking-[0.22em] text-slate-400">
              KM/H
            </span>
            {data.braking && (
              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-rose-300">
                ABS
              </span>
            )}
          </div>
        </div>

        {/* Gear indicator */}
        <div className="flex flex-col items-end">
          <span className="mb-1 font-display text-[9px] font-semibold tracking-[0.2em] text-slate-400">
            GEAR
          </span>
          <div
            id="hud-gear"
            className={`flex h-12 w-12 items-center justify-center rounded-lg border font-display text-[28px] leading-none font-bold transition-colors ${
              isReverse
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                : isRedline
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-300'
                  : 'border-sky-300/25 bg-slate-900/70 text-white'
            }`}
          >
            {data.gear}
          </div>
        </div>
      </div>

      {/* Live throttle / brake telemetry bars */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div>
          <div className="mb-1 flex justify-between font-mono text-[9px] tracking-wider text-slate-400">
            <span>BRK</span>
            <span>{brakeBarWidth}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-rose-500 transition-[width] duration-75"
              style={{ width: `${brakeBarWidth}%` }}
            />
          </div>
        </div>
        <div>
          <div className="mb-1 flex justify-between font-mono text-[9px] tracking-wider text-slate-400">
            <span>THR</span>
            <span>{throttleBarWidth}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800/90">
            <div
              className="h-full rounded-full bg-sky-300 transition-[width] duration-75"
              style={{ width: `${throttleBarWidth}%` }}
            />
          </div>
        </div>
      </div>

      {/* Subtle max speed scale footer */}
      <div className="mt-2.5 flex items-center justify-between border-t border-white/8 pt-1.5 font-mono text-[9px] tracking-wider text-slate-500">
        <span>AUTO · 6-SPD</span>
        <span>{Math.round(GAME_CONFIG.physics.maxForwardSpeed * 3.6)} MAX</span>
      </div>
    </div>
  )
}
