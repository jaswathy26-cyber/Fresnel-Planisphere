/**
 * Mouse, wheel, and keyboard input handling for Fresnel Planisphere.
 */
window.FP = window.FP || {};

FP.Input = {
  isDragging: false,
  dragStartAngle: 0,

  init(canvas) {
    canvas.addEventListener("mousedown", (e) => this.onMouseDown(e, canvas));
    window.addEventListener("mousemove", (e) => this.onMouseMove(e, canvas));
    window.addEventListener("mouseup", () => {
      this.isDragging = false;
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 1 : -1;
        FP.Mechanics.rotateRing(FP.State.selectedRing, delta);
      },
      { passive: false }
    );

    window.addEventListener("keydown", (e) => this.onKeyDown(e));
  },

  getCanvasCoords(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FP.Config.CANVAS_WIDTH / rect.width;
    const scaleY = FP.Config.CANVAS_HEIGHT / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  },

  onMouseDown(e, canvas) {
    const pos = this.getCanvasCoords(e, canvas);

    // Check if player clicked an independent prism node first
    const clickedNode = FP.State.prismNodes.find(
      (n) => Math.hypot(pos.x - n.position.x, pos.y - n.position.y) <= n.size + 4
    );
    if (clickedNode) {
      clickedNode.rotate(Math.PI / 2);
      FP.Mechanics.evaluate();
      return;
    }

    const dx = pos.x - FP.Config.CENTER_X;
    const dy = pos.y - FP.Config.CENTER_Y;
    const dist = Math.hypot(dx, dy);

    // Select closest ring within threshold
    let bestRing = -1;
    let bestDiff = Infinity;
    FP.State.rings.forEach((_, idx) => {
      const diff = Math.abs(dist - FP.Config.RING_RADII[idx]);
      if (diff < FP.Config.RING_THICKNESS * 0.7 && diff < bestDiff) {
        bestDiff = diff;
        bestRing = idx;
      }
    });

    if (bestRing !== -1) {
      FP.State.selectedRing = bestRing;
      this.isDragging = true;
      this.dragStartAngle = Math.atan2(dy, dx);
    }
  },

  onMouseMove(e, canvas) {
    if (!this.isDragging) return;
    const pos = this.getCanvasCoords(e, canvas);
    const dx = pos.x - FP.Config.CENTER_X;
    const dy = pos.y - FP.Config.CENTER_Y;
    const angle = Math.atan2(dy, dx);

    const stepAngle = (FP.Config.SNAP_DEGREES * Math.PI) / 180;
    let diff = angle - this.dragStartAngle;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;

    if (Math.abs(diff) >= stepAngle * 0.85) {
      const dir = diff > 0 ? 1 : -1;
      FP.Mechanics.rotateRing(FP.State.selectedRing, dir);
      this.dragStartAngle = angle;
    }
  },

  onKeyDown(e) {
    const S = FP.State;
    const key = e.key.toLowerCase();

    if (key === "q" || key === "a" || e.key === "ArrowLeft") {
      FP.Mechanics.rotateRing(S.selectedRing, -1);
    } else if (key === "e" || key === "d" || e.key === "ArrowRight") {
      FP.Mechanics.rotateRing(S.selectedRing, 1);
    } else if (key === "w" || e.key === "ArrowUp") {
      S.selectedRing = Math.min(S.rings.length - 1, S.selectedRing + 1);
    } else if (key === "s" || e.key === "ArrowDown") {
      S.selectedRing = Math.max(0, S.selectedRing - 1);
    } else if (key === "z") {
      FP.Mechanics.undo();
    } else if (key === "r") {
      FP.Levels.load(S.levelIndex);
    } else if (e.key === "Tab") {
      e.preventDefault();
      S.showConstellationOverlay = !S.showConstellationOverlay;
    }
  }
};
