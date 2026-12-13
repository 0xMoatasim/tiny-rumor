/**
 * 100% offline, frame-rate-independent Web Audio API engine for TINY RUMOR.
 * Uses an independent setInterval(40ms) Lookahead Scheduler (160ms ahead on
 * AudioContext.currentTime), finite gain envelopes, explicit .stop + onended
 * disconnect cleanup, and 10-voice SFX cap with 60ms per-SFX cooldowns.
 */
export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;

  const DEFAULT_MASTER_GAIN = 0.45;
  const SCHEDULE_AHEAD_SEC = 0.16;
  const SCHEDULER_INTERVAL_MS = 40;
  const MAX_SFX_VOICES = 10;
  const SFX_COOLDOWN_MS = 60;

  let schedulerTimer = null;
  let nextNoteTime = 0;
  let stepIndex = 0;
  let musicPlaying = false;
  let menuMode = false;
  let panicRatio = 0; // Passive 0..1 read by the hardware-clock scheduler
  let levelTheme = 1; // 1 = Sunlit Plaza marimba, 2 = Civic March / Spy Strings / Circus Chase

  const MENU_AMBIENT = [
    523.25, 0, 0, 0, 659.25, 0, 0, 0,
    783.99, 0, 0, 0, 587.33, 0, 0, 0,
  ];

  let activeSfxVoices = 0;
  const lastSfxPlayed = new Map();

  const CALM_MELODY = [
    523.25, 0, 659.25, 0, 783.99, 659.25, 587.33, 0,
    659.25, 0, 783.99, 880.0, 783.99, 0, 659.25, 587.33,
  ];
  const BASS_LINE = [
    130.81, 0, 164.81, 0, 196.0, 0, 164.81, 0,
    146.83, 0, 174.61, 0, 196.0, 0, 164.81, 146.83,
  ];
  const CHAOS_LEAD = [
    523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 783.99,
    587.33, 698.46, 880.0, 987.77, 1046.5, 880.0, 783.99, 659.25,
  ];

  // Level 2: Capitol Rally & Wedding (F major civic brass march -> chromatic spy strings -> circus gallop)
  const L2_CIVIC_MARCH = [
    349.23, 0, 440.0, 523.25, 0, 587.33, 523.25, 440.0,
    392.0, 0, 466.16, 523.25, 440.0, 392.0, 349.23, 0,
  ];
  const L2_TUBA_BASS = [
    174.61, 0, 0, 0, 130.81, 0, 174.61, 0,
    196.0, 0, 0, 0, 130.81, 0, 146.83, 164.81,
  ];
  const L2_SPY_STRINGS = [
    261.63, 277.18, 293.66, 0, 329.63, 311.13, 293.66, 0,
    246.94, 261.63, 293.66, 329.63, 349.23, 329.63, 293.66, 261.63,
  ];
  const L2_CIRCUS_CHASE = [
    698.46, 783.99, 880.0, 1046.5, 987.77, 880.0, 783.99, 880.0,
    783.99, 880.0, 932.33, 1046.5, 1174.66, 1046.5, 880.0, 783.99,
  ];

  // Level 3: Skyline Airport (Retro lounge chime & bossa -> jazzy hustle -> supersonic comedy chase)
  const L3_LOUNGE = [
    587.33, 0, 739.99, 880.0, 0, 1108.73, 0, 880.0,
    659.25, 0, 783.99, 987.77, 0, 880.0, 739.99, 0,
  ];
  const L3_BOSSA_BASS = [
    146.83, 0, 0, 220.0, 0, 0, 146.83, 0,
    196.0, 0, 0, 246.94, 0, 0, 164.81, 220.0,
  ];
  const L3_HUSTLE = [
    587.33, 659.25, 739.99, 880.0, 987.77, 880.0, 739.99, 659.25,
    659.25, 783.99, 987.77, 1174.66, 1108.73, 987.77, 880.0, 739.99,
  ];
  const L3_SUPERSONIC = [
    739.99, 880.0, 1108.73, 1174.66, 1318.51, 1174.66, 1108.73, 880.0,
    880.0, 987.77, 1174.66, 1479.98, 1318.51, 1174.66, 987.77, 880.0,
  ];

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(muted ? 0 : DEFAULT_MASTER_GAIN, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.6);
    noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    startLookaheadScheduler();
    return true;
  }

  function scheduleToneAt(startTime, {
    freq,
    endFreq = freq,
    type = 'triangle',
    duration = 0.14,
    gain = 0.2,
    attack = 0.008,
    isSfx = false,
  }) {
    if (!ctx || !masterGain || muted) return;
    if (isSfx && activeSfxVoices >= MAX_SFX_VOICES) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), startTime);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), startTime + duration);
    }

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(masterGain);

    if (isSfx) activeSfxVoices += 1;
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      if (isSfx) activeSfxVoices = Math.max(0, activeSfxVoices - 1);
    };

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  function scheduleNoiseAt(startTime, {
    duration = 0.12,
    filterType = 'bandpass',
    freq = 1200,
    q = 1.5,
    gain = 0.2,
    isSfx = false,
  }) {
    if (!ctx || !masterGain || !noiseBuffer || muted) return;
    if (isSfx && activeSfxVoices >= MAX_SFX_VOICES) return;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    if (isSfx) activeSfxVoices += 1;
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
      if (isSfx) activeSfxVoices = Math.max(0, activeSfxVoices - 1);
    };

    src.start(startTime);
    src.stop(startTime + duration + 0.05);
  }

  function scheduleMusicStep(idx, time) {
    if (menuMode) {
      const f = MENU_AMBIENT[idx];
      if (f > 0) {
        scheduleToneAt(time, { freq: f, type: 'sine', duration: 0.34, gain: 0.055, attack: 0.02 });
        scheduleToneAt(time, { freq: f * 0.5, type: 'sine', duration: 0.38, gain: 0.035, attack: 0.025 });
      }
      return;
    }

    const p = panicRatio * 100;

    if (levelTheme === 3) {
      // Level 3 Layer 1 (0-65%): Breezy Retro Airport-Lounge Chime + Bossa Pulse
      if (p < 65 && L3_LOUNGE[idx] > 0) {
        const freq = L3_LOUNGE[idx];
        scheduleToneAt(time, { freq, type: 'sine', duration: 0.2, gain: 0.14 });
        scheduleToneAt(time, { freq: freq * 1.5, type: 'triangle', duration: 0.09, gain: 0.065 });
      }
      if (L3_BOSSA_BASS[idx] > 0) {
        scheduleToneAt(time, { freq: L3_BOSSA_BASS[idx], type: 'triangle', duration: 0.14, gain: 0.19 });
      }
      if (idx % 2 === 1) {
        scheduleNoiseAt(time, {
          duration: 0.04,
          filterType: 'highpass',
          freq: 5600,
          q: 1.0,
          gain: idx % 4 === 3 ? 0.09 : 0.045,
        });
      }
      // Mid-panic (25-65%): Energetic Jazzy Hustle
      if (p >= 25 && p < 65 && L3_HUSTLE[idx] > 0) {
        scheduleToneAt(time, { freq: L3_HUSTLE[idx], type: 'triangle', duration: 0.1, gain: 0.15 });
      }
      // High-panic (65%+): Supersonic Comedy Chase
      if (p >= 65) {
        scheduleToneAt(time, { freq: L3_SUPERSONIC[idx], type: 'triangle', duration: 0.095, gain: 0.2 });
        if (idx % 2 === 0) {
          scheduleToneAt(time, { freq: 165, endFreq: 54, type: 'sine', duration: 0.09, gain: 0.24 });
        }
      }
      return;
    }

    if (levelTheme === 2) {
      // Level 2 Layer 1 (0-65%): Pompous Civic Brass March + Tuba + March Snare
      if (p < 65 && L2_CIVIC_MARCH[idx] > 0) {
        const freq = L2_CIVIC_MARCH[idx];
        scheduleToneAt(time, { freq, type: 'sawtooth', duration: 0.11, gain: 0.11 });
        scheduleToneAt(time, { freq: freq * 0.5, type: 'triangle', duration: 0.13, gain: 0.14 });
      }
      if (L2_TUBA_BASS[idx] > 0 && p < 65) {
        scheduleToneAt(time, { freq: L2_TUBA_BASS[idx], type: 'triangle', duration: 0.16, gain: 0.2 });
      }
      if (idx % 4 === 2 && p < 65) {
        scheduleNoiseAt(time, {
          duration: 0.055,
          filterType: 'bandpass',
          freq: 2100,
          q: 1.1,
          gain: 0.11,
        });
      }

      // Level 2 Layer 2 (25%+): Sneaky Spy Strings between Wedding & Rally
      if (p >= 25 && p < 80 && L2_SPY_STRINGS[idx] > 0) {
        scheduleToneAt(time, { freq: L2_SPY_STRINGS[idx], type: 'sawtooth', duration: 0.09, gain: 0.085 });
        scheduleToneAt(time, { freq: L2_SPY_STRINGS[idx] * 2, type: 'sine', duration: 0.075, gain: 0.07 });
      }

      // Level 2 Layer 3 (65%+): Frantic Comedy Circus Chase!
      if (p >= 65) {
        scheduleToneAt(time, { freq: L2_CIRCUS_CHASE[idx], type: 'triangle', duration: 0.1, gain: 0.2 });
        if (idx % 2 === 0) {
          scheduleToneAt(time, {
            freq: idx % 4 === 0 ? 155 : 220,
            endFreq: 55,
            type: 'sine',
            duration: 0.1,
            gain: 0.25,
          });
        }
        if (idx % 4 === 2) {
          scheduleNoiseAt(time, {
            duration: 0.08,
            filterType: 'highpass',
            freq: 2800,
            q: 1.3,
            gain: 0.18,
          });
        }
      }
      return;
    }

    // Level 1 Layer 1 (0-65%): Calm Plaza C-major marimba/pizzicato melody
    if (p < 65 && CALM_MELODY[idx] > 0) {
      const freq = CALM_MELODY[idx];
      scheduleToneAt(time, { freq, type: 'triangle', duration: 0.12, gain: 0.18 });
      scheduleToneAt(time, { freq: freq * 2, type: 'sine', duration: 0.08, gain: 0.065 });
    }

    // Layer 2 (25%+): Sneaky staccato bassline + light shaker
    if (p >= 25) {
      if (BASS_LINE[idx] > 0) {
        scheduleToneAt(time, { freq: BASS_LINE[idx], type: 'triangle', duration: 0.11, gain: 0.22 });
        scheduleToneAt(time, { freq: BASS_LINE[idx], type: 'sine', duration: 0.12, gain: 0.2 });
      }
      if (idx % 2 === 0) {
        scheduleNoiseAt(time, {
          duration: 0.045,
          filterType: 'highpass',
          freq: 5200,
          q: 1.0,
          gain: idx % 4 === 2 ? 0.1 : 0.055,
        });
      }
    }

    // Layer 3 (65%+): Fast comedy-chase lead + punchy percussion
    if (p >= 65) {
      scheduleToneAt(time, { freq: CHAOS_LEAD[idx], type: 'triangle', duration: 0.1, gain: 0.19 });
      if (idx % 4 === 0) {
        scheduleToneAt(time, { freq: 145, endFreq: 48, type: 'sine', duration: 0.11, gain: 0.28 });
      }
      if (idx % 4 === 2) {
        scheduleNoiseAt(time, {
          duration: 0.075,
          filterType: 'bandpass',
          freq: 2400,
          q: 1.2,
          gain: 0.19,
        });
      }
    }
  }

  function startLookaheadScheduler() {
    if (schedulerTimer !== null) return;
    nextNoteTime = ctx ? ctx.currentTime + 0.05 : 0;

    schedulerTimer = window.setInterval(() => {
      if (!ctx || muted || !musicPlaying || ctx.state !== 'running') {
        if (ctx) nextNoteTime = ctx.currentTime + 0.04;
        return;
      }

      const stepDur = 60 / 112 / 4; // 112 BPM 16th-note clock
      // Prevent catch-up flood after tab suspension
      if (nextNoteTime < ctx.currentTime - 0.2) {
        nextNoteTime = ctx.currentTime + 0.02;
      }

      while (nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
        scheduleMusicStep(stepIndex % 16, nextNoteTime);
        nextNoteTime += stepDur;
        stepIndex += 1;
      }
    }, SCHEDULER_INTERVAL_MS);
  }

  function setPanicRatio(ratio) {
    panicRatio = Math.max(0, Math.min(1, ratio));
  }

  function setLevelTheme(levelId = 1) {
    levelTheme = levelId === 3 ? 3 : levelId === 2 ? 2 : 1;
    stepIndex = 0;
  }

  function setMusicPlaying(playing) {
    musicPlaying = Boolean(playing);
    if (musicPlaying && ctx) {
      nextNoteTime = Math.max(nextNoteTime, ctx.currentTime + 0.04);
    }
  }

  function setMenuMode(active) {
    menuMode = Boolean(active);
    if (ctx && masterGain && !muted) {
      masterGain.gain.setTargetAtTime(
        menuMode ? DEFAULT_MASTER_GAIN * 0.65 : DEFAULT_MASTER_GAIN,
        ctx.currentTime,
        0.08
      );
    }
  }

  function canTriggerSfx(id) {
    if (!ensureContext() || muted) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (activeSfxVoices >= MAX_SFX_VOICES) return false;

    const nowMs = performance.now();
    const prev = lastSfxPlayed.get(id) || 0;
    if (nowMs - prev < SFX_COOLDOWN_MS) return false;
    lastSfxPlayed.set(id, nowMs);
    return true;
  }

  function playTone(id, opts) {
    if (!canTriggerSfx(id)) return;
    const t = ctx.currentTime + (opts.delay || 0);
    scheduleToneAt(t, { ...opts, isSfx: true });
  }

  function playNoise(id, opts) {
    if (!canTriggerSfx(id)) return;
    const t = ctx.currentTime + (opts.delay || 0);
    scheduleNoiseAt(t, { ...opts, isSfx: true });
  }

  function playStartupChime() {
    if (!ensureContext() || muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const base = ctx.currentTime;
    notes.forEach((freq, i) => {
      scheduleToneAt(base + i * 0.065, {
        freq,
        type: 'triangle',
        duration: i === notes.length - 1 ? 0.34 : 0.14,
        gain: 0.32,
        isSfx: true,
      });
    });
  }

  function unlock({ playChime = false } = {}) {
    if (!ensureContext()) return;
    const wasSuspended = ctx.state === 'suspended';
    if (wasSuspended) {
      const p = ctx.resume();
      if (playChime) {
        p.then(() => playStartupChime()).catch(() => {});
      }
    } else if (playChime) {
      playStartupChime();
    }
  }

  function toggleMute() {
    ensureContext();
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(muted ? 0 : DEFAULT_MASTER_GAIN, ctx.currentTime, 0.02);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  // Synthesized SFX (with per-SFX 60ms cooldowns & voice limits)
  function playCoo() {
    if (!canTriggerSfx('coo')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 340, endFreq: 495, type: 'sine', duration: 0.14, gain: 0.36, isSfx: true });
    scheduleToneAt(t + 0.11, { freq: 495, endFreq: 330, type: 'triangle', duration: 0.22, gain: 0.34, isSfx: true });
  }

  function playWhisper() {
    if (!canTriggerSfx('whisper')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.14, filterType: 'highpass', freq: 2600, q: 1.4, gain: 0.26, isSfx: true });
    scheduleToneAt(t + 0.03, { freq: 660, endFreq: 990, type: 'sine', duration: 0.12, gain: 0.28, isSfx: true });
  }

  function playFlap() {
    playNoise('flap', { duration: 0.13, filterType: 'bandpass', freq: 660, q: 1.1, gain: 0.28 });
  }

  function playPeck() {
    playTone('peck', { freq: 640, endFreq: 210, type: 'triangle', duration: 0.065, gain: 0.34 });
  }

  function playTrashClatter() {
    if (!canTriggerSfx('trash')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.25, filterType: 'bandpass', freq: 1500, q: 1.2, gain: 0.36, isSfx: true });
    scheduleToneAt(t, { freq: 430, endFreq: 190, type: 'square', duration: 0.14, gain: 0.26, isSfx: true });
    scheduleToneAt(t + 0.07, { freq: 680, endFreq: 270, type: 'triangle', duration: 0.18, gain: 0.3, isSfx: true });
  }

  function playDishClatter() {
    if (!canTriggerSfx('dish')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.15, filterType: 'highpass', freq: 2600, q: 1.8, gain: 0.3, isSfx: true });
    scheduleToneAt(t, { freq: 1220, endFreq: 780, type: 'sine', duration: 0.12, gain: 0.28, isSfx: true });
  }

  function playPaperScatter() {
    playNoise('paper', { duration: 0.22, filterType: 'bandpass', freq: 2100, q: 0.9, gain: 0.32 });
  }

  function playScooterHorn() {
    if (!canTriggerSfx('horn')) return;
    const t = ctx.currentTime;
    for (const d of [0, 0.17]) {
      scheduleToneAt(t + d, { freq: 466.16, type: 'sawtooth', duration: 0.13, gain: 0.26, isSfx: true });
      scheduleToneAt(t + d, { freq: 587.33, type: 'square', duration: 0.13, gain: 0.22, isSfx: true });
    }
  }

  function playCuriosity() {
    if (!canTriggerSfx('curious')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 440, endFreq: 523.25, type: 'triangle', duration: 0.1, gain: 0.3, isSfx: true });
    scheduleToneAt(t + 0.08, { freq: 659.25, endFreq: 783.99, type: 'sine', duration: 0.15, gain: 0.32, isSfx: true });
  }

  function playNpcCurious() {
    playTone('npcCurious', { freq: 390, endFreq: 540, type: 'sine', duration: 0.12, gain: 0.24 });
  }

  function playNpcAnnoyed() {
    if (!canTriggerSfx('npcAnnoyed')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 420, endFreq: 250, type: 'sawtooth', duration: 0.11, gain: 0.2, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 520, endFreq: 310, type: 'triangle', duration: 0.1, gain: 0.24, isSfx: true });
  }

  function playNpcGasp() {
    playTone('npcGasp', { freq: 480, endFreq: 860, type: 'sine', duration: 0.14, gain: 0.26 });
  }

  function playCatHiss() {
    if (!canTriggerSfx('cat')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.26, filterType: 'highpass', freq: 3400, q: 2.2, gain: 0.34, isSfx: true });
    scheduleToneAt(t + 0.04, { freq: 720, endFreq: 340, type: 'sawtooth', duration: 0.22, gain: 0.22, isSfx: true });
  }

  function playSeagullSquawk() {
    if (!canTriggerSfx('gull')) return;
    const t = ctx.currentTime;
    for (const d of [0, 0.15]) {
      scheduleToneAt(t + d, { freq: 980, endFreq: 690, type: 'sawtooth', duration: 0.13, gain: 0.26, isSfx: true });
    }
  }

  function playDogYap() {
    if (!canTriggerSfx('dog')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 620, endFreq: 860, type: 'square', duration: 0.07, gain: 0.2, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 760, endFreq: 520, type: 'triangle', duration: 0.08, gain: 0.24, isSfx: true });
  }

  function playCrumbSprinkle() {
    if (!canTriggerSfx('crumbs')) return;
    const t = ctx.currentTime;
    [1046.5, 1318.5, 1567.98].forEach((f, idx) => {
      scheduleToneAt(t + idx * 0.045, { freq: f, type: 'sine', duration: 0.13, gain: 0.2, isSfx: true });
    });
  }

  function playDealWithItChord() {
    if (!canTriggerSfx('dealWithIt')) return;
    const t = ctx.currentTime;
    [261.63, 392.0, 523.25, 659.25].forEach((f, idx) => {
      scheduleToneAt(t + idx * 0.025, {
        freq: f * 0.96,
        endFreq: f,
        type: idx % 2 === 0 ? 'sawtooth' : 'triangle',
        duration: 0.3,
        gain: 0.15,
        isSfx: true,
      });
    });
  }

  function playSlapPeck() {
    if (!canTriggerSfx('slap')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.13, filterType: 'bandpass', freq: 1800, q: 1.0, gain: 0.34, isSfx: true });
    scheduleToneAt(t, { freq: 520, endFreq: 960, type: 'sawtooth', duration: 0.1, gain: 0.26, isSfx: true });
  }

  function playDefenseWhoosh() {
    if (!canTriggerSfx('defense')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.16, filterType: 'bandpass', freq: 780, q: 1.2, gain: 0.3, isSfx: true });
    scheduleToneAt(t, { freq: 440, endFreq: 310, type: 'triangle', duration: 0.13, gain: 0.22, isSfx: true });
  }

  function playOffenseBuzz() {
    if (!canTriggerSfx('offense')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 215, endFreq: 165, type: 'sawtooth', duration: 0.14, gain: 0.22, isSfx: true });
    scheduleToneAt(t + 0.12, { freq: 160, endFreq: 112, type: 'triangle', duration: 0.22, gain: 0.26, isSfx: true });
  }

  function playCartoonBonk() {
    if (!canTriggerSfx('bonk')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 280, endFreq: 640, type: 'triangle', duration: 0.09, gain: 0.34, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 640, endFreq: 190, type: 'sine', duration: 0.15, gain: 0.32, isSfx: true });
  }

  function playRumorJump(tier = 1, isChatterbox = false) {
    if (!canTriggerSfx('rumor')) return;
    const t = ctx.currentTime;
    const base = 390 + tier * 95;
    scheduleToneAt(t, { freq: base, endFreq: base * 1.25, type: 'triangle', duration: 0.11, gain: 0.3, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: base * 1.32, endFreq: base * 1.55, type: 'sine', duration: 0.13, gain: 0.28, isSfx: true });
    if (isChatterbox) {
      scheduleToneAt(t + 0.12, { freq: 880, type: 'triangle', duration: 0.15, gain: 0.32, isSfx: true });
      scheduleToneAt(t + 0.18, { freq: 1174.66, type: 'sine', duration: 0.22, gain: 0.34, isSfx: true });
    }
  }

  function playCrownUnlock() {
    if (!canTriggerSfx('crown')) return;
    const t = ctx.currentTime;
    [659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      scheduleToneAt(t + idx * 0.06, { freq: f, type: 'triangle', duration: 0.22, gain: 0.28, isSfx: true });
    });
  }

  function playVictoryFanfare() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      scheduleToneAt(t + idx * 0.1, {
        freq: f,
        type: 'triangle',
        duration: idx === 3 ? 0.55 : 0.18,
        gain: 0.36,
        isSfx: true,
      });
    });
  }

  function playTimeoutCue() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 392, endFreq: 330, type: 'triangle', duration: 0.22, gain: 0.3, isSfx: true });
    scheduleToneAt(t + 0.18, { freq: 311, endFreq: 220, type: 'triangle', duration: 0.38, gain: 0.3, isSfx: true });
  }

  function playPoliceWhistle() {
    if (!canTriggerSfx('whistle')) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      scheduleToneAt(t + i * 0.055, {
        freq: i % 2 === 0 ? 2750 : 2450,
        endFreq: i % 2 === 0 ? 2950 : 2620,
        type: 'sine',
        duration: 0.05,
        gain: 0.22,
        isSfx: true,
      });
    }
    scheduleNoiseAt(t, { duration: 0.22, filterType: 'bandpass', freq: 2900, q: 3.0, gain: 0.16, isSfx: true });
  }

  function playCameraFlash() {
    if (!canTriggerSfx('camflash')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.06, filterType: 'highpass', freq: 3600, q: 1.5, gain: 0.32, isSfx: true });
    scheduleToneAt(t + 0.02, { freq: 1450, endFreq: 2400, type: 'sine', duration: 0.14, gain: 0.18, isSfx: true });
  }

  function playCakeSplat() {
    if (!canTriggerSfx('cake')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 260, endFreq: 110, type: 'triangle', duration: 0.16, gain: 0.34, isSfx: true });
    scheduleNoiseAt(t, { duration: 0.14, filterType: 'bandpass', freq: 950, q: 1.2, gain: 0.3, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 880, endFreq: 1320, type: 'sine', duration: 0.14, gain: 0.22, isSfx: true });
  }

  function playRallyMicFeedback() {
    if (!canTriggerSfx('rallymic')) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 1320, endFreq: 1860, type: 'sawtooth', duration: 0.18, gain: 0.2, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 140, endFreq: 68, type: 'triangle', duration: 0.35, gain: 0.36, isSfx: true });
    scheduleNoiseAt(t + 0.05, { duration: 0.28, filterType: 'bandpass', freq: 1600, q: 2.2, gain: 0.24, isSfx: true });
  }

  function playMayorPanicFinale() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 587.33, endFreq: 311.13, type: 'sawtooth', duration: 0.28, gain: 0.24, isSfx: true });
    scheduleToneAt(t + 0.12, { freq: 783.99, endFreq: 1174.66, type: 'triangle', duration: 0.22, gain: 0.28, isSfx: true });
    scheduleNoiseAt(t + 0.08, { duration: 0.25, filterType: 'highpass', freq: 2200, q: 1.1, gain: 0.24, isSfx: true });
  }

  function playAnimeSweatdrop() {
    if (!canTriggerSfx('sweatdrop')) return;
    const t = ctx.currentTime;
    // Comical glassy water-drip + nervous cartoon gulp
    scheduleToneAt(t, { freq: 740, endFreq: 1280, type: 'sine', duration: 0.14, gain: 0.28, isSfx: true });
    scheduleToneAt(t + 0.12, { freq: 1180, endFreq: 520, type: 'sine', duration: 0.18, gain: 0.24, isSfx: true });
    scheduleToneAt(t + 0.28, { freq: 190, endFreq: 135, type: 'triangle', duration: 0.14, gain: 0.22, isSfx: true });
  }

  function playLimoSputter() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      scheduleToneAt(t + i * 0.17, {
        freq: 98 + (i % 2) * 18,
        endFreq: 58,
        type: 'sawtooth',
        duration: 0.13,
        gain: 0.2,
        isSfx: true,
      });
      scheduleNoiseAt(t + i * 0.17, {
        duration: 0.11,
        filterType: 'lowpass',
        freq: 520,
        q: 1.5,
        gain: 0.22,
        isSfx: true,
      });
    }
    scheduleToneAt(t + 0.7, { freq: 392, type: 'sawtooth', duration: 0.12, gain: 0.2, isSfx: true });
    scheduleToneAt(t + 0.7, { freq: 493.88, type: 'triangle', duration: 0.12, gain: 0.2, isSfx: true });
  }

  function playTireScreechZoom() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.48, filterType: 'bandpass', freq: 1650, q: 3.5, gain: 0.34, isSfx: true });
    scheduleToneAt(t, { freq: 940, endFreq: 1520, type: 'sawtooth', duration: 0.38, gain: 0.16, isSfx: true });
    scheduleToneAt(t + 0.22, { freq: 165, endFreq: 55, type: 'sawtooth', duration: 0.75, gain: 0.24, isSfx: true });
  }

  function playInnocentWhistle() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 980, endFreq: 1260, type: 'sine', duration: 0.16, gain: 0.14, isSfx: true });
    scheduleToneAt(t + 0.18, { freq: 1220, endFreq: 1080, type: 'sine', duration: 0.18, gain: 0.12, isSfx: true });
  }

  function playTinySneeze() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 480, endFreq: 210, type: 'triangle', duration: 0.09, gain: 0.13, isSfx: true });
    scheduleNoiseAt(t + 0.02, { duration: 0.11, filterType: 'highpass', freq: 2400, q: 1.4, gain: 0.16, isSfx: true });
  }

  function playEurekaPing() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 1046.5, type: 'sine', duration: 0.16, gain: 0.11, isSfx: true });
    scheduleToneAt(t + 0.06, { freq: 1567.98, type: 'sine', duration: 0.24, gain: 0.1, isSfx: true });
  }

  function playFootTap() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 340, endFreq: 180, type: 'triangle', duration: 0.045, gain: 0.09, isSfx: true });
  }

  function playSoftPeck() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleToneAt(t, { freq: 460, endFreq: 220, type: 'triangle', duration: 0.05, gain: 0.11, isSfx: true });
  }

  function playPaperTap() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.09, filterType: 'bandpass', freq: 2400, q: 1.3, gain: 0.14, isSfx: true });
    scheduleToneAt(t + 0.015, { freq: 580, endFreq: 860, type: 'sine', duration: 0.08, gain: 0.09, isSfx: true });
  }

  function playPaperPop() {
    if (!canTriggerSfx('paperpop')) return;
    const t = ctx.currentTime;
    scheduleNoiseAt(t, { duration: 0.1, filterType: 'bandpass', freq: 2200, q: 1.1, gain: 0.24, isSfx: true });
    scheduleToneAt(t, { freq: 420, endFreq: 880, type: 'triangle', duration: 0.085, gain: 0.2, isSfx: true });
  }

  function playSplitFlapClack() {
    if (!ensureContext() || muted) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      scheduleNoiseAt(t + i * 0.065, {
        duration: 0.04,
        filterType: 'bandpass',
        freq: 1900 + i * 160,
        q: 1.8,
        gain: 0.24,
        isSfx: true,
      });
      scheduleToneAt(t + i * 0.065, {
        freq: 360 + i * 45,
        endFreq: 180,
        type: 'triangle',
        duration: 0.04,
        gain: 0.16,
        isSfx: true,
      });
    }
  }

  return {
    unlock,
    setPanicRatio,
    setLevelTheme,
    setMusicPlaying,
    setMenuMode,
    playStartupChime,
    playCrownUnlock,
    toggleMute,
    isMuted,
    playCoo,
    playWhisper,
    playFlap,
    playPeck,
    playTrashClatter,
    playDishClatter,
    playPaperScatter,
    playScooterHorn,
    playCuriosity,
    playNpcCurious,
    playNpcAnnoyed,
    playNpcGasp,
    playCatHiss,
    playSeagullSquawk,
    playDogYap,
    playCrumbSprinkle,
    playDealWithItChord,
    playSlapPeck,
    playDefenseWhoosh,
    playOffenseBuzz,
    playCartoonBonk,
    playRumorJump,
    playVictoryFanfare,
    playTimeoutCue,
    playPoliceWhistle,
    playCameraFlash,
    playCakeSplat,
    playRallyMicFeedback,
    playMayorPanicFinale,
    playAnimeSweatdrop,
    playLimoSputter,
    playTireScreechZoom,
    playInnocentWhistle,
    playTinySneeze,
    playEurekaPing,
    playFootTap,
    playSoftPeck,
    playPaperTap,
    playPaperPop,
    playSplitFlapClack,
  };
}
