const cursorNames = ["default", "text", "crosshair", "pointer", "wait", "move", "not-allowed", "ew-resize", "ns-resize", "none"];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/**
 * Creates the DOM side of Mado. Combine imports with the host's WASI imports and
 * bind the instantiated module before running the guest entry point.
 */
export function createMadoHost({ mount, fillMount = false, stderr = console.error }) {
  const windows = new Map();
  const pendingRedraws = new Set();
  let exports;
  let cancelStep;
  let wakePending = false;

  let scheduledFrame = false;
  let drainingRedraws = false;

  function schedule(milliseconds) {
    if (drainingRedraws && milliseconds === 0) return;
    if (pendingRedraws.size) milliseconds = 0;
    if (milliseconds === 0 && scheduledFrame) return;
    cancelStep?.();
    cancelStep = undefined;
    scheduledFrame = false;
    if (milliseconds < 0) return;
    const step = () => {
      cancelStep = undefined;
      scheduledFrame = false;
      const redraws = Array.from(pendingRedraws);
      pendingRedraws.clear();
      drainingRedraws = true;
      try {
        for (const id of redraws) {
          if (windows.has(id)) event(id, 5);
        }
      } finally {
        drainingRedraws = false;
      }
      exports.mado_step();
    };
    if (milliseconds === 0) {
      const frame = requestAnimationFrame(step);
      scheduledFrame = true;
      cancelStep = () => cancelAnimationFrame(frame);
    } else {
      const timer = setTimeout(step, Math.min(milliseconds, 2_147_483_647));
      cancelStep = () => clearTimeout(timer);
    }
  }

  function fromWasm(pointer, count) {
    return decoder.decode(new Uint8Array(exports.memory.buffer, pointer >>> 0, count));
  }

  function withString(text, callback) {
    const bytes = encoder.encode(text);
    if (bytes.length > 64 * 1024 * 1024) return callback(0, 0, false);
    const pointer = exports.mado_alloc(bytes.length);
    try {
      if (bytes.length) new Uint8Array(exports.memory.buffer, pointer >>> 0, bytes.length).set(bytes);
      return callback(pointer, bytes.length, true);
    } finally {
      if (pointer) exports.mado_free(pointer);
    }
  }

  function event(id, kind, a = 0, b = 0, c = 0, d = 0, x = 0, y = 0) {
    exports.mado_event(id, kind, a, b, c, d, x, y);
  }

  function create(id, width, height, visible, resizable, decorated) {
    const frame = document.createElement("div");
    const canvas = document.createElement("canvas");
    const editor = document.createElement("textarea");
    frame.style.cssText = `box-sizing:content-box;position:relative;overflow:hidden;width:${width}px;height:${height}px`;
    frame.style.resize = resizable ? "both" : "none";
    frame.style.border = decorated ? "1px solid currentColor" : "none";
    canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    canvas.tabIndex = 0;
    canvas.dataset.madoWindow = String(id);
    editor.hidden = true;
    editor.tabIndex = -1;
    editor.autocomplete = "off";
    editor.spellcheck = false;
    editor.setAttribute("aria-label", "Text input");
    editor.style.cssText = "position:absolute;left:0;top:0;width:1px;height:1em;opacity:0;pointer-events:none;resize:none";
    if (fillMount) Object.assign(frame.style, { width: "100%", height: "100%", resize: "none" });
    frame.append(canvas, editor);
    const state = { frame, canvas, editor, imeEnabled: false, visible: Boolean(visible), minimized: false,
      pointerLocked: false, droppedFiles: [] };
    frame.hidden = !visible;
    windows.set(id, state);
    const resolveMount = () => typeof mount === "function" ? mount() : mount;
    let container = resolveMount();
    container.append(frame);

    const resize = () => {
      if (frame.hidden || state.detached || state.mountSuspended) return;
      const bounds = canvas.getBoundingClientRect();
      const ratio = devicePixelRatio || 1;
      const width = Math.round(bounds.width * ratio);
      const height = Math.round(bounds.height * ratio);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      event(id, 1, width, height, 0, 0, ratio);
      state.requestRedraw();
    };
    state.requestRedraw = () => {
      if (frame.hidden || state.detached || state.mountSuspended) return;
      pendingRedraws.add(id);
      schedule(0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const mountObserver = new MutationObserver(() => {
      if (state.detached) return;
      if (canvas.parentNode !== frame || frame.parentNode !== container) {
        state.detached = true;
        pendingRedraws.delete(id);
        event(id, 15);
        return;
      }
      if (canvas.isConnected && !state.mountSuspended) return;
      if (!canvas.isConnected) {
        const replacement = resolveMount();
        if (replacement?.isConnected && replacement !== container &&
            (replacement !== document.body || container === document.body)) {
          container = replacement;
          container.append(frame);
        } else if (!state.mountSuspended) {
          state.mountSuspended = true;
          pendingRedraws.delete(id);
          event(id, 16, 1);
          return;
        } else return;
      }
      if (state.mountSuspended) {
        state.mountSuspended = false;
        event(id, 16);
      }
      resize();
    });
    mountObserver.observe(document, { childList: true, subtree: true });
    const listeners = new AbortController();
    const on = (target, type, listener) => target.addEventListener(type, listener, { signal: listeners.signal });
    on(window, "resize", resize);
    on(document, "fullscreenchange", () => event(id, 12, Number(document.fullscreenElement === frame)));
    on(document, "pointerlockchange", () => {
      const locked = document.pointerLockElement === canvas;
      if (locked === state.pointerLocked) return;
      state.pointerLocked = locked;
      event(id, 13, Number(locked));
    });
    state.dispose = () => {
      pendingRedraws.delete(id);
      observer.disconnect();
      mountObserver.disconnect();
      listeners.abort();
      frame.remove();
    };

    const point = pointer => {
      const rect = canvas.getBoundingClientRect();
      const ratio = devicePixelRatio || 1;
      return [Math.round((pointer.clientX - rect.left) * ratio), Math.round((pointer.clientY - rect.top) * ratio)];
    };
    const pointer = (kind, phase) => input => {
      if (kind === 9 && phase === 0) {
        if (state.imeEnabled) input.preventDefault();
        (state.imeEnabled ? editor : canvas).focus({ preventScroll: true });
      }
      if (input.pointerType === "touch") {
        if (phase !== undefined) event(id, 11, ...point(input), input.pointerId, phase, input.pressure);
        if (phase === 0) canvas.setPointerCapture(input.pointerId);
        return;
      }
      if (kind === 7 && state.pointerLocked) {
        const ratio = devicePixelRatio || 1;
        event(id, 14, 0, 0, 0, 0, input.movementX * ratio, input.movementY * ratio);
      } else if (kind === 9) event(id, kind, ...point(input), input.button, Number(phase === 0));
      else if (kind !== 0) event(id, kind, ...point(input));
    };
    on(canvas, "pointerenter", pointer(6));
    on(canvas, "pointermove", pointer(7, 1));
    on(canvas, "pointerleave", pointer(8));
    on(canvas, "pointerdown", pointer(9, 0));
    on(canvas, "pointerup", pointer(9, 2));
    on(canvas, "pointercancel", pointer(0, 3));
    on(canvas, "wheel", input => {
      const ratio = input.deltaMode ? 1 : devicePixelRatio || 1;
      event(id, 10, ...point(input), input.deltaMode, 0, input.deltaX * ratio, -input.deltaY * ratio);
    });
    on(canvas, "dragover", input => {
      if (!input.dataTransfer?.types.includes("Files")) return;
      input.preventDefault();
      input.dataTransfer.dropEffect = "copy";
    });
    on(canvas, "drop", input => {
      if (!input.dataTransfer?.types.includes("Files")) return;
      input.preventDefault();
      const files = Array.from(input.dataTransfer.files);
      if (!files.length) return;
      withString(JSON.stringify(files.map(file => file.name)), (pointer, length, fits) => {
        if (!fits) return;
        state.droppedFiles = files;
        exports.mado_files(id, pointer, length);
      });
    });
    on(frame, "focusin", input => { if (!frame.contains(input.relatedTarget)) event(id, 3, 1); });
    on(frame, "focusout", input => { if (!frame.contains(input.relatedTarget)) event(id, 3); });
    const key = (pressed, fromEditor = false) => input => {
      const flags = Number(pressed) | (Number(input.repeat) << 1);
      const mods = Number(input.shiftKey) | (Number(input.ctrlKey) << 1) | (Number(input.altKey) << 2) |
        (Number(input.metaKey) << 3) | (Number(input.getModifierState("CapsLock")) << 4);
      let text = "";
      if (!fromEditor && pressed && !input.isComposing && !input.metaKey && (!input.ctrlKey || input.getModifierState("AltGraph"))) {
        if (input.key === "Backspace") text = "\b";
        else if (Array.from(input.key).length === 1) text = input.key;
      }
      withString(`${input.key}\0${input.code}\0${text}`,
        (pointer, length) => exports.mado_key(id, input.keyCode, flags, mods, pointer, length));
    };
    on(canvas, "keydown", key(true));
    on(canvas, "keyup", key(false));
    on(editor, "keydown", key(true, true));
    on(editor, "keyup", key(false, true));

    let composing = false;
    let justCommitted;
    state.clearEditor = () => { composing = false; justCommitted = undefined; editor.value = ""; };
    const textEvent = (kind, text) => withString(text, (pointer, length, fits) => {
      if (fits) exports.mado_text_event(id, kind, pointer, length);
    });
    on(editor, "paste", input => {
      if (!state.imeEnabled || !input.clipboardData) return;
      input.preventDefault();
      const text = input.clipboardData.getData("text/plain");
      if (text) textEvent(0, text);
    });
    on(editor, "compositionstart", () => { composing = true; });
    on(editor, "compositionupdate", input => { if (state.imeEnabled) textEvent(1, input.data); });
    on(editor, "compositionend", input => {
      composing = false;
      if (state.imeEnabled) {
        textEvent(input.data ? 2 : 1, input.data);
        justCommitted = input.data;
        queueMicrotask(() => { justCommitted = undefined; });
      }
      editor.value = "";
    });
    on(editor, "beforeinput", input => {
      if (!state.imeEnabled || composing || input.isComposing) return;
      if (["deleteContentBackward", "deleteWordBackward", "deleteSoftLineBackward", "deleteHardLineBackward"].includes(input.inputType)) {
        textEvent(0, "\b");
        if (input.cancelable) input.preventDefault();
        return;
      }
      if (input.inputType !== "insertText") return;
      const text = input.data;
      if (text && text !== justCommitted) textEvent(0, text);
      if (input.cancelable) input.preventDefault();
    });
    on(editor, "input", () => { if (!composing) editor.value = ""; });
    resize();
  }

  function command(id, kind, a, b) {
    const state = windows.get(id);
    if (!state) return;
    const { frame, canvas } = state;
    switch (kind) {
      case 1: state.visible = Boolean(a); frame.hidden = !state.visible || state.minimized; break;
      case 2: frame.style.resize = a ? "both" : "none"; break;
      case 3: frame.style.border = a ? "1px solid currentColor" : "none"; break;
      case 4:
        if (a && !state.restore) {
          const { position, width, height, left, top } = frame.style;
          state.restore = { position, width, height, left, top };
          Object.assign(frame.style, { position: "absolute", width: "100%", height: "100%", left: "0", top: "0" });
        } else if (!a && state.restore) {
          Object.assign(frame.style, state.restore);
          state.restore = undefined;
        }
        break;
      case 5: state.minimized = Boolean(a); frame.hidden = !state.visible || state.minimized; break;
      case 6:
        if (a) frame.requestFullscreen?.().catch(() => {});
        else if (document.fullscreenElement === frame) document.exitFullscreen().catch(() => {});
        break;
      case 7: canvas.style.cursor = cursorNames[a]; break;
      case 8:
        Object.assign(frame.style, { position: "absolute", left: `${a}px`, top: `${b}px` });
        event(id, 2, Math.round(a * devicePixelRatio), Math.round(b * devicePixelRatio));
        break;
      case 9: frame.style.width = `${a}px`; frame.style.height = `${b}px`; break;
      case 10: state.requestRedraw(); break;
      case 11: windows.delete(id); state.dispose(); break;
      case 12: frame.style.minWidth = `${a}px`; frame.style.minHeight = `${b}px`; break;
      case 13: frame.style.maxWidth = `${a}px`; frame.style.maxHeight = `${b}px`; break;
      case 14: {
        const keepFocus = frame.contains(document.activeElement);
        state.imeEnabled = Boolean(a);
        if (state.imeEnabled) {
          state.editor.hidden = false;
          if (keepFocus) state.editor.focus({ preventScroll: true });
        } else {
          if (keepFocus) canvas.focus({ preventScroll: true });
          state.editor.hidden = true;
          state.clearEditor();
        }
        break;
      }
      case 15: state.editor.style.left = `${a}px`; state.editor.style.top = `${b}px`; break;
      case 16:
        if (a) {
          const result = canvas.requestPointerLock?.();
          result?.catch?.(error => stderr(error.message));
        } else if (document.pointerLockElement === canvas) {
          document.exitPointerLock();
        }
        break;
    }
  }

  const imports = {
    schedule, create, command,
    wake: () => { wakePending = true; schedule(0); },
    take_wake: () => { const pending = wakePending; wakePending = false; return Number(pending); },
    screen: field => [devicePixelRatio || 1, screen.width, screen.height][field],
    title: (id, pointer, length) => {
      const canvas = windows.get(id)?.canvas;
      if (!canvas) return;
      const title = fromWasm(pointer, length);
      canvas.title = title;
      canvas.setAttribute("aria-label", title);
    },
    clipboard_read: id => {
      const reject = () => exports.mado_clipboard_reply(id, -1, 0, 0);
      if (!navigator.clipboard?.readText) { queueMicrotask(reject); return; }
      navigator.clipboard.readText().then(text => {
        withString(text, (pointer, length, fits) => exports.mado_clipboard_reply(id, fits ? 1 : -1, pointer, length));
      }, reject);
    },
    clipboard_write: (pointer, length) => {
      if (!navigator.clipboard?.writeText) return 0;
      navigator.clipboard.writeText(fromWasm(pointer, length)).catch(error => stderr(error.message));
      return 1;
    },
  };

  return {
    imports,
    bind(instance) { exports = instance.exports; },
    canvas: id => windows.get(id)?.canvas,
    droppedFiles: id => windows.get(id)?.droppedFiles.slice() ?? [],
    requestClose: id => { if (windows.has(id)) event(id, 4); },
  };
}
