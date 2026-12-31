export type GearLabel = 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6'

export interface ControlState {
  forward: boolean
  backward: boolean
  left: boolean
  right: boolean
  brake: boolean
}

export interface VehicleTelemetry {
  speedKmh: number
  speedMs: number
  forwardSpeedMs: number
  gear: GearLabel
  rpmNormalized: number // 0..1
  steerAngle: number // radians
  braking: boolean
  reversing: boolean
  throttle: number // 0..1
  positionX: number
  positionY: number
  positionZ: number
  yaw: number // radians, 0 facing -Z
  pitch: number
  roll: number
  wheelSpin: number
  resetCount: number
}

export interface RoadAxisInfo {
  center: number
  width: number
  isMain: boolean
}

export interface IntersectionRect {
  x: number
  z: number
  width: number
  depth: number
  isMainX: boolean
  isMainZ: boolean
}

export interface RoadSegmentRect {
  x: number
  z: number
  length: number
  width: number
  axis: 'x' | 'z'
  isMain: boolean
}

export interface CityBlockRect {
  id: string
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  centerX: number
  centerZ: number
  width: number
  depth: number
  district: 'core' | 'midtown' | 'outer'
}

export type BuildingStyle =
  | 'glassTower'
  | 'setbackTower'
  | 'midriseBlock'
  | 'cantileverTower'
  | 'twinPodium'

export interface BuildingSpec {
  id: string
  x: number
  z: number
  width: number
  depth: number
  height: number
  style: BuildingStyle
  paletteIndex: number
  accentColor: string | null
  hasSpire: boolean
  hasRooftopUnits: boolean
  hasHelipad: boolean
  hasGroundCanopy: boolean
  rotationY: number
}

export interface StreetLightSpec {
  x: number
  z: number
  yaw: number // pole arm points toward road center along local +Z
  isMain: boolean
}

export interface DistantTowerSpec {
  x: number
  z: number
  width: number
  depth: number
  height: number
  shade: number
}

export interface CityLayoutData {
  xRoads: RoadAxisInfo[]
  zRoads: RoadAxisInfo[]
  intersections: IntersectionRect[]
  roadSegments: RoadSegmentRect[]
  blocks: CityBlockRect[]
  buildings: BuildingSpec[]
  streetLights: StreetLightSpec[]
  distantTowers: DistantTowerSpec[]
  bounds: {
    minX: number
    maxX: number
    minZ: number
    maxZ: number
  }
}
