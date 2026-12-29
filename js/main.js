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
    document.getElementById("hud-moves").textContent = String(S.moves);
    document.getElementById("hud-surges").textContent =
      `${S.surges} / ${FP.Config.MAX_SURGES}`;

    const activePortals = S.portals.filter((p) => p.active).length;
    document.getElementById("hud-portals").textContent =
      `${activePortals} / ${S.portals.length}`;

    const timerEl = document.getElementById("hud-timer");
    if (S.timerActive) {
      const secs = Math.ceil(S.fogTimer);
      const m = Math.floor(secs / 60);
      const s = String(secs % 60).padStart(2, "0");
      timerEl.textContent = `${m}:${s}`;
      timerEl.style.color =
        S.fogIntensity >= FP.Config.FOG_CRITICAL_THRESHOLD ? "#ff5c5c" : "";
    } else {
      timerEl.textContent = "--";
      timerEl.style.color = "";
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
      instScreen.classList.add("hidden");
      mainMenu.classList.remove("hidden");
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
