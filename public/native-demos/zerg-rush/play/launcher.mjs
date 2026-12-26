import { createZergAudio } from "./zerg-audio.mjs";
import { createZergInput } from "./zerg-input.mjs";

const byId = id => document.getElementById(id);
const ru = new URLSearchParams(location.search).get("lang") === "ru";
const tr = (en, localized) => ru ? localized : en;
const canvas = () => document.querySelector("#ada-canvas-root canvas[data-mado-window]");

export function stageLabel(progress) {
  if (progress < 52) return tr("Loading WebAssembly…", "Загрузка WebAssembly…");
  if (progress < 68) return tr("Starting WebGPU…", "Запуск WebGPU…");
  if (progress < 82) return tr("Loading the foundry…", "Загрузка литейной…");
  if (progress < 96) return tr("Starting AdaEngine…", "Запуск AdaEngine…");
  return tr("Preparing the first wave…", "Подготовка первой волны…");
}

// Pages serves .gz as ordinary files. Hosts with Content-Encoding already
// decode gzip in fetch(). Preserve streaming compilation in both cases.
export async function inflate(url, size, type) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("HTTP " + response.status + " " + url);
  const bytes = response.headers.get("content-encoding") === "gzip"
    ? response.body : response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(bytes, { headers: { "Content-Type": type, "Content-Length": String(size) } });
}

async function unpack(pack) {
  const response = await inflate(new URL(pack.url, import.meta.url), pack.size, "application/octet-stream");
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength !== pack.size) throw new Error("Resource pack is incomplete");
  const headerSize = new DataView(buffer).getUint32(0, true);
  const header = new Uint8Array(buffer, 4, headerSize);
  const manifest = JSON.parse(new TextDecoder().decode(header));
  const offset = 4 + headerSize;
  const resources = manifest.map(file => new Uint8Array(buffer, offset + file.offset, file.size));
  return { manifest, resources };
}

export function launch({ run, getMemory, hideLoader, build }) {
  const play = byId("play");
  document.documentElement.lang = ru ? "ru" : "en";
  if (ru) {
    byId("map").textContent = "Литейная";
    byId("beat").textContent = "150 BPM  ⁄  4 волны";
    byId("label").textContent = "Играть в браузере";
    byId("size").textContent = byId("size").textContent.replace(" MB", " МБ");
  }
  const audio = createZergAudio(getMemory);
  let ready = false;
  const input = createZergInput(getMemory, () => {
    ready = true;
    hideLoader();
    if (document.hasFocus()) canvas()?.focus({ preventScroll: true });
  });
  const fail = (error, unsupported = false) => {
    console.error("[Zerg Rush]", error);
    const overlay = byId("ada-loader");
    if (!overlay || overlay.dataset.state === "error") return;
    overlay.dataset.state = "error";
    byId("start").hidden = true;
    byId("loading").hidden = false;
    byId("windows").hidden = false;
    byId("ada-loader-status").textContent = unsupported
      ? tr("Play on a computer with hardware WebGPU support.", "Для игры нужен компьютер с поддержкой WebGPU.")
      : tr("Couldn’t load the game. Reload the page or play on Windows.", "Не удалось загрузить игру. Обновите страницу или скачайте версию для Windows.");
    audio.dispose();
    input.dispose();
  };
  if (!navigator.gpu || !globalThis.DecompressionStream) {
    fail(new Error("WebGPU or DecompressionStream unavailable"), true);
    return;
  }
  play.disabled = false;
  play.addEventListener("click", async () => {
    audio.unlock();
    // On short laptop screens the bottom of the HUD starts below the fold.
    // Center the same-origin player before the game captures the pointer.
    const frame = window.frameElement;
    if (frame && !parent.document.fullscreenElement) {
      frame.scrollIntoView({ block: "center", behavior: "instant" });
    }
    byId("start").hidden = true;
    byId("loading").hidden = false;
    byId("ada-loader-status").textContent = tr("Checking WebGPU…", "Проверка WebGPU…");
    // SAGA needs a hardware adapter. Check this before downloading the game.
    let adapter;
    try {
      adapter = await navigator.gpu.requestAdapter();
    } catch (error) {
      fail(error);
      return;
    }
    if (!adapter || adapter.info?.isFallbackAdapter) {
      fail(new Error("No hardware WebGPU adapter available"), true);
      return;
    }
    window.addEventListener("error", event => { if (!ready) fail(event.error ?? event.message); });
    window.addEventListener("unhandledrejection", event => { if (!ready) fail(event.reason); });
    window.addEventListener("pagehide", event => {
      if (!event.persisted) { input.dispose(); audio.dispose(); }
    });
    const files = Promise.all([unpack(build.pack), audio.prepareTracks(build.tracks)]);
    // Observe errors immediately, even while the engine is still compiling.
    files.catch(fail);
    run({ audio, input, files, fail, adapter }).catch(fail);
  }, { once: true });
}
