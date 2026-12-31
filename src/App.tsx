import { Component, type ErrorInfo, type ReactNode } from 'react'
import { HUD } from './components/hud/HUD'
import { GameScene } from './components/scene/GameScene'
import { useVehicleControls } from './systems/useVehicleControls'

interface ErrorBoundaryState {
  hasError: boolean
  message: string
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'WebGL rendering error' }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('NEON CITY Scene error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#090d14] p-8 text-center text-slate-200">
          <div className="hud-panel max-w-md rounded-xl p-6">
            <h2 className="font-display text-xl font-bold tracking-widest text-white">
              RENDER ENGINE UNAVAILABLE
            </h2>
            <p className="mt-3 text-sm text-slate-400">{this.state.message}</p>
            <p className="mt-2 font-mono text-xs text-slate-500">
              Please ensure WebGL is enabled in your browser and reload the page.
            </p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export function App() {
  useVehicleControls()

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#090d14]">
      <SceneErrorBoundary>
        <GameScene />
      </SceneErrorBoundary>
      <HUD />
    </main>
  )
}

export default App
