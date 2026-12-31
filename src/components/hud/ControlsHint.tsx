import { useActiveKeySnapshot } from '../../systems/useVehicleControls'

interface KeycapProps {
  label: string
  active?: boolean
  wide?: boolean
}

function Keycap({ label, active = false, wide = false }: KeycapProps) {
  return (
    <span
      className={`inline-flex h-6 items-center justify-center rounded border font-mono text-[10px] font-semibold transition-all duration-75 ${
        wide ? 'px-2.5' : 'min-w-[24px] px-1.5'
      } ${
        active
          ? 'border-sky-300/80 bg-sky-400/25 text-white shadow-[0_0_12px_rgba(125,211,252,0.35)]'
          : 'border-white/15 bg-slate-900/70 text-slate-300'
      }`}
    >
      {label}
    </span>
  )
}

export function ControlsHint() {
  const keys = useActiveKeySnapshot()

  return (
    <div
      id="hud-controls"
      className="hud-panel hidden items-center gap-4 rounded-xl px-4 py-2 text-[10px] text-slate-300 md:flex"
    >
      <div className="flex items-center gap-1.5">
        <Keycap label="W" active={keys.forward} />
        <Keycap label="↑" active={keys.forward} />
        <span className="ml-0.5 font-display tracking-wider text-slate-400">ACCEL</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Keycap label="S" active={keys.backward} />
        <Keycap label="↓" active={keys.backward} />
        <span className="ml-0.5 font-display tracking-wider text-slate-400">REV</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Keycap label="A" active={keys.left} />
        <Keycap label="D" active={keys.right} />
        <span className="ml-0.5 font-display tracking-wider text-slate-400">STEER</span>
      </div>
      <div className="flex items-center gap-1.5">
        <Keycap label="SPACE" active={keys.brake} wide />
        <span className="ml-0.5 font-display tracking-wider text-slate-400">BRAKE</span>
      </div>
      <div className="flex items-center gap-1.5 border-l border-white/10 pl-3.5">
        <Keycap label="R" />
        <span className="ml-0.5 font-display tracking-wider text-slate-400">RESET</span>
      </div>
    </div>
  )
}
