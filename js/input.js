/**
 * Mouse, wheel, and keyboard input handling for Fresnel Planisphere.
 */
window.FP = window.FP || {};

FP.Input = {
  isDragging: false,
  draggingBlockIndex: -1,
  dragStartAngle: 0,

  init(canvas) {
    canvas.addEventListener("mousedown", (e) => this.onMouseDown(e, canvas));
    window.addEventListener("mousemove", (e) => this.onMouseMove(e, canvas));
    window.addEventListener("mouseup", () => {
      this.isDragging = false;
      this.draggingBlockIndex = -1;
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
    if (FP.State.status !== "playing") return;
    const pos = this.getCanvasCoords(e, canvas);
    const S = FP.State;

    // 1. Check if player clicked a prism node
    const pIdx = S.prismNodes.findIndex(
      (n) => Math.hypot(pos.x - n.position.x, pos.y - n.position.y) <= n.size + 6
    );
    if (pIdx !== -1) {
      S.selectedType = "prism";
      S.selectedIndex = pIdx;
      S.prismNodes[pIdx].rotate(Math.PI / 2);
      FP.Mechanics.evaluate();
      return;
    }

    // 2. Check if player clicked a polarity block on the outer chamber
    const bIdx = S.polarityBlocks.findIndex(
      (b) => Math.hypot(pos.x - b.position.x, pos.y - b.position.y) <= (b.radius || 20)
    );
    if (bIdx !== -1) {
      S.selectedType = "polarity";
      S.selectedIndex = bIdx;
      this.draggingBlockIndex = bIdx;
      return;
    }

    // 3. Otherwise select closest ring within threshold
    const dx = pos.x - FP.Config.CENTER_X;
    const dy = pos.y - FP.Config.CENTER_Y;
    const dist = Math.hypot(dx, dy);

    let bestRing = -1;
    let bestDiff = Infinity;
    S.rings.forEach((_, idx) => {
      const diff = Math.abs(dist - FP.Config.RING_RADII[idx]);
      if (diff < FP.Config.RING_THICKNESS * 0.7 && diff < bestDiff) {
        bestDiff = diff;
        bestRing = idx;
      }
    });

    if (bestRing !== -1) {
      S.selectedType = "ring";
      S.selectedIndex = bestRing;
      S.selectedRing = bestRing;
      this.isDragging = true;
      this.dragStartAngle = Math.atan2(dy, dx);
    }
  },

  onMouseMove(e, canvas) {
    if (this.draggingBlockIndex !== -1) {
      const pos = this.getCanvasCoords(e, canvas);
      const angle = Math.atan2(
        pos.y - FP.Config.CENTER_Y,
        pos.x - FP.Config.CENTER_X
      );
      const rawNotch =
        ((angle + Math.PI / 2) / (Math.PI * 2)) * FP.Config.NOTCH_COUNT;
      const snappedNotch = FP.Mechanics.normalizeNotch(Math.round(rawNotch));
      const block = FP.State.polarityBlocks[this.draggingBlockIndex];
      if (block && snappedNotch !== block.notch) {
        FP.Mechanics.movePolarityBlock(
          this.draggingBlockIndex,
          snappedNotch - block.notch
        );
      }
      return;
    }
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

  cycleSelection() {
    const S = FP.State;
    const items = [];
    S.rings.forEach((_, i) => items.push({ type: "ring", index: i }));
    S.prismNodes.forEach((_, i) => items.push({ type: "prism", index: i }));
    S.polarityBlocks.forEach((_, i) => items.push({ type: "polarity", index: i }));
    if (items.length === 0) return;

    const cur = items.findIndex(
      (it) => it.type === S.selectedType && it.index === S.selectedIndex
    );
    const next = items[(cur + 1) % items.length];
    S.selectedType = next.type;
    S.selectedIndex = next.index;
    if (next.type === "ring") S.selectedRing = next.index;
  },

  actOnSelection(dir) {
    const S = FP.State;
    if (S.selectedType === "ring") {
      FP.Mechanics.rotateRing(S.selectedIndex, dir);
    } else if (S.selectedType === "prism" && S.prismNodes[S.selectedIndex]) {
      S.prismNodes[S.selectedIndex].rotate((dir * Math.PI) / 2);
      FP.Mechanics.evaluate();
    } else if (S.selectedType === "polarity" && S.polarityBlocks[S.selectedIndex]) {
      FP.Mechanics.movePolarityBlock(S.selectedIndex, dir);
    }
  },

  onKeyDown(e) {
    const S = FP.State;
    const key = e.key.toLowerCase();

    if (key === "r") {
      FP.Levels.load(S.levelIndex);
      return;
    }
    if (S.status !== "playing" || this.isDragging) return;

    if (e.key === "Tab") {
      e.preventDefault();
      this.cycleSelection();
    } else if (key === "q" || key === "a" || e.key === "ArrowLeft") {
      this.actOnSelection(-1);
    } else if (key === "e" || key === "d" || e.key === "ArrowRight") {
      this.actOnSelection(1);
    } else if (key === "w" || e.key === "ArrowUp") {
      S.selectedType = "ring";
      S.selectedRing = Math.min(S.rings.length - 1, S.selectedRing + 1);
      S.selectedIndex = S.selectedRing;
    } else if (key === "s" || e.key === "ArrowDown") {
      S.selectedType = "ring";
      S.selectedRing = Math.max(0, S.selectedRing - 1);
      S.selectedIndex = S.selectedRing;
    } else if (key === "z") {
      FP.Mechanics.undo();
    } else if (key === "x" || e.key === "Backspace") {
      if (S.selectedType === "polarity") {
        FP.Mechanics.disconnectPolarityBlock(S.selectedIndex);
      }
    } else if (key === "c") {
      S.showConstellationOverlay = !S.showConstellationOverlay;
    }
  }
};
