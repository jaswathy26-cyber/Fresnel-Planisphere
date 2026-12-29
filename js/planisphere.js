/**
 * Reusable Planisphere & Prism Node objects for the central optical assembly.
 */
window.FP = window.FP || {};

FP.PlanisphereNode = class PlanisphereNode {
  constructor({
    id,
    ringIndex = 0,
    notch = 0,
    size = 14,
    rotationAngle = 0,
    targetAngle = 0,
    polarity = "neutral"
  }) {
    this.id = id;
    this.ringIndex = ringIndex;
    this.notch = notch;
    this.size = size;
    this.rotationAngle = rotationAngle;
    this.targetAngle = targetAngle;
    this.polarity = polarity;
    this.alignmentStatus = "misaligned"; // "aligned" | "misaligned"
    this.activationState = "idle";       // "idle" | "active"
    this.position = this.computePosition();
    this.updateAlignment();
  }

  computePosition() {
    const cfg = FP.Config;
    const r = cfg.RING_RADII[this.ringIndex] || cfg.BEACON_RADIUS + 24;
    const angle = (this.notch / cfg.NOTCH_COUNT) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cfg.CENTER_X + Math.cos(angle) * r,
      y: cfg.CENTER_Y + Math.sin(angle) * r
    };
  }

  rotate(stepRad = Math.PI / 2) {
    this.rotationAngle = (this.rotationAngle + stepRad) % (Math.PI * 2);
    this.updateAlignment();
  }

  isAligned() {
    const diff = Math.abs(this.rotationAngle - this.targetAngle) % (Math.PI * 2);
    return diff < 0.05 || Math.abs(diff - Math.PI * 2) < 0.05;
  }

  updateAlignment() {
    this.alignmentStatus = this.isAligned() ? "aligned" : "misaligned";
  }

  setActive(active) {
    this.activationState = active ? "active" : "idle";
  }
};
