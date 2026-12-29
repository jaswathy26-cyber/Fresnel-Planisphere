/**
 * Core game mechanics: ring rotation, beam propagation, constellations,
 * polarity circuits, hazards, and win/lose evaluation.
 */
window.FP = window.FP || {};

FP.Mechanics = {
  normalizeNotch(notch) {
    const n = FP.Config.NOTCH_COUNT;
    return ((notch % n) + n) % n;
  },

  getBlockAABB(x, y, halfSize = 18) {
    return {
      left: x - halfSize,
      right: x + halfSize,
      top: y - halfSize,
      bottom: y + halfSize
    };
  },

  aabbOverlap(a, b) {
    return !(
      a.right <= b.left ||
      a.left >= b.right ||
      a.bottom <= b.top ||
      a.top >= b.bottom
    );
  },

  isWithinPlayableArea(aabb) {
    const margin = 14;
    return (
      aabb.left >= margin &&
      aabb.right <= FP.Config.CANVAS_WIDTH - margin &&
      aabb.top >= margin &&
      aabb.bottom <= FP.Config.CANVAS_HEIGHT - margin
    );
  },

  canPlacePolarityBlock(blockIndex, targetNotch) {
    const S = FP.State;
    const N = FP.Config.NOTCH_COUNT;
    const n = this.normalizeNotch(targetNotch);
    const a = (n / N) * Math.PI * 2 - Math.PI / 2;
    const r = FP.Config.OUTER_CHAMBER_RADIUS;
    const x = FP.Config.CENTER_X + Math.cos(a) * r;
    const y = FP.Config.CENTER_Y + Math.sin(a) * r;
    const candidateBox = this.getBlockAABB(x, y, 18);

    if (!this.isWithinPlayableArea(candidateBox)) return false;

    for (let i = 0; i < S.polarityBlocks.length; i++) {
      if (i === blockIndex) continue;
      const other = S.polarityBlocks[i];
      const otherBox = this.getBlockAABB(other.position.x, other.position.y, 18);
      if (this.aabbOverlap(candidateBox, otherBox)) return false;
    }
    return true;
  },

  movePolarityBlock(blockIndex, deltaNotch) {
    const S = FP.State;
    const block = S.polarityBlocks[blockIndex];
    if (!block || S.status !== "playing") return false;
    if (block.locked) {
      // Locked in a stable bridge; must be deliberately disconnected first
      block.invalidTimer = 0.25;
      return false;
    }

    const targetNotch = this.normalizeNotch(block.notch + deltaNotch);
    if (!this.canPlacePolarityBlock(blockIndex, targetNotch)) {
      block.invalidTimer = 0.45;
      return false;
    }

    block.notch = targetNotch;
    block.invalidTimer = 0;
    S.moves += 1;
    if (FP.Audio) FP.Audio.playRotate();
    this.evaluate();
    return true;
  },

  disconnectPolarityBlock(blockIndex) {
    const S = FP.State;
    const block = S.polarityBlocks[blockIndex];
    if (!block || !block.locked) return;
    block.locked = false;
    if (block.pairedWith) {
      const partner = S.polarityBlocks.find((b) => b.id === block.pairedWith);
      if (partner) partner.locked = false;
    }
    this.evaluate();
  },

  normalizeDeg(deg) {
    return ((deg % 360) + 360) % 360;
  },

  snapDeg(deg) {
    const snap = FP.Config.SNAP_DEGREES;
    return this.normalizeDeg(Math.round(deg / snap) * snap);
  },

  rotateRing(ringIndex, deltaSteps) {
    this.rotateRingDeg(ringIndex, deltaSteps * FP.Config.SNAP_DEGREES);
  },

  rotateRingDeg(ringIndex, deltaDeg) {
    const S = FP.State;
    if (S.status !== "playing") return;
    if (ringIndex < 0 || ringIndex >= S.rings.length) return;

    // Save undo snapshot
    S.undoStack.push(S.rings.map((r) => r.rotationDeg));

    const applyDelta = (ring, dDeg) => {
      ring.rotationDeg = this.snapDeg(ring.rotationDeg + dDeg);
      ring.rotation = this.normalizeNotch(
        Math.round(ring.rotationDeg / (360 / FP.Config.NOTCH_COUNT))
      );
    };

    const ring = S.rings[ringIndex];
    applyDelta(ring, deltaDeg);

    if (ring.linkedTo) {
      const target = S.rings[ring.linkedTo.ringIndex];
      if (target) {
        applyDelta(target, deltaDeg * ring.linkedTo.ratio);
      }
    }

    S.moves += 1;
    if (FP.Audio) FP.Audio.playRotate();
    this.evaluate();
  },

  undo() {
    const S = FP.State;
    if (S.status !== "playing" || S.undoStack.length === 0) return;

    const prev = S.undoStack.pop();
    prev.forEach((deg, idx) => {
      if (S.rings[idx]) {
        S.rings[idx].rotationDeg = deg;
        S.rings[idx].rotation = this.normalizeNotch(
          Math.round(deg / (360 / FP.Config.NOTCH_COUNT))
        );
      }
    });
    S.moves = Math.max(0, S.moves - 1);
    this.evaluate();
  },

  evaluate() {
    const S = FP.State;
    const N = FP.Config.NOTCH_COUNT;

    // Reset dynamic states
    S.beams = [];
    const tol = FP.Config.ALIGNMENT_TOLERANCE_DEG;
    S.rings.forEach((ring) => {
      let diff = Math.abs(ring.rotationDeg - (ring.targetDeg || 0));
      if (diff > 180) diff = 360 - diff;
      ring.isAligned = diff <= tol;
    });
    S.prismNodes.forEach((node) => {
      node.updateAlignment();
      node.setActive(false);
    });
    S.constellations.forEach((c) => {
      c.complete = false;
      c.nodes.forEach((n) => {
        n.lit = false;
      });
    });
    S.polarityBlocks.forEach((b) => {
      b.powered = false;
      b.pairedWith = null;
      b.connectionState = "disconnected";
      const a = (b.notch / N) * Math.PI * 2 - Math.PI / 2;
      b.position = {
        x: FP.Config.CENTER_X + Math.cos(a) * FP.Config.OUTER_CHAMBER_RADIUS,
        y: FP.Config.CENTER_Y + Math.sin(a) * FP.Config.OUTER_CHAMBER_RADIUS
      };
    });

    // Propagate radial beams from the central beacon across all 12 notches
    for (let notch = 0; notch < N; notch++) {
      let polarity = FP.Config.POLARITY.NEUTRAL;
      let blocked = false;
      let maxRingReached = -1;

      for (let rIdx = 0; rIdx < S.rings.length; rIdx++) {
        const ring = S.rings[rIdx];
        const localNotch = this.normalizeNotch(notch - ring.rotation);
        const aperture = ring.apertures.find((a) => a.notch === localNotch);

        if (!aperture) {
          blocked = true;
          break;
        }

        // Check mist hazard
        const hasMist = S.hazards.some(
          (h) => h.type === "mist" && h.ringIndex === rIdx && h.notch === notch
        );
        if (hasMist) {
          blocked = true;
          break;
        }

        if (aperture.filter !== FP.Config.POLARITY.NEUTRAL) {
          if (
            polarity !== FP.Config.POLARITY.NEUTRAL &&
            polarity !== aperture.filter
          ) {
            // Opposite filters cancel to neutral
            polarity = FP.Config.POLARITY.NEUTRAL;
          } else {
            polarity = aperture.filter;
          }
        }

        maxRingReached = rIdx;

        // Activate any aligned prism node at (rIdx, notch) unless obscured by sea-fog
        S.prismNodes.forEach((pNode) => {
          const inFog =
            S.fogBand.enabled &&
            S.fogBand.active &&
            Math.abs(pNode.position.x - S.fogBand.x) <= S.fogBand.width * 0.5;
          pNode.fogged = inFog;
          if (!inFog && pNode.ringIndex === rIdx && pNode.notch === notch && pNode.isAligned()) {
            pNode.setActive(true);
          }
        });

        // Light up any constellation node at (rIdx, notch)
        S.constellations.forEach((c) => {
          c.nodes.forEach((node) => {
            if (node.ringIndex === rIdx && node.notch === notch) {
              node.lit = true;
            }
          });
        });
      }

      if (maxRingReached >= 0) {
        S.beams.push({
          notch,
          polarity,
          maxRingReached,
          reachedOuter: !blocked
        });
      }

      // Power polarity blocks on the outer chamber if beam reached outer edge
      if (!blocked) {
        S.polarityBlocks.forEach((block) => {
          if (block.notch === notch) {
            if (
              polarity === block.polarity ||
              polarity === FP.Config.POLARITY.NEUTRAL
            ) {
              block.powered = true;
              block.connectionState = "connected";
            } else {
              // Mismatched polarity triggers a surge
              block.connectionState = "surge";
              S.surges = Math.min(FP.Config.MAX_SURGES, S.surges + 1);
            }
          }
        });
      }
    }

    // Build stable optical bridges from compatible pairs (unless disrupted by sea-fog)
    S.opticalBridges = S.polarityPairs.map((pair, idx) => {
      pair.a.locked = true;
      pair.b.locked = true;
      const midX = (pair.a.position.x + pair.b.position.x) * 0.5;
      const fogDisrupted =
        S.fogBand.enabled &&
        S.fogBand.active &&
        Math.abs(midX - S.fogBand.x) <= S.fogBand.width * 0.5;
      return {
        id: `bridge-${idx + 1}`,
        a: pair.a,
        b: pair.b,
        fogged: fogDisrupted,
        stable: !fogDisrupted,
        stability: fogDisrupted ? 0.25 : 1.0
      };
    });

    // Check constellation completion & gradual reveal (integrates bridge stability)
    let completedConstellations = 0;
    const hasStableBridge = S.opticalBridges.some((br) => br.stable);
    S.constellations.forEach((c) => {
      c.revealedCount = c.nodes.filter((n) => n.lit).length;
      const nodesLit = c.revealedCount === c.nodes.length && c.nodes.length > 0;
      c.complete = nodesLit && (S.polarityPairs.length === 0 || hasStableBridge);
      if (c.complete) completedConstellations += 1;
    });
    S.completedConstellations = completedConstellations;
    S.totalConstellations = S.constellations.length;

    // Evaluate adjacent polarity block pairings (1 pairing per block)
    S.polarityPairs = [];
    S.polarityRejections = [];
    for (let i = 0; i < S.polarityBlocks.length; i++) {
      for (let j = i + 1; j < S.polarityBlocks.length; j++) {
        const a = S.polarityBlocks[i];
        const b = S.polarityBlocks[j];
        const diff = Math.abs(a.notch - b.notch);
        const isAdjacent = diff === 1 || diff === N - 1;
        if (!isAdjacent) continue;

        if (a.polarity !== b.polarity) {
          if (!a.pairedWith && !b.pairedWith) {
            a.pairedWith = b.id;
            b.pairedWith = a.id;
            S.polarityPairs.push({ a, b });
          }
        } else {
          S.polarityRejections.push({ a, b });
        }
      }
    }

    // Check opposite polarity pairs (+ and - both powered, or paired)
    const posPowered = S.polarityBlocks.filter(
      (b) => b.polarity === FP.Config.POLARITY.POSITIVE && b.powered
    ).length;
    const negPowered = S.polarityBlocks.filter(
      (b) => b.polarity === FP.Config.POLARITY.NEGATIVE && b.powered
    ).length;
    const polarityPairs = Math.max(
      S.polarityPairs.length,
      Math.min(posPowered, negPowered)
    );

    // Update Sky Portals: require all required constellations, prism alignment, & stable bridges
    const stableBridges = (S.opticalBridges || []).filter((br) => br.stable).length;
    const allPrismsAligned =
      S.prismNodes.length === 0 ||
      S.prismNodes.every((n) => n.alignmentStatus === "aligned");

    S.portals.forEach((p) => {
      const reqConst = p.requiredConstellations || 0;
      const reqBridges = p.requiredPolarityPairs || 0;
      p.active =
        allPrismsAligned &&
        completedConstellations >= reqConst &&
        Math.max(stableBridges, polarityPairs) >= reqBridges;
    });

    // Check lose condition
    if (S.surges >= FP.Config.MAX_SURGES) {
      S.status = "lost";
    }
  },

  update(dt) {
    const S = FP.State;
    S.elapsedTime += dt;

    // Automatic progression to next level after completion message
    if (S.status === "won") {
      if (S.levelIndex < FP.Levels.data.length - 1) {
        S.transitionTimer += dt;
        if (S.transitionTimer >= 2.5) {
          FP.Levels.load(S.levelIndex + 1);
        }
      }
      return;
    }

    // Predictable sea-fog refraction band cycle with safe intervals (Level 2)
    if (S.fogBand.enabled && S.status === "playing") {
      const cyclePos = S.elapsedTime % S.fogBand.cycleDuration;
      if (cyclePos < S.fogBand.sweepDuration) {
        S.fogBand.active = true;
        const progress = cyclePos / S.fogBand.sweepDuration;
        S.fogBand.x =
          -S.fogBand.width * 0.5 +
          progress * (FP.Config.CANVAS_WIDTH + S.fogBand.width);
      } else {
        S.fogBand.active = false;
      }
      this.evaluate();
    }

    // 120-second fog countdown & gradual intensity (Level 2)
    if (S.timerActive && S.status === "playing") {
      S.fogTimer = Math.max(0, S.fogTimer - dt);
      S.fogIntensity = 1 - S.fogTimer / FP.Config.LEVEL2_TIMER_SECONDS;
      if (S.fogTimer <= 0) {
        S.status = "lost";
      }
    }

    // Smooth rotational animation with shortest-path 0/360 wrapping
    const speed = FP.Config.ROTATION_LERP_SPEED;
    S.polarityBlocks.forEach((b) => {
      if (b.invalidTimer > 0) b.invalidTimer = Math.max(0, b.invalidTimer - dt);
    });
    S.rings.forEach((ring) => {
      let diff = ring.rotationDeg - ring.visualAngleDeg;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      if (Math.abs(diff) < 0.1) {
        ring.visualAngleDeg = ring.rotationDeg;
      } else {
        ring.visualAngleDeg = this.normalizeDeg(
          ring.visualAngleDeg + diff * Math.min(1, dt * speed)
        );
      }
    });

    if (S.status !== "playing") return;

    const allPortalsActive =
      S.portals.length > 0 && S.portals.every((p) => p.active);

    if (allPortalsActive) {
      S.portalChargeTimer += dt;
      if (S.portalChargeTimer >= FP.Config.PORTAL_STABILIZE_SECONDS) {
        S.status = "won";
        if (FP.Audio) FP.Audio.playPortal();
      }
    } else {
      S.portalChargeTimer = 0;
    }
  }
};
