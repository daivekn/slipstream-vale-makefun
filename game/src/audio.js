// Sound, all generated with WebAudio — no audio files. A sawtooth engine
// whose pitch follows the speed, filtered noise for the skid, short beeps
// for the start lights and a little two-note chime at the finish. The
// context is created on the first user gesture; everything is guarded so a
// browser without audio simply stays silent.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();

      const len = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidFilter.Q.value = 1.2;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function beep(freq, seconds, gainValue) {
    if (!ensure() || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Silent is fine.
    }
  }

  return {
    /** Call on any user gesture so the browser allows sound. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    /** speed01 is 0..1 of top speed; revving at the start lights counts too. */
    setEngine(speed01, throttle, running) {
      if (!ctx || !engineOsc) return;
      try {
        const target = muted || !running ? 0 : 0.035 + throttle * 0.03;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(55 + speed01 * 210 + throttle * 22, ctx.currentTime, 0.06);
        engineFilter.frequency.setTargetAtTime(320 + speed01 * 900, ctx.currentTime, 0.1);
      } catch {
        // Silent is fine.
      }
    },
    setSkid(on) {
      if (!ctx || !skidGain) return;
      try {
        skidGain.gain.setTargetAtTime(muted || !on ? 0 : 0.06, ctx.currentTime, 0.05);
      } catch {
        // Silent is fine.
      }
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.45 : 0.16, 0.08);
    },
    scrape() {
      beep(180, 0.09, 0.05);
    },
    finishChime() {
      beep(660, 0.18, 0.07);
      setTimeout(() => beep(990, 0.3, 0.07), 160);
    },
    toggleMute() {
      muted = !muted;
      if (muted) {
        this.setEngine(0, 0, false);
        this.setSkid(false);
      }
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
