import { GAME_CONFIG } from '../../config/gameConfig'
import { ControlsHint } from './ControlsHint'
import { Minimap } from './Minimap'
import { Speedometer } from './Speedometer'

export function HUD() {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-6">
      {/* Top Bar: Game Title & minimal atmospheric heading */}
      <header className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-[0.22em] text-white sm:text-3xl hud-text-shadow">
            {GAME_CONFIG.title}
          </h1>
          <div className="mt-1 flex items-center gap-2.5">
            <span className="h-[2px] w-10 bg-sky-300/80" />
            <span className="font-mono text-[10px] tracking-[0.24em] text-slate-300/85 hud-text-shadow">
              {GAME_CONFIG.subtitle}
            </span>
          </div>
        </div>

        {/* Compact mobile-friendly control hint */}
        <div className="hud-panel rounded-lg px-3 py-1.5 font-mono text-[10px] tracking-widest text-slate-300/90 md:hidden">
          WASD / ARROWS · SPACE
        </div>
      </header>

      {/* Bottom Telemetry Deck */}
      <footer className="flex items-end justify-between gap-4">
        <Minimap />
        <ControlsHint />
        <Speedometer />
      </footer>
    </div>
  )
}
