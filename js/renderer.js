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
    this.drawPrismNodes(ctx, cfg, S);
    this.drawConstellations(ctx, cfg, S);
    this.drawPolarityBlocks(ctx, cfg, S);
    this.drawPortals(ctx, cfg, S);
    this.drawHazards(ctx, cfg, S);
    this.drawSeaFogBand(ctx, cfg, S);
    this.drawBeaconCore(ctx, cfg);

    if (S.levelIndex === 0 && S.status === "playing") {
      ctx.save();
      ctx.fillStyle = "rgba(8, 16, 24, 0.78)";
      ctx.strokeStyle = "rgba(201, 158, 82, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cfg.CENTER_X - 270, 18, 540, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e6eef5";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "Click a ring (or W/S) to select • Q/E or Drag to rotate • Click diamond prisms to align",
        cfg.CENTER_X,
        32
      );
      ctx.restore();
    }
  },

  drawBackground(ctx, cfg) {
    const t = FP.State.elapsedTime || 0;

    // Deep coastal night sky base
    const grad = ctx.createRadialGradient(
      cfg.CENTER_X,
      cfg.CENTER_Y,
      20,
      cfg.CENTER_X,
      cfg.CENTER_Y,
      cfg.OUTER_CHAMBER_RADIUS + 180
    );
    grad.addColorStop(0, cfg.COLORS.BG_INNER);
    grad.addColorStop(0.65, "#08121c");
    grad.addColorStop(1, cfg.COLORS.BG_OUTER);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cfg.CANVAS_WIDTH, cfg.CANVAS_HEIGHT);

    // 1. Star-filled night sky & sweeping outer lighthouse beam (visible in corners)
    this.drawNightSkyAndWaves(ctx, cfg, t);

    // 2. Arched observation windows & metallic platforms
    this.drawLighthouseArchitecture(ctx, cfg, t);

    // 3. Circular Fresnel lens stepped glass rings (subtle, behind puzzle)
    this.drawFresnelLensBackdrop(ctx, cfg);

    // Screen boundary / lighthouse chamber frame
    ctx.strokeStyle = "rgba(201, 158, 82, 0.22)";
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

  drawNightSkyAndWaves(ctx, cfg, t) {
    ctx.save();
    // Twinkling stars
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197 + 43) % (cfg.CANVAS_WIDTH - 40)) + 20;
      const sy = ((i * 131 + 29) % 360) + 20;
      const dist = Math.hypot(sx - cfg.CENTER_X, sy - cfg.CENTER_Y);
      if (dist < cfg.OUTER_CHAMBER_RADIUS + 20) continue;

      const alpha = 0.25 + 0.35 * Math.sin(t * 1.6 + i);
      ctx.fillStyle = `rgba(220, 238, 255, ${alpha.toFixed(2)})`;
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Animated sweeping outer lighthouse beam
    const sweepAngle = Math.sin(t * 0.35) * 0.55 - Math.PI / 2;
    const beamGrad = ctx.createRadialGradient(
      cfg.CENTER_X,
      cfg.CENTER_Y,
      cfg.OUTER_CHAMBER_RADIUS,
      cfg.CENTER_X,
      cfg.CENTER_Y,
      cfg.CANVAS_WIDTH * 0.75
    );
    beamGrad.addColorStop(0, "rgba(255, 224, 150, 0.10)");
    beamGrad.addColorStop(1, "rgba(255, 224, 150, 0)");

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(cfg.CENTER_X, cfg.CENTER_Y);
    ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, cfg.CANVAS_WIDTH * 0.75, sweepAngle - 0.14, sweepAngle + 0.14);
    ctx.closePath();
    ctx.fill();

    // Distant ocean waves along the bottom horizon
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      const baseY = cfg.CANVAS_HEIGHT - 42 + layer * 16;
      ctx.moveTo(0, cfg.CANVAS_HEIGHT);
      for (let x = 0; x <= cfg.CANVAS_WIDTH; x += 24) {
        const y = baseY + Math.sin(x * 0.02 + t * (1.2 + layer * 0.5) + layer) * 5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cfg.CANVAS_WIDTH, cfg.CANVAS_HEIGHT);
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? "rgba(18, 48, 72, 0.38)" : "rgba(10, 28, 44, 0.55)";
      ctx.fill();
    }
    ctx.restore();
  },

  drawLighthouseArchitecture(ctx, cfg, t) {
    ctx.save();
    // Side observation window frames
    const windows = [
      { x: 36, y: 120, w: 72, h: 170 },
      { x: cfg.CANVAS_WIDTH - 108, y: 120, w: 72, h: 170 }
    ];
    windows.forEach((win) => {
      ctx.strokeStyle = "rgba(115, 90, 45, 0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(win.x, win.y, win.w, win.h);
      ctx.beginPath();
      ctx.moveTo(win.x + win.w / 2, win.y);
      ctx.lineTo(win.x + win.w / 2, win.y + win.h);
      ctx.stroke();
    });

    // Metallic platforms & glowing optical instruments on lower flanks
    const platforms = [
      { x: 24, y: 555, w: 120, h: 14, instX: 70 },
      { x: cfg.CANVAS_WIDTH - 144, y: 555, w: 120, h: 14, instX: cfg.CANVAS_WIDTH - 70 }
    ];
    platforms.forEach((p, idx) => {
      ctx.fillStyle = "rgba(38, 48, 60, 0.75)";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = "rgba(201, 158, 82, 0.3)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(p.x, p.y, p.w, p.h);

      // Glowing optical instrument (brass gauge / prism stand)
      const glow = 0.45 + 0.25 * Math.sin(t * 2.2 + idx);
      ctx.beginPath();
      ctx.arc(p.instX, p.y - 14, 9, 0, Math.PI * 2);
      ctx.fillStyle = idx === 0
        ? `rgba(255, 184, 77, ${glow.toFixed(2)})`
        : `rgba(77, 232, 255, ${glow.toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = "rgba(201, 158, 82, 0.55)";
      ctx.stroke();
    });
    ctx.restore();
  },

  drawFresnelLensBackdrop(ctx, cfg) {
    ctx.save();
    // Concentric stepped Fresnel glass rings
    [60, 112, 168, 222, 278].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cfg.CENTER_X, cfg.CENTER_Y, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(130, 190, 220, 0.08)";
      ctx.lineWidth = 3;
      ctx.stroke();
    });
    ctx.restore();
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
    const symbols = ["☉", "☽", "✦", "♄"];

    S.rings.forEach((ring, rIdx) => {
      const radius = cfg.RING_RADII[rIdx];
      const isSelected = rIdx === S.selectedRing;
      const deg = ring.visualAngleDeg !== undefined ? ring.visualAngleDeg : (ring.rotation / cfg.NOTCH_COUNT) * 360;
      const rotAngle = (deg * Math.PI) / 180;

      ctx.save();
      ctx.translate(cfg.CENTER_X, cfg.CENTER_Y);
      ctx.rotate(rotAngle);

      // Brass star-wheel mask body
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ring.isAligned
        ? "#7effb2"
        : isSelected
          ? cfg.COLORS.BRASS_HIGHLIGHT
          : cfg.COLORS.BRASS_DARK;
      ctx.lineWidth = cfg.RING_THICKNESS;
      ctx.stroke();

      // Inner & outer circular pattern rims
      [radius - cfg.RING_THICKNESS * 0.5, radius + cfg.RING_THICKNESS * 0.5].forEach(
        (rimR) => {
          ctx.beginPath();
          ctx.arc(0, 0, rimR, 0, Math.PI * 2);
          ctx.strokeStyle = isSelected
            ? cfg.COLORS.BRASS
            : "rgba(201, 158, 82, 0.38)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      );

      // Angle markings around the mask perimeter
      for (let i = 0; i < cfg.NOTCH_COUNT; i++) {
        const a = (i / cfg.NOTCH_COUNT) * Math.PI * 2 - Math.PI / 2;
        const rIn = radius - cfg.RING_THICKNESS * 0.45;
        const rOut = radius - cfg.RING_THICKNESS * 0.25;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
        ctx.strokeStyle = "rgba(240, 207, 136, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Directional indicator (0-notch brass pointer at top of mask)
      const ptrY = -(radius + cfg.RING_THICKNESS * 0.52);
      ctx.beginPath();
      ctx.moveTo(0, ptrY - 7);
      ctx.lineTo(5, ptrY + 3);
      ctx.lineTo(-5, ptrY + 3);
      ctx.closePath();
      ctx.fillStyle = isSelected ? "#ffffff" : cfg.COLORS.BRASS;
      ctx.fill();

      // Distinct astronomical symbol etched on the mask
      ctx.fillStyle = isSelected
        ? "rgba(255, 244, 214, 0.85)"
        : "rgba(201, 158, 82, 0.55)";
      ctx.font = "14px serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(symbols[rIdx % symbols.length], 0, -(radius - 2));

      // Transparent cutout openings (apertures)
      ring.apertures.forEach((ap) => {
        const angle = (ap.notch / cfg.NOTCH_COUNT) * Math.PI * 2 - Math.PI / 2;
        const ax = Math.cos(angle) * radius;
        const ay = Math.sin(angle) * radius;

        ctx.beginPath();
        ctx.arc(ax, ay, 11, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(6, 12, 18, 0.85)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.getPolarityColor(ap.filter);
        ctx.stroke();
      });

      ctx.restore();
    });

    // Real-time angle indicator for the selected ring
    const sel = S.rings[S.selectedRing];
    if (sel) {
      const angleText = `${Math.round(sel.rotationDeg ?? 0)}°`;
      ctx.save();
      ctx.fillStyle = "rgba(8, 16, 24, 0.85)";
      ctx.strokeStyle = cfg.COLORS.BRASS;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cfg.CENTER_X - 30, cfg.CENTER_Y + cfg.OUTER_CHAMBER_RADIUS + 14, 60, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cfg.COLORS.BRASS_HIGHLIGHT;
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(angleText, cfg.CENTER_X, cfg.CENTER_Y + cfg.OUTER_CHAMBER_RADIUS + 26);
      ctx.restore();
    }
  },

  drawPrismNodes(ctx, cfg, S) {
    S.prismNodes.forEach((node, idx) => {
      const { x, y } = node.position;
      const color = this.getPolarityColor(node.polarity);
      const isAligned = node.alignmentStatus === "aligned";
      const isActive = node.activationState === "active";
      const isSelected = S.selectedType === "prism" && S.selectedIndex === idx;

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(x, y, node.size + 6, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(node.rotationAngle);

      if (isAligned) {
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
      }

      // Diamond/prism optical housing
      ctx.beginPath();
      ctx.moveTo(0, -node.size);
      ctx.lineTo(node.size * 0.75, 0);
      ctx.lineTo(0, node.size);
      ctx.lineTo(-node.size * 0.75, 0);
      ctx.closePath();

      ctx.fillStyle = isActive ? color : "rgba(16, 28, 40, 0.9)";
      ctx.fill();
      ctx.lineWidth = isAligned ? 2.5 : 1.5;
      ctx.strokeStyle = isAligned ? "#ffffff" : color;
      ctx.stroke();

      if (isAligned) ctx.restore();

      ctx.restore();
    });

    // Real-time angle indicator for the selected ring
    const sel = S.rings[S.selectedRing];
    if (sel) {
      const angleText = `${Math.round(sel.rotationDeg ?? 0)}°`;
      ctx.save();
      ctx.fillStyle = "rgba(8, 16, 24, 0.85)";
      ctx.strokeStyle = cfg.COLORS.BRASS;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cfg.CENTER_X - 30, cfg.CENTER_Y + cfg.OUTER_CHAMBER_RADIUS + 14, 60, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cfg.COLORS.BRASS_HIGHLIGHT;
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(angleText, cfg.CENTER_X, cfg.CENTER_Y + cfg.OUTER_CHAMBER_RADIUS + 26);
      ctx.restore();
    }
  },

  drawConstellations(ctx, cfg, S) {
    const t = S.elapsedTime || 0;

    S.constellations.forEach((c) => {
      // Conceal unlit constellations unless overlay is toggled
      if (c.complete || S.showConstellationOverlay) {
        ctx.save();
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
          ? "rgba(255, 244, 214, 0.85)"
          : "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = c.complete ? 2.5 : 1;
        if (c.complete) {
          ctx.setLineDash([10, 6]);
          ctx.lineDashOffset = -t * 28;
          ctx.shadowColor = "#fff4d6";
          ctx.shadowBlur = 10;
        } else {
          ctx.setLineDash([4, 4]);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Gradually reveal individual star points as they are lit
      c.nodes.forEach((node) => {
        if (!node.lit && !S.showConstellationOverlay) return;
        const r = cfg.RING_RADII[node.ringIndex];
        const a = this.notchToAngle(node.notch);
        const x = cfg.CENTER_X + Math.cos(a) * r;
        const y = cfg.CENTER_Y + Math.sin(a) * r;

        ctx.save();
        if (node.lit) {
          ctx.shadowColor = "#ffffff";
          ctx.shadowBlur = 12;
        }
        ctx.beginPath();
        ctx.arc(x, y, node.lit ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = node.lit ? "#ffffff" : "rgba(255,255,255,0.22)";
        ctx.fill();
        ctx.restore();
      });
    });
  },

  drawPolarityBlocks(ctx, cfg, S) {
    const t = S.elapsedTime || 0;

    // Stable optical bridges: glowing energy beams & animated light particles
    (S.opticalBridges || []).forEach((br) => {
      const { a, b } = br;
      ctx.save();
      ctx.strokeStyle = "rgba(126, 255, 178, 0.85)";
      ctx.lineWidth = 4;
      ctx.shadowColor = "#7effb2";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(a.position.x, a.position.y);
      ctx.lineTo(b.position.x, b.position.y);
      ctx.stroke();

      // Animated light particles traveling along the bridge
      for (let p = 0; p < 3; p++) {
        const prog = ((t * 0.65 + p / 3) % 1);
        const px = a.position.x + (b.position.x - a.position.x) * prog;
        const py = a.position.y + (b.position.y - a.position.y) * prog;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
      ctx.restore();
    });

    // Rejection indicators for identical-polarity adjacent blocks
    (S.polarityRejections || []).forEach(({ a, b }) => {
      ctx.save();
      ctx.strokeStyle = cfg.COLORS.DANGER;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(a.position.x, a.position.y);
      ctx.lineTo(b.position.x, b.position.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const mx = (a.position.x + b.position.x) / 2;
      const my = (a.position.y + b.position.y) / 2;
      ctx.fillStyle = cfg.COLORS.DANGER;
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("×", mx, my);
      ctx.restore();
    });

    S.polarityBlocks.forEach((block, idx) => {
      const { x, y } = block.position;
      const color = this.getPolarityColor(block.polarity);
      const isSelected = S.selectedType === "polarity" && S.selectedIndex === idx;
      const isInvalid = (block.invalidTimer || 0) > 0;

      ctx.save();
      ctx.shadowColor = isInvalid || block.connectionState === "surge" ? cfg.COLORS.DANGER : color;
      ctx.shadowBlur = block.powered || isInvalid ? 16 : 8;

      if (isSelected || isInvalid) {
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.strokeStyle = isInvalid ? cfg.COLORS.DANGER : "#ffffff";
        ctx.lineWidth = 2;
        if (isInvalid) ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = block.powered ? color : "#101c28";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = block.connectionState === "surge" ? cfg.COLORS.DANGER : color;
      ctx.stroke();
      ctx.restore();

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
    const t = S.elapsedTime || 0;

    S.portals.forEach((portal) => {
      const a = this.notchToAngle(portal.notch);
      const r = cfg.OUTER_CHAMBER_RADIUS + 26;
      const x = cfg.CENTER_X + Math.cos(a) * r;
      const y = cfg.CENTER_Y + Math.sin(a) * r;

      ctx.save();
      if (!portal.active) {
        // Inactive portal: dim circular outline
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(120, 150, 180, 0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, 11, 0, Math.PI * 2);
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = "rgba(120, 150, 180, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Activated portal: celestial lighting, glowing rings & swirling particles
        const glowGrad = ctx.createRadialGradient(x, y, 2, x, y, 30);
        glowGrad.addColorStop(0, "rgba(255, 255, 255, 0.9)");
        glowGrad.addColorStop(0.45, "rgba(126, 255, 178, 0.45)");
        glowGrad.addColorStop(1, "rgba(126, 255, 178, 0)");
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowColor = cfg.COLORS.PORTAL_ACTIVE;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.strokeStyle = cfg.COLORS.PORTAL_ACTIVE;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Swirling celestial particles
        for (let i = 0; i < 4; i++) {
          const pAngle = t * 3 + (i * Math.PI) / 2;
          const px = x + Math.cos(pAngle) * 13;
          const py = y + Math.sin(pAngle) * 13;
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
      }
      ctx.restore();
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

  drawSeaFogBand(ctx, cfg, S) {
    // Critical fog warning indicator
    if (S.timerActive && S.fogIntensity >= cfg.FOG_CRITICAL_THRESHOLD) {
      ctx.save();
      const pulse = 0.55 + 0.45 * Math.sin((S.elapsedTime || 0) * 6);
      ctx.fillStyle = `rgba(255, 92, 92, ${pulse.toFixed(2)})`;
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚠ CRITICAL FOG INTENSITY", cfg.CENTER_X, 34);
      ctx.restore();
    }

    const fog = S.fogBand;
    if (!fog || !fog.enabled || !fog.active) return;

    const t = S.elapsedTime || 0;
    const halfW = fog.width * 0.5;
    const left = fog.x - halfW;

    ctx.save();
    const grad = ctx.createLinearGradient(left, 0, left + fog.width, 0);
    grad.addColorStop(0, "rgba(150, 200, 225, 0)");
    grad.addColorStop(0.35, "rgba(170, 215, 235, 0.22)");
    grad.addColorStop(0.5, "rgba(200, 235, 250, 0.30)");
    grad.addColorStop(0.65, "rgba(170, 215, 235, 0.22)");
    grad.addColorStop(1, "rgba(150, 200, 225, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(left, 0);
    for (let y = 0; y <= cfg.CANVAS_HEIGHT; y += 28) {
      const wave = Math.sin(y * 0.03 + t * 3.2) * 14;
      ctx.lineTo(left + fog.width + wave, y);
    }
    for (let y = cfg.CANVAS_HEIGHT; y >= 0; y -= 28) {
      const wave = Math.cos(y * 0.03 - t * 2.6) * 14;
      ctx.lineTo(left + wave, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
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
