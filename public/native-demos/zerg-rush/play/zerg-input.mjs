// Mado owns gameplay input. Keep browser permissions in the DOM event that
// granted user activation, and let the existing Swift menu handle the action.
export function createZergInput(getMemory, onReady) {
  const listeners = new AbortController();
  const on = (target, name, fn, options) =>
    target.addEventListener(name, fn, { ...options, signal: listeners.signal });
  // The host creates the canvas after WebAssembly instantiation.
  const surface = () => document.querySelector("#ada-canvas-root canvas[data-mado-window]");
  let playing = false, interrupted = false;
  let playRows = 0, selected = 0, left = 0, right = 0, top = 0, rowHeight = 0;
  let lockWanted = false, locked = false;

  function release() {
    lockWanted = false;
    if (document.pointerLockElement && document.pointerLockElement === surface()) {
      document.exitPointerLock();
    }
  }

  async function capture(target) {
    if (!target.requestPointerLock || document.pointerLockElement || interrupted) return;
    lockWanted = true;
    try {
      await target.requestPointerLock();
      if (!lockWanted) release();
    } catch {
      // Sandboxed embeds can deny lock. Mado still supplies movement over
      // the canvas, and the next click can retry after permissions change.
      lockWanted = false;
    }
  }

  function interrupt() {
    interrupted = true;
    release();
  }

  on(window, "blur", interrupt);
  on(window, "pagehide", interrupt);
  on(document, "visibilitychange", () => { if (document.hidden) interrupt(); });
  on(document, "pointerlockchange", () => {
    const active = !!document.pointerLockElement && document.pointerLockElement === surface();
    if (active && !lockWanted) release();
    if (locked && !active && playing && lockWanted) interrupted = true;
    locked = active;
  });

  async function toggleFullscreen(target) {
    try {
      if (window.parent !== window && window.frameElement && parent.document.fullscreenElement?.contains(window.frameElement)) {
        await parent.document.exitFullscreen();
        return;
      }
      if (document.fullscreenElement?.contains(target)) {
        await document.exitFullscreen();
      } else {
        // Mado listens to fullscreen changes on the frame around its canvas.
        await (target.parentElement ?? target).requestFullscreen?.();
      }
    } catch {
      // Fullscreen is optional, including in an iframe without permission.
    }
  }

  const startsPlay = row => row >= 0 && row < 32 && (playRows & (1 << row)) !== 0;
  on(document, "pointerdown", event => {
    if (event.target !== surface() || event.button !== 0 || event.pointerType === "touch") return;
    if (!playing) {
      if (!playRows || rowHeight <= 0) return;
      const bounds = event.target.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      if (x < left || x > right || !startsPlay(Math.floor((y - top) / rowHeight))) return;
    }
    capture(event.target);
  });
  on(document, "keydown", event => {
    if (event.target !== surface() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    if (event.code === "KeyF") toggleFullscreen(event.target);
    if (!playing && startsPlay(selected) && ["Enter", "NumpadEnter", "Space"].includes(event.code)) {
      capture(event.target);
    }
  });
  const prevent = event => { if (event.target === surface()) event.preventDefault(); };
  on(document, "contextmenu", prevent);
  on(document, "wheel", prevent, { passive: false });

  const profileKey = "adaengine.zerg-rush.settings.v1";
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let sessionProfile;
  const imports = {
    zg_input_layout(active, rows, index, x0, x1, y0, height) {
      playing = !!active;
      playRows = rows;
      selected = index;
      left = x0;
      right = x1;
      top = y0;
      rowHeight = height;
      // Swift publishes the first layout after the combat pipelines are warm.
      if (onReady) {
        onReady();
        onReady = null;
      }
      if (!playing && (locked || lockWanted)) release();
    },
    zg_input_interrupted() {
      const pause = interrupted || document.hidden;
      interrupted = false;
      return Number(pause);
    },
    zg_settings_load(pointer, capacity) {
      try {
        const text = sessionProfile ?? localStorage.getItem(profileKey);
        if (!text || text.length > capacity) return 0;
        const bytes = encoder.encode(text);
        if (bytes.length > capacity) return 0;
        new Uint8Array(getMemory().buffer, pointer >>> 0, bytes.length).set(bytes);
        return bytes.length;
      } catch {
        return 0;
      }
    },
    zg_settings_save(pointer, count) {
      try {
        sessionProfile = decoder.decode(new Uint8Array(getMemory().buffer, pointer >>> 0, count));
        localStorage.setItem(profileKey, sessionProfile);
        return 1;
      } catch {
        // Keep the in-session copy, but let the HUD warn that the save failed.
        return 0;
      }
    },
  };
  return {
    imports,
    dispose() {
      listeners.abort();
      release();
    },
  };
}
