// Canyon Run — WebAudio sound, built from oscillators and noise, no audio
// files. The engine hum follows the throttle, wind follows speed, a chime
// marks a gate, a thud marks a touchdown. Everything is guarded: no gesture
// yet, or no audio device, and the game simply stays silent.
export function createAudio() {
  const audio = {
    context: null,
    muted: false,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    windGain: null,
    windFilter: null,
    started: false,
  };
  return audio;
}

function ensureContext(audio) {
  if (audio.context) return audio.context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio.context = new Ctor();
    // Engine hum: two detuned saws through a low pass, gain follows throttle.
    audio.engineOsc = audio.context.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 52;
    audio.engineOsc2 = audio.context.createOscillator();
    audio.engineOsc2.type = 'sawtooth';
    audio.engineOsc2.frequency.value = 78;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    audio.engineGain = audio.context.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(filter);
    audio.engineOsc2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.context.destination);
    audio.engineOsc.start();
    audio.engineOsc2.start();
    // Wind: looped noise through a band pass, gain follows speed.
    const length = audio.context.sampleRate * 2;
    const buffer = audio.context.createBuffer(1, length, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    audio.windFilter = audio.context.createBiquadFilter();
    audio.windFilter.type = 'bandpass';
    audio.windFilter.frequency.value = 700;
    audio.windFilter.Q.value = 0.6;
    audio.windGain = audio.context.createGain();
    audio.windGain.gain.value = 0;
    noise.connect(audio.windFilter);
    audio.windFilter.connect(audio.windGain);
    audio.windGain.connect(audio.context.destination);
    noise.start();
    audio.started = true;
  } catch {
    audio.context = null;
  }
  return audio.context;
}

// Call on the first key or pointer gesture: browsers need one.
export function unlockAudio(audio) {
  const ctx = ensureContext(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function updateEngineSound(audio, throttle, speed, flying) {
  if (!audio.context || audio.muted || !flying) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.windGain) audio.windGain.gain.value = 0;
    return;
  }
  const t = audio.context.currentTime;
  audio.engineOsc.frequency.setTargetAtTime(46 + throttle * 70, t, 0.1);
  audio.engineOsc2.frequency.setTargetAtTime(69 + throttle * 105, t, 0.1);
  audio.engineGain.gain.setTargetAtTime(0.045 + throttle * 0.05, t, 0.15);
  audio.windGain.gain.setTargetAtTime(Math.min(0.09, Math.max(0, (speed - 70) / 2200)), t, 0.2);
}

function blip(audio, frequency, when, duration, volume, type) {
  if (!audio.context || audio.muted) return;
  try {
    const osc = audio.context.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = frequency;
    const gain = audio.context.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    gain.connect(audio.context.destination);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  } catch {
    // Silence is always acceptable.
  }
}

export function playRingChime(audio, combo) {
  if (!audio.context) return;
  const t = audio.context.currentTime;
  blip(audio, 660 + combo * 40, t, 0.35, 0.16);
  blip(audio, 990 + combo * 40, t + 0.08, 0.4, 0.12);
}

export function playThud(audio) {
  if (!audio.context) return;
  const t = audio.context.currentTime;
  blip(audio, 90, t, 0.3, 0.25, 'triangle');
  blip(audio, 55, t + 0.05, 0.35, 0.2, 'triangle');
}

export function playStrike(audio) {
  if (!audio.context) return;
  const t = audio.context.currentTime;
  blip(audio, 140, t, 0.25, 0.22, 'square');
  blip(audio, 70, t + 0.06, 0.3, 0.18, 'sawtooth');
}

export function playWarning(audio) {
  if (!audio.context) return;
  const t = audio.context.currentTime;
  blip(audio, 520, t, 0.12, 0.1, 'square');
  blip(audio, 520, t + 0.18, 0.12, 0.1, 'square');
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.engineGain) audio.engineGain.gain.value = 0;
  if (audio.windGain) audio.windGain.gain.value = 0;
}
