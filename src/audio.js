// Synthesized music box. Nothing plays until enable() runs from a tap.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
// An original arrangement of a public-domain lullaby: [midi note, length in eighths]
const TUNE = [
  [67,3],[69,1],[67,2],[64,6], [67,3],[69,1],[67,2],[64,6],
  [74,4],[74,2],[71,6], [72,4],[72,2],[67,6],
  [69,3],[69,1],[72,2],[71,3],[69,3], [67,3],[69,1],[67,2],[64,6],
  [69,3],[69,1],[72,2],[71,3],[69,3], [67,3],[69,1],[67,2],[64,6],
  [74,4],[74,2],[77,3],[74,3], [72,6],[76,6], [72,2],[67,2],[64,2],[67,3],[65,1],[62,2], [60,12],
];
const BASS = [48, 48, 43, 48];
const EIGHTH = 0.34;

export function createAudio() {
  let ctx, master, verb, on = false, timer = 0, nextT = 0, idx = 0, bar = 0;

  const ensure = () => {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    verb = ctx.createConvolver();
    verb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    verb.connect(wet).connect(master);
    master.connect(ctx.destination);
  };

  const pluck = (note, t, vel = 0.5) => {
    const f = midi(note), g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 1.5);
    g.connect(master);
    g.connect(verb);
    for (const [mul, amp] of [[1, 1], [2, 0.32], [4.01, 0.12], [6.3, 0.05]]) {
      const o = ctx.createOscillator(), a = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * mul;
      a.gain.value = amp;
      a.gain.setValueAtTime(amp, t);
      a.gain.exponentialRampToValueAtTime(0.001, t + (mul > 3 ? 0.25 : 1.4));
      o.connect(a).connect(g);
      o.start(t);
      o.stop(t + 1.6);
    }
  };

  const schedule = () => {
    while (nextT < ctx.currentTime + 0.4) {
      const [n, len] = TUNE[idx];
      pluck(n, nextT, 0.42);
      if (idx % 3 === 0) { pluck(BASS[bar++ % 4], nextT, 0.28); }
      nextT += len * EIGHTH;
      if (++idx >= TUNE.length) { idx = 0; nextT += 3; }
    }
    timer = setTimeout(schedule, 120);
  };

  const whoosh = () => {
    const t = ctx.currentTime, n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.9, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    n.buffer = b;
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "bandpass";
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(3500, t + 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    n.connect(f).connect(g).connect(master);
    n.start(t);
  };

  const PENTA = [72, 74, 76, 79, 81, 84, 86];
  return {
    get on() { return on; },
    /** Tap handler: unmutes (creating the context on first tap) or mutes again. */
    async toggle() {
      ensure();
      on = !on;
      if (on) {
        await ctx.resume();
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.3);
        nextT = ctx.currentTime + 0.2;
        idx = 0;
        clearTimeout(timer);
        schedule();
      } else {
        clearTimeout(timer);
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
        setTimeout(() => !on && ctx.suspend(), 250);
      }
      return on;
    },
    chime(i) { if (on) { pluck(PENTA[i % PENTA.length] + 0, ctx.currentTime, 0.55); pluck(PENTA[i % PENTA.length] + 12, ctx.currentTime + 0.09, 0.2); } },
    shake() {
      if (!on) return;
      whoosh();
      for (let k = 0; k < 6; k++) pluck(PENTA[(Math.random() * PENTA.length) | 0] + 12, ctx.currentTime + k * 0.07 + Math.random() * 0.04, 0.22);
    },
    stop() { if (on) this.toggle(); },
  };
}
