/**
 * Global namespace, configuration settings, and constants for Fresnel Planisphere.
 */
window.FP = window.FP || {};

FP.Config = {
  CANVAS_WIDTH: 900,
  CANVAS_HEIGHT: 700,
  CENTER_X: 450,
  CENTER_Y: 350,

  // Planisphere geometry
  NOTCH_COUNT: 12, // 30 degrees per notch
  SNAP_DEGREES: 15, // 15-degree rotational snapping
  ALIGNMENT_TOLERANCE_DEG: 7.5, // Adjustable angular tolerance
  ROTATION_LERP_SPEED: 14, // Smooth animation speed
  BEACON_RADIUS: 34,
  RING_RADII: [85, 140, 195, 250],
  RING_THICKNESS: 34,
  OUTER_CHAMBER_RADIUS: 305,

  // Polarity & beam constants
  POLARITY: {
    POSITIVE: "positive", // Warm Amber (+)
    NEGATIVE: "negative", // Cool Cyan (-)
    NEUTRAL: "neutral"    // White lighthouse beam
  },

  // Win / Lose thresholds
  MAX_SURGES: 3,
  PORTAL_STABILIZE_SECONDS: 1.5,
  LEVEL2_TIMER_SECONDS: 120,
  FOG_CRITICAL_THRESHOLD: 0.75,

  // Visual palette
  COLORS: {
    BG_INNER: "#0c1824",
    BG_OUTER: "#050a10",
    BRASS: "#c99e52",
    BRASS_DARK: "#5a4522",
    BRASS_HIGHLIGHT: "#f0cf88",
    AMBER: "#ffb84d",
    CYAN: "#4de8ff",
    NEUTRAL_BEAM: "#fff4d6",
    PORTAL_IDLE: "#384f66",
    PORTAL_ACTIVE: "#7effb2",
    DANGER: "#ff5c5c",
    MIST: "rgba(180, 215, 235, 0.22)"
  }
};

FP.State = {
  levelIndex: 0,
  selectedRing: 0,
  selectedType: "ring", // "ring" | "prism" | "polarity"
  selectedIndex: 0,
  moves: 0,
  surges: 0,
  showConstellationOverlay: false,
  portalChargeTimer: 0,
  transitionTimer: 0,
  elapsedTime: 0,
  screenState: "menu", // "menu" | "playing"
  status: "playing", // "playing" | "won" | "lost"
  undoStack: [],
  rings: [],
  prismNodes: [],
  beams: [],
  constellations: [],
  completedConstellations: 0,
  totalConstellations: 0,
  polarityBlocks: [],
  polarityPairs: [],
  polarityRejections: [],
  opticalBridges: [],
  portals: [],
  hazards: [],
  fogBand: {
    enabled: false,
    active: false,
    x: 0,
    width: 150,
    cycleDuration: 8.0,
    sweepDuration: 5.0
  },
  timerActive: false,
  fogTimer: 0,
  fogIntensity: 0
};
