/**
 * Entry point, main game loop, and HUD synchronization.
 */
window.FP = window.FP || {};

(function () {
  let lastTime = 0;

  function updateHUD() {
    const S = FP.State;
    const level = FP.Levels.current();

    document.getElementById("hud-level").textContent = level.name;

    const alignedPrisms = S.prismNodes.filter((n) => n.alignmentStatus === "aligned").length;
    document.getElementById("hud-prisms").textContent =
      `${alignedPrisms} / ${S.prismNodes.length}`;

    document.getElementById("hud-constellations").textContent =
      `${S.completedConstellations} / ${S.totalConstellations}`;

    const reqBridges = S.portals[0]?.requiredPolarityPairs || 0;
    const stableBridges = S.opticalBridges.filter((b) => b.stable).length;
    document.getElementById("hud-bridges").textContent =
      `${stableBridges} / ${reqBridges}`;

    const activePortals = S.portals.filter((p) => p.active).length;
    document.getElementById("hud-portals").textContent =
      `${activePortals} / ${S.portals.length}`;

    const timerEl = document.getElementById("hud-timer");
    const fogEl = document.getElementById("hud-fog");
    if (S.timerActive) {
      const secs = Math.ceil(S.fogTimer);
      const m = Math.floor(secs / 60);
      const s = String(secs % 60).padStart(2, "0");
      timerEl.textContent = `${m}:${s}`;
      const isCrit = S.fogIntensity >= FP.Config.FOG_CRITICAL_THRESHOLD;
      timerEl.style.color = isCrit ? "#ff5c5c" : "";
      fogEl.textContent = `${Math.round(S.fogIntensity * 100)}%`;
      fogEl.style.color = isCrit ? "#ff5c5c" : "";
    } else {
      timerEl.textContent = "--";
      timerEl.style.color = "";
      fogEl.textContent = "--";
      fogEl.style.color = "";
    }

    // Contextual hint, selected object indicator & invalid polarity warning
    const ctxEl = document.getElementById("hud-context");
    if (S.polarityRejections.length > 0) {
      ctxEl.textContent = "⚠ Invalid Polarity Connection! Identical blocks cannot pair.";
      ctxEl.style.color = "#ff5c5c";
    } else if (S.selectedType === "ring" && S.rings[S.selectedIndex]) {
      const r = S.rings[S.selectedIndex];
      ctxEl.textContent = `Selected: Ring ${S.selectedIndex + 1} (${Math.round(r.rotationDeg)}°) • ${r.isAligned ? "ALIGNED" : "Rotate Q/E or Drag"}`;
      ctxEl.style.color = r.isAligned ? "#7effb2" : "";
    } else if (S.selectedType === "prism" && S.prismNodes[S.selectedIndex]) {
      const p = S.prismNodes[S.selectedIndex];
      ctxEl.textContent = `Selected: Prism ${p.id.toUpperCase()} • ${p.alignmentStatus === "aligned" ? "ALIGNED" : "Click or Q/E to align"}`;
      ctxEl.style.color = p.alignmentStatus === "aligned" ? "#7effb2" : "";
    } else if (S.selectedType === "polarity" && S.polarityBlocks[S.selectedIndex]) {
      const b = S.polarityBlocks[S.selectedIndex];
      ctxEl.textContent = `Selected: ${b.polarity === "positive" ? "+" : "−"} Block • ${b.locked ? "LOCKED IN BRIDGE (Press X to disconnect)" : "Drag or Q/E to move"}`;
      ctxEl.style.color = "";
    }

    const banner = document.getElementById("status-banner");
    const nextBtn = document.getElementById("btn-next");

    if (S.status === "won") {
      const hasNext = S.levelIndex < FP.Levels.data.length - 1;
      banner.textContent = hasNext
        ? "Sky Portal Stabilized! Advancing to next chamber..."
        : "All Chambers Restored! Lighthouse Beacon Active.";
      banner.classList.remove("hidden");
      if (hasNext) {
        nextBtn.classList.remove("hidden");
      }
    } else if (S.status === "lost") {
      banner.textContent = "Beacon Overloaded! Press R to Reset.";
      banner.classList.remove("hidden");
      nextBtn.classList.add("hidden");
    } else {
      banner.classList.add("hidden");
      nextBtn.classList.add("hidden");
    }
  }

  function update(dt) {
    FP.Mechanics.update(dt);
    updateHUD();
  }

  function render() {
    FP.Renderer.render();
  }

  function loop(timestamp) {
    const dt = lastTime ? Math.min(0.1, (timestamp - lastTime) / 1000) : 0;
    lastTime = timestamp;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const mainMenu = document.getElementById("main-menu");
    const instScreen = document.getElementById("instructions-screen");

    FP.Renderer.init(canvas);
    FP.Input.init(canvas);
    FP.Levels.load(0);

    function startGame() {
      FP.State.screenState = "playing";
      mainMenu.classList.add("hidden");
      instScreen.classList.add("hidden");
      FP.Levels.load(0);
    }

    document.getElementById("btn-play").addEventListener("click", startGame);
    document.getElementById("btn-start-from-inst").addEventListener("click", startGame);
    document.getElementById("btn-instructions").addEventListener("click", () => {
      mainMenu.classList.add("hidden");
      instScreen.classList.remove("hidden");
    });
    document.getElementById("btn-back-menu").addEventListener("click", () => {
      instScreen.classList.add("hidden");
      mainMenu.classList.remove("hidden");
    });
    document.getElementById("btn-menu").addEventListener("click", () => {
      FP.State.screenState = "menu";
      instScreen.classList.add("hidden");
      mainMenu.classList.remove("hidden");
    });

    document.getElementById("btn-mute").addEventListener("click", (e) => {
      const muted = FP.Audio.toggleMute();
      e.target.textContent = muted ? "Unmute" : "Mute";
    });
    document.getElementById("btn-undo").addEventListener("click", () => {
      FP.Mechanics.undo();
    });
    document.getElementById("btn-reset").addEventListener("click", () => {
      FP.Levels.load(FP.State.levelIndex);
    });
    document.getElementById("btn-next").addEventListener("click", () => {
      FP.Levels.load(FP.State.levelIndex + 1);
    });

    requestAnimationFrame(loop);
  });
})();
