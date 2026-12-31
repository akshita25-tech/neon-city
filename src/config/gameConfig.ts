export const GAME_CONFIG = {
  title: 'NEON CITY',
  subtitle: 'URBAN DRIVING FOUNDATION',

  world: {
    groundSize: 1600,
    gravity: -18,
    citySeed: 202607,
    // Road center-line coordinates along X and Z (creates 5x5 city blocks)
    xRoadCenters: [-176, -104, -36, 36, 104, 176] as readonly number[],
    zRoadCenters: [-176, -104, -36, 36, 104, 176] as readonly number[],
    mainRoadWidth: 22, // Wide central avenues at ±36
    sideRoadWidth: 16, // Standard two-way streets elsewhere
    mainRoadIndices: [2, 3] as readonly number[], // Indices in xRoadCenters/zRoadCenters
    sidewalkWidth: 3.4,
    sidewalkHeight: 0.15,
    streetLightSpacing: 26,
    outerBorderPadding: 14,
  },

  atmosphere: {
    backgroundColor: '#1a273b',
    horizonColor: '#3a5478',
    zenithColor: '#0e192b',
    glowColor: '#d98f68', // Subtle warm dusk horizon glow
    fogColor: '#253752',
    fogNear: 72,
    fogFar: 365,
    sunPosition: [140, 118, -160] as readonly [number, number, number],
    sunColor: '#ffe0b8',
    sunIntensity: 2.5,
    hemiSkyColor: '#8eb8e8',
    hemiGroundColor: '#283140',
    hemiIntensity: 1.28,
    fillColor: '#7eb7f2',
    fillIntensity: 0.72,
  },

  vehicle: {
    spawnPosition: [36, 0.72, 120] as readonly [number, number, number],
    spawnYaw: 0, // Facing -Z (north up Grand East Avenue toward city center)
    mass: 1450,
    chassisLength: 4.56,
    chassisWidth: 1.98,
    chassisHeight: 1.24,
    chassisGroundClearance: 0.18,
    wheelRadius: 0.35,
    wheelWidth: 0.27,
    wheelBaseHalf: 1.38, // Distance from center to front/rear axle
    trackHalf: 0.93, // Distance from center to left/right wheel center
    // Derived center height of physics body (so wheels sit flush on y=0)
    bodyCenterY: 0.68,
    // Paint & trim
    bodyColor: '#e6ecf2',
    accentColor: '#17a2c7',
    trimColor: '#151920',
    caliperColor: '#d9382e',
    rimColor: '#2a303a',
  },

  physics: {
    maxForwardSpeed: 58, // ~208 km/h
    maxReverseSpeed: 16, // ~58 km/h
    engineForce: 21.5, // m/s² peak acceleration factor in 1st
    reverseForce: 12.5,
    brakeForce: 32.0,
    handbrakeForce: 40.0,
    rollingResistance: 1.65,
    aeroDrag: 0.0052, // Tuned for ~208 km/h terminal velocity
    steerSpeed: 2.35, // max angular rad/s at optimal cornering speed
    steerResponse: 8.5, // how fast front wheels turn to target angle
    maxSteerAngle: 0.56, // radians (~32°)
    lateralGrip: 11.5, // standard cornering traction
    handbrakeGrip: 3.8, // tail-happy controlled drift when braking hard
    pitchResponse: 6.5,
    rollResponse: 6.0,
    maxPitch: 0.042,
    maxRoll: 0.055,
    // Automatic transmission gear top speeds in m/s (gears 1..6)
    gearSpeeds: [11, 20, 30, 40, 50, 62] as readonly number[],
  },

  camera: {
    followDistance: 8.2,
    followHeight: 3.25,
    lookAheadDistance: 5.5,
    lookAtHeight: 1.25,
    positionLag: 7.2,
    lookLag: 11.0,
    speedDistanceBoost: 2.4,
    baseFov: 52,
    maxFov: 66,
    fovLag: 5.0,
    minHeight: 1.15,
  },

  hud: {
    telemetryPublishHz: 24,
    minimapRadiusMeters: 155,
  },
} as const
