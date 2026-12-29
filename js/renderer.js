/**
 * HTML5 Canvas renderer for Fresnel Planisphere.
 */
window.FP = window.FP || {};

FP.Renderer = {
  ctx: null,
  canvas: null,
  dpr: 1,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize());
  },

  resize() {
    if (!this.canvas || !this.ctx) return;
    const cfg = FP.Config;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Maintain logical 900x700 coordinate system with crisp HiDPI backing store
    this.canvas.width = cfg.CANVAS_WIDTH * this.dpr;
    this.canvas.height = cfg.CANVAS_HEIGHT * this.dpr;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  },

  notchToAngle(notch) {
    return (notch / FP.Config.NOTCH_COUNT) * Math.PI * 2 - Math.PI / 2;
  },

  getPolarityColor(polarity) {
    const C = FP.Config.COLORS;
    if (polarity === FP.Config.POLARITY.POSITIVE) return C.AMBER;
    if (polarity === FP.Config.POLARITY.NEGATIVE) return C.CYAN;
    return C.NEUTRAL_BEAM;
  },

  render() {
    const ctx = this.ctx;
    const cfg = FP.Config;
    const S = FP.State;

    ctx.clearRect(0, 0, cfg.CANVAS_WIDTH, cfg.CANVAS_HEIGHT);

    this.drawBackground(ctx, cfg);
    this.drawBeams(ctx, cfg, S);
    this.drawRings(ctx, cfg, S);
    this.drawConstellations(ctx, cfg, S);
    this.drawPolarityBlocks(ctx, cfg, S);
    this.drawPortals(ctx, cfg, S);
    this.drawHazards(ctx, cfg, S);
    this.drawBeaconCore(ctx, cfg);
  },

  drawBackground(ctx, cfg) {
    const grad = ctx.createRadialGradient(
      cfg.CENTER_X,
      cfg.CENTER_Y,
      20,
      cfg.CENTER_X,
      cfg.CENTER_Y,
      cfg.OUTER_CHAMBER_RADIUS + 140
    );
    grad.addColorStop(0, cfg.COLORS.BG_INNER);
    grad.addColorStop(0.65, "#08121c");
    grad.addColorStop(1, cfg.COLORS.BG_OUTER);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cfg.CANVAS_WIDTH, cfg.CANVAS_HEIGHT);

    // Screen boundary / lighthouse chamber frame
    ctx.strokeStyle = "rgba(201, 158, 82, 0.18)";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, cfg.CANVAS_WIDTH - 24, cfg.CANVAS_HEIGHT - 24);

    // Outer chamber brass rim
    ctx.beginPath();
    ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, cfg.OUTER_CHAMBER_RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = cfg.COLORS.BRASS_DARK;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Radial notch ticks
    for (let i = 0; i < cfg.NOTCH_COUNT; i++) {
      const a = this.notchToAngle(i);
      const r1 = cfg.BEACON_RADIUS + 8;
      const r2 = cfg.OUTER_CHAMBER_RADIUS;
      ctx.beginPath();
      ctx.moveTo(cfg.CENTER_X + Math.cos(a) * r1, cfg.CENTER_Y + Math.sin(a) * r1);
      ctx.lineTo(cfg.CENTER_X + Math.cos(a) * r2, cfg.CENTER_Y + Math.sin(a) * r2);
      ctx.strokeStyle = "rgba(201, 158, 82, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  },

  drawBeams(ctx, cfg, S) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    S.beams.forEach((beam) => {
      const angle = this.notchToAngle(beam.notch);
      const endRadius = beam.reachedOuter
        ? cfg.OUTER_CHAMBER_RADIUS
        : cfg.RING_RADII[beam.maxRingReached] + cfg.RING_THICKNESS * 0.4;

      const x1 = cfg.CENTER_X + Math.cos(angle) * cfg.BEACON_RADIUS;
      const y1 = cfg.CENTER_Y + Math.sin(angle) * cfg.BEACON_RADIUS;
      const x2 = cfg.CENTER_X + Math.cos(angle) * endRadius;
      const y2 = cfg.CENTER_Y + Math.sin(angle) * endRadius;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = this.getPolarityColor(beam.polarity);
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.stroke();
    });

    ctx.restore();
  },

  drawRings(ctx, cfg, S) {
    S.rings.forEach((ring, rIdx) => {
      const radius = cfg.RING_RADII[rIdx];
      const isSelected = rIdx === S.selectedRing;

      // Brass ring track
      ctx.beginPath();
      ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected
        ? cfg.COLORS.BRASS_HIGHLIGHT
        : cfg.COLORS.BRASS_DARK;
      ctx.lineWidth = cfg.RING_THICKNESS;
      ctx.stroke();

      // Inner/outer border
      ctx.beginPath();
      ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isSelected ? cfg.COLORS.BRASS : "rgba(201,158,82,0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Apertures
      ring.apertures.forEach((ap) => {
        const worldNotch = FP.Mechanics.normalizeNotch(ap.notch + ring.rotation);
        const angle = this.notchToAngle(worldNotch);
        const ax = cfg.CENTER_X + Math.cos(angle) * radius;
        const ay = cfg.CENTER_Y + Math.sin(angle) * radius;

        ctx.beginPath();
        ctx.arc(ax, ay, 11, 0, Math.PI * 2);
        ctx.fillStyle = "#08121c";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.getPolarityColor(ap.filter);
        ctx.stroke();
      });
    });
  },

  drawConstellations(ctx, cfg, S) {
    S.constellations.forEach((c) => {
      // Draw bridge lines if complete or overlay is toggled
      if (c.complete || S.showConstellationOverlay) {
        ctx.beginPath();
        c.nodes.forEach((node, idx) => {
          const r = cfg.RING_RADII[node.ringIndex];
          const a = this.notchToAngle(node.notch);
          const x = cfg.CENTER_X + Math.cos(a) * r;
          const y = cfg.CENTER_Y + Math.sin(a) * r;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = c.complete
          ? "rgba(255, 244, 214, 0.75)"
          : "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = c.complete ? 2.5 : 1;
        ctx.setLineDash(c.complete ? [] : [4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw star nodes
      c.nodes.forEach((node) => {
        const r = cfg.RING_RADII[node.ringIndex];
        const a = this.notchToAngle(node.notch);
        const x = cfg.CENTER_X + Math.cos(a) * r;
        const y = cfg.CENTER_Y + Math.sin(a) * r;

        ctx.beginPath();
        ctx.arc(x, y, node.lit ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = node.lit ? "#ffffff" : "rgba(255,255,255,0.22)";
        ctx.fill();
      });
    });
  },

  drawPolarityBlocks(ctx, cfg, S) {
    S.polarityBlocks.forEach((block) => {
      const a = this.notchToAngle(block.notch);
      const r = cfg.OUTER_CHAMBER_RADIUS;
      const x = cfg.CENTER_X + Math.cos(a) * r;
      const y = cfg.CENTER_Y + Math.sin(a) * r;
      const color = this.getPolarityColor(block.polarity);

      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = block.powered ? color : "#101c28";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.fillStyle = block.powered ? "#081018" : color;
      ctx.font = "bold 16px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        block.polarity === FP.Config.POLARITY.POSITIVE ? "+" : "−",
        x,
        y + 1
      );
    });
  },

  drawPortals(ctx, cfg, S) {
    S.portals.forEach((portal) => {
      const a = this.notchToAngle(portal.notch);
      const r = cfg.OUTER_CHAMBER_RADIUS + 26;
      const x = cfg.CENTER_X + Math.cos(a) * r;
      const y = cfg.CENTER_Y + Math.sin(a) * r;

      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fillStyle = portal.active
        ? cfg.COLORS.PORTAL_ACTIVE
        : cfg.COLORS.PORTAL_IDLE;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    });
  },

  drawHazards(ctx, cfg, S) {
    S.hazards.forEach((h) => {
      if (h.type === "mist") {
        const r = cfg.RING_RADII[h.ringIndex];
        const a = this.notchToAngle(h.notch);
        const x = cfg.CENTER_X + Math.cos(a) * r;
        const y = cfg.CENTER_Y + Math.sin(a) * r;

        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fillStyle = cfg.COLORS.MIST;
        ctx.fill();
      }
    });
  },

  drawBeaconCore(ctx, cfg) {
    const grad = ctx.createRadialGradient(
      cfg.CENTER_X,
      cfg.CENTER_Y,
      4,
      cfg.CENTER_X,
      cfg.CENTER_Y,
      cfg.BEACON_RADIUS
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.5, cfg.COLORS.AMBER);
    grad.addColorStop(1, "rgba(255, 184, 77, 0)");

    ctx.beginPath();
    ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, cfg.BEACON_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }
};
