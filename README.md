# NEON CITY

Initial playable foundation for **NEON CITY**, an open-world 3D urban driving and racing game built with **React**, **TypeScript**, **Vite**, **Three.js**, **React Three Fiber**, **React Three Drei**, **React Three Rapier**, and **Tailwind CSS**.

## Features
- Procedural twilight city grid with connected multi-lane asphalt avenues, crosswalk intersections, raised concrete sidewalks, instanced streetlights, and wet-asphalt light pools.
- Varied architectural buildings (setback towers, cantilever towers, twin podium towers, glass high-rises, mid-rise blocks) with aspect-scaled window UVs and static Rapier colliders.
- Distant skyline silhouette ring, custom GLSL blue-hour twilight sky dome, atmospheric fog, procedural HDR-like `Lightformer` reflections, and player-tracking soft directional shadows.
- Sculpted fastback sports coupe with clearcoat metallic paint, tinted glasshouse, GT rear wing, forward LED headlights (`SpotLight` beams), reactive full-width crimson LED taillight bar, reverse lamps, articulated 4-wheel steering and rolling spin, and contact AO shadow.
- Arcade-sim vehicle physics powered by Rapier (`ccd`, anti-flip lock, safety floor clamp, automatic 6-speed shifting, lateral grip / handbrake drift, suspension pitch/roll).
- Smooth velocity-adaptive third-person chase camera with dynamic FOV.
- Modern smoked-glass HUD with digital `KM/H` speedometer, segmented `RPM × 1000` arc, gear indicator, live `METRO GRID` 2D Canvas minimap, and active keycap controls bar.

## Controls
| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / Reverse |
| `A` / `←` | Steer left |
| `D` / `→` | Steer right |
| `Space` | Handbrake / Drift |
| `R` | Reset vehicle to starting avenue |

## Run Locally
```bash
git clone https://github.com/akshita25-tech/neon-city.git
cd neon-city
npm install
npm run dev
```

Open the local URL printed by Vite in your browser.

To build for production:
```bash
npm run build
npm run preview
```

## Architecture
- `src/config/gameConfig.ts` — World, atmosphere, vehicle, physics, camera, and HUD configuration.
- `src/types/game.ts` — Shared TypeScript interfaces.
- `src/state/gameStore.ts` — Zero-re-render telemetry store and throttled HUD subscription.
- `src/systems/` — Procedural PBR textures, deterministic city layout generator, keyboard input hook.
- `src/physics/vehiclePhysics.ts` — Pure vehicle dynamics and automatic transmission solver.
- `src/components/` — Modular `scene`, `environment`, `roads`, `buildings`, `vehicle`, `camera`, and `hud` components.
