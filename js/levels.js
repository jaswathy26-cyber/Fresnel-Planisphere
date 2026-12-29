/**
 * Level definitions and level management for Fresnel Planisphere.
 */
window.FP = window.FP || {};

FP.Levels = {
  data: [
    {
      id: 1,
      name: "1 — The Foundation",
      description: "Align the inner star-wheel apertures to bridge the Amber (+) and Cyan (-) blocks and ignite the Sky Portal.",
      rings: [
        {
          rotation: 2,
          apertures: [
            { notch: 0, filter: "positive" },
            { notch: 6, filter: "negative" }
          ]
        },
        {
          rotation: 4,
          apertures: [
            { notch: 0, filter: "neutral" },
            { notch: 6, filter: "neutral" }
          ]
        }
      ],
      constellations: [
        {
          id: "beacon_axis",
          name: "The Beacon Axis",
          nodes: [
            { ringIndex: 0, notch: 0 },
            { ringIndex: 1, notch: 0 },
            { ringIndex: 0, notch: 6 },
            { ringIndex: 1, notch: 6 }
          ]
        }
      ],
      polarityBlocks: [
        { notch: 0, polarity: "positive" },
        { notch: 6, polarity: "negative" }
      ],
      prismNodes: [
        { id: "p1", ringIndex: 0, notch: 0, rotationAngle: Math.PI / 2, targetAngle: 0, polarity: "positive" },
        { id: "p2", ringIndex: 1, notch: 6, rotationAngle: 0, targetAngle: 0, polarity: "negative" }
      ],
      portals: [
        { notch: 3, requiredConstellations: 1, requiredPolarityPairs: 1 }
      ],
      hazards: []
    },
    {
      id: 2,
      name: "2 — The Brass Works",
      description: "Geared rings rotate together. Watch for opposite-polarity alignment.",
      rings: [
        {
          rotation: 1,
          linkedTo: { ringIndex: 1, ratio: -1 },
          apertures: [
            { notch: 0, filter: "positive" },
            { notch: 4, filter: "negative" },
            { notch: 8, filter: "neutral" }
          ]
        },
        {
          rotation: 5,
          apertures: [
            { notch: 2, filter: "neutral" },
            { notch: 6, filter: "neutral" },
            { notch: 10, filter: "neutral" }
          ]
        },
        {
          rotation: 0,
          apertures: [
            { notch: 2, filter: "positive" },
            { notch: 6, filter: "negative" }
          ]
        }
      ],
      constellations: [
        {
          id: "brass_triad",
          name: "Brass Triad",
          nodes: [
            { ringIndex: 0, notch: 2 },
            { ringIndex: 1, notch: 2 },
            { ringIndex: 2, notch: 2 }
          ]
        }
      ],
      polarityBlocks: [
        { notch: 2, polarity: "positive" },
        { notch: 6, polarity: "negative" }
      ],
      portals: [
        { notch: 9, requiredConstellations: 1, requiredPolarityPairs: 1 }
      ],
      hazards: [
        { type: "mist", ringIndex: 1, notch: 10 }
      ]
    }
  ],

  load(index) {
    const clamped = Math.max(0, Math.min(index, this.data.length - 1));
    const template = this.data[clamped];
    const S = FP.State;

    S.levelIndex = clamped;
    S.selectedRing = 0;
    S.moves = 0;
    S.surges = 0;
    S.portalChargeTimer = 0;
    S.status = "playing";
    S.undoStack = [];

    S.rings = template.rings.map((r) => {
      const deg = (r.rotation * (360 / FP.Config.NOTCH_COUNT)) % 360;
      const targetDeg = r.targetDeg !== undefined ? r.targetDeg : 0;
      return {
        rotation: r.rotation,
        rotationDeg: deg,
        visualAngleDeg: deg,
        targetDeg,
        isAligned: false,
        linkedTo: r.linkedTo ? { ...r.linkedTo } : null,
        apertures: r.apertures.map((a) => ({ ...a }))
      };
    });

    S.constellations = template.constellations.map((c) => ({
      id: c.id,
      name: c.name,
      complete: false,
      revealedCount: 0,
      nodes: c.nodes.map((n) => ({ ...n, lit: false }))
    }));
    S.completedConstellations = 0;
    S.totalConstellations = S.constellations.length;

    S.polarityBlocks = template.polarityBlocks.map((b, idx) => {
      const a = (b.notch / FP.Config.NOTCH_COUNT) * Math.PI * 2 - Math.PI / 2;
      const r = FP.Config.OUTER_CHAMBER_RADIUS;
      return {
        id: b.id || `${b.polarity}-${idx + 1}`,
        notch: b.notch,
        polarity: b.polarity,
        radius: 20,
        position: {
          x: FP.Config.CENTER_X + Math.cos(a) * r,
          y: FP.Config.CENTER_Y + Math.sin(a) * r
        },
        powered: false,
        connectionState: "disconnected" // "disconnected" | "connected" | "surge"
      };
    });

    S.portals = template.portals.map((p) => ({
      ...p,
      active: false
    }));

    S.hazards = template.hazards.map((h) => ({ ...h }));

    S.prismNodes = (template.prismNodes || []).map(
      (p) => new FP.PlanisphereNode(p)
    );

    // Enable dynamic sea-fog refraction band & 120s countdown on Level 2+ (disabled in Level 1)
    const isFogLevel = template.id >= 2;
    S.fogBand.enabled = isFogLevel;
    S.fogBand.active = false;
    S.fogBand.x = -S.fogBand.width;
    S.timerActive = isFogLevel;
    S.fogTimer = isFogLevel ? FP.Config.LEVEL2_TIMER_SECONDS : 0;
    S.fogIntensity = 0;

    FP.Mechanics.evaluate();
  },

  current() {
    return this.data[FP.State.levelIndex];
  }
};
