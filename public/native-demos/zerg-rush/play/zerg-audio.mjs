// BeatClock's PCM format is fixed, even when the browser mixes at 44.1 kHz.
const sampleRate = 48000;
const beatFrames = 19200;
const effectLimit = 32;

export function createZergAudio(getMemory) {
  const clips = new Array(24);
  const effects = new Set();
  let context = null;
  let music = null;
  let clicks = null;

  // Decode the gapless tracks once at the original rate. The beat clock and
  // the loop points must agree even if the output device runs at 44.1 kHz.
  async function prepareTracks(tracks) {
    if (!context) return;
    const decoder = new OfflineAudioContext(2, 1, sampleRate);
    await Promise.all(tracks.map(async ({ id, url, frames }) => {
      const response = await fetch(new URL(url, import.meta.url));
      if (!response.ok) throw new Error('Music download failed (' + response.status + ')');
      const clip = await decoder.decodeAudioData(await response.arrayBuffer());
      if (clip.numberOfChannels !== 2 || clip.sampleRate !== sampleRate || clip.length !== frames) {
        throw new Error('Unexpected music format for track ' + id + ' (' + clip.length + ' frames)');
      }
      clips[id] = clip;
    }));
  }

  // Start this in the launch gesture, before awaiting the WASM download.
  // A blocked resume can stay pending until the next interaction.
  function unlock() {
    if (!context) {
      const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Audio) return false;
      try {
        context = new Audio({ latencyHint: 'interactive' });
      } catch {
        return false;
      }
      globalThis.addEventListener?.('pointerdown', unlock, true);
      globalThis.addEventListener?.('keydown', unlock, true);
      globalThis.addEventListener?.('blur', interrupt);
      globalThis.document?.addEventListener('visibilitychange', visibilityChanged);
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    return true;
  }

  function load(id, pointer, size) {
    if (!context || id < 0 || id >= clips.length || size <= 0 || size % 4) return;
    // Swift lends us the payload only during this import. Never retain a
    // WASM heap view across calls, including when memory grows.
    const pcm = new DataView(getMemory().buffer, pointer >>> 0, size);
    const buffer = context.createBuffer(2, size / 4, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    for (let i = 0; i < buffer.length; ++i) {
      left[i] = pcm.getInt16(i * 4, true) / 32768;
      right[i] = pcm.getInt16(i * 4 + 2, true) / 32768;
    }
    clips[id] = buffer;
  }

  function start(buffer, when, volume, speed, left, right, loop, offset = 0) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    source.loop = loop;
    const level = context.createGain();
    level.gain.value = volume;
    level.connect(context.destination);
    if (left === 1 && right === 1) {
      source.connect(level);
    } else {
      // The game already calculated distance and pan. Keep the two original
      // stereo channels separate, just like XAudio2 SetChannelVolumes.
      const split = context.createChannelSplitter(2);
      const merge = context.createChannelMerger(2);
      source.connect(split);
      for (let i = 0; i < 2; ++i) {
        const channel = context.createGain();
        channel.gain.value = i === 0 ? left : right;
        split.connect(channel, i);
        channel.connect(merge, 0, i);
      }
      merge.connect(level);
    }
    const voice = { source, level };
    source.onended = () => {
      effects.delete(voice);
      source.disconnect();
      level.disconnect();
    };
    source.start(when, offset);
    return voice;
  }

  function fadeOut(voice, now) {
    if (!voice) return;
    effects.delete(voice);
    voice.level.gain.setTargetAtTime(0, now, 0.002);
    voice.source.stop(now + 0.012);
  }

  function resumeMusic(now) {
    const { buffer, volume, speed, left, right, position } = music;
    music.started = now;
    music.voice = start(buffer, now, 0, speed, left, right, true, position % buffer.duration);
    music.voice.level.gain.setTargetAtTime(volume, now, 0.002);
  }

  function play(id, volume, speed, left = 1, right = 1) {
    const buffer = clips[id];
    if (!context || !buffer) return;
    const now = context.currentTime;
    if (id === 0 || id === 23) {
      fadeOut(music?.voice, now);
      music = { buffer, volume, speed, left, right, position: 0 };
      resumeMusic(now);
    } else if (volume > 0) {
      if (effects.size >= effectLimit) fadeOut(effects.values().next().value, now);
      effects.add(start(buffer, now, volume, speed, left, right, false));
    }
  }

  // Only the buffer offset wraps. Combat schedules attacks against the
  // continuous sample clock, including after several loops in survival.
  function musicTime(now) {
    if (!music) return context ? 0 : -1;
    return music.position + (music.voice ? (now - music.started) * music.speed : 0);
  }

  function pause(paused) {
    if (!context) return;
    const now = context.currentTime;
    if (paused) {
      if (music?.voice) {
        music.position = musicTime(now);
        fadeOut(music.voice, now);
        music.voice = null;
      }
      for (const effect of effects) fadeOut(effect, now);
    } else if (music && !music.voice) {
      resumeMusic(now);
    }
  }

  function setVolume(gain) {
    if (!music || music.volume === gain) return;
    music.volume = gain;
    music.voice?.level.gain.setTargetAtTime(gain, context.currentTime, 0.003);
  }

  function stopClicks() {
    if (!clicks) return;
    fadeOut(clicks.voice, context.currentTime);
    clicks = null;
  }

  // The tab may stop receiving frames before Swift can handle focus loss.
  // Regaining focus only unlocks the device. Resume belongs to the pause menu.
  function interrupt() {
    pause(1);
    stopClicks();
  }

  function visibilityChanged() {
    if (globalThis.document.hidden) interrupt();
  }

  function startClicks(id, gain) {
    stopClicks();
    const tick = clips[id];
    if (!context || id <= 0 || id >= 23 || !tick || tick.length > beatFrames) return 0;
    const beat = context.createBuffer(2, beatFrames, sampleRate);
    beat.copyToChannel(tick.getChannelData(0), 0);
    beat.copyToChannel(tick.getChannelData(1), 1);
    // One quiet beat, then an exact 150 BPM loop independent of display stalls.
    const started = context.currentTime;
    clicks = { started, voice: start(beat, started + beat.duration, gain, 1, 1, 1, true) };
    return 1;
  }

  function dispose() {
    globalThis.removeEventListener?.('pointerdown', unlock, true);
    globalThis.removeEventListener?.('keydown', unlock, true);
    globalThis.removeEventListener?.('blur', interrupt);
    globalThis.document?.removeEventListener('visibilitychange', visibilityChanged);
    if (context) context.close().catch(() => {});
    context = music = clicks = null;
    effects.clear();
    clips.fill(null);
  }

  const imports = {
    zg_open: () => unlock() ? 1 : 0,
    zg_load: load,
    zg_play: play,
    zg_play_stereo: play,
    zg_pause: pause,
    zg_volume: setVolume,
    zg_time: () => musicTime(context?.currentTime),
    zg_clicks: startClicks,
    zg_click_time: () => clicks ? context.currentTime - clicks.started : -1,
    zg_stop_clicks: stopClicks,
    zg_frame_request: () => -1,
    zg_reduced_motion: () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 0,
    zg_configure_vulkan: () => 0,
    zg_close: dispose,
  };
  return { imports, unlock, prepareTracks, dispose };
}
