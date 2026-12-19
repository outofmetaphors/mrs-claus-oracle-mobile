/* Sound: background music and the snow globe's effects.
   Background music: a soft music-box carol made live with the Web Audio API.
   The tune is the traditional "Carol of the Bells" bell motif (public domain melody),
   arranged here for music box, warm pad, low bass and the odd sleigh-bell shimmer.
   Browsers only allow sound after a tap, so it begins on the first interaction. */
{
  const btn = document.getElementById('music');
  const KEY = 'oracle-music';
  let wanted = true;
  try { wanted = localStorage.getItem(KEY) !== 'off'; } catch (e) {}

  const BEAT = 0.44;                 // seconds per beat, 3/4 time
  const BAR = BEAT * 3;
  const VOLUME = 0.5;

  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const N = { G3:55, A3:57, Bb3:58, C4:60, D4:62, Eb4:63, F4:65, Fs4:66, G4:67, A4:69, Bb4:70,
              C5:72, D5:74, Eb5:75, F5:77, G5:79, A5:81, Bb5:82, D6:86, G2:43, F2:41, Eb2:39, D2:38 };

  // the bell motif: quarter, eighth, eighth, quarter (+ a rest beat)
  const motif = (a, b, c, d) => [[a, 0], [b, 1], [c, 1.5], [d, 2]];
  const run = (a, b, c, d, e, f) => [a, b, c, d, e, f].map((n, i) => [n, i * .5]);
  const ost = motif(N.Bb4, N.A4, N.Bb4, N.G4);
  const CHORDS = [ // bass, pad tones
    [N.G2,  [N.G3, N.Bb3, N.D4]],
    [N.F2,  [N.F4 - 12, N.A3, N.D4]],
    [N.Eb2, [N.G3, N.Bb3, N.Eb4]],
    [N.D2,  [N.Fs4 - 12, N.A3, N.D4]],
  ];
  // each bar: melody notes [note, beat]; a 16-bar loop
  const SECTIONS = [
    [ost, ost, ost, ost],
    [motif(N.D5, N.C5, N.D5, N.Bb4), motif(N.D5, N.C5, N.D5, N.Bb4), motif(N.D5, N.C5, N.D5, N.Bb4), motif(N.D5, N.C5, N.D5, N.Bb4)],
    [run(N.G5, N.G5, N.G5, N.F5, N.Eb5, N.D5), run(N.F5, N.F5, N.F5, N.Eb5, N.D5, N.C5),
     run(N.Eb5, N.Eb5, N.Eb5, N.D5, N.C5, N.Bb4), motif(N.D5, N.C5, N.D5, N.Bb4)],
    [ost, ost, ost, motif(N.Bb4, N.A4, N.Bb4, N.G4)],
  ];
  const BARS = SECTIONS.flat();
  const TWINKLE = [N.G5, N.Bb5, N.D6, N.A5, N.F5];

  let ac, master, wet, timer, nextBar = 0, barIndex = 0, started = false;

  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0;
    const tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200;
    master.connect(tone).connect(ac.destination);

    // a small hall: generated impulse response
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = ac.createConvolver(); verb.buffer = ir;
    wet = ac.createGain(); wet.gain.value = .55;
    wet.connect(verb).connect(master);
  }

  function out(node, dry = 1) {
    const g = ac.createGain(); g.gain.value = dry;
    node.connect(g).connect(master); node.connect(wet);
  }

  // music box tine: bright attack, a few slightly stretched partials, long ring
  function box(note, t, vel = 1) {
    const f = hz(note), g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.13 * vel, t + .004);
    g.gain.exponentialRampToValueAtTime(.0005, t + 2.4);
    [[1, 1], [2.01, .28], [3.98, .09], [6.3, .035]].forEach(([m, a]) => {
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a;
      if (m > 3) { og.gain.setValueAtTime(a, t); og.gain.exponentialRampToValueAtTime(.0001, t + .35); }
      o.connect(og).connect(g); o.start(t); o.stop(t + 2.5);
    });
    out(g, .9);
  }

  function pad(notes, t, dur) {
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.028, t + .5);
    g.gain.setValueAtTime(.028, t + dur - .3);
    g.gain.linearRampToValueAtTime(0, t + dur + .4);
    notes.forEach((n, i) => [-4, 4].forEach(det => {
      const o = ac.createOscillator(); o.type = 'triangle';
      o.frequency.value = hz(n); o.detune.value = det + i;
      o.connect(lp); o.start(t); o.stop(t + dur + .5);
    }));
    lp.connect(g); out(g, .7);
  }

  function bass(note, t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = hz(note);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.09, t + .03);
    g.gain.exponentialRampToValueAtTime(.002, t + BAR * .95);
    o.connect(g); o.start(t); o.stop(t + BAR);
    out(g, 1);
  }

  let noiseBuf;
  function bells(t, amount = 1) {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const hits = Math.round(3 + amount * 4);
    for (let i = 0; i < hits; i++) {
      const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      const tt = t + i * .055 + Math.random() * .02;
      s.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = 6500 + Math.random() * 3000; bp.Q.value = 8;
      g.gain.setValueAtTime(.05 * amount, tt);
      g.gain.exponentialRampToValueAtTime(.0005, tt + .22);
      s.connect(bp).connect(g); s.start(tt); s.stop(tt + .3);
      out(g, .8);
    }
  }

  function scheduleBar(t, i) {
    const [root, tones] = CHORDS[i % 4];
    bass(root, t);
    if (i % 4 === 0) pad(CHORDS[0][1], t, BAR * .98); else pad(tones, t, BAR * .98);
    BARS[i].forEach(([n, beat], k) => box(n, t + beat * BEAT, k === 0 ? 1 : .8));
    if (i % 8 === 7) bells(t + BEAT * 2, .5);
    if (Math.random() < .3) box(TWINKLE[Math.floor(Math.random() * TWINKLE.length)] + 12, t + BEAT * 2.5, .35);
  }

  function tick() {
    while (nextBar < ac.currentTime + .4) {
      scheduleBar(nextBar, barIndex);
      nextBar += BAR;
      barIndex = (barIndex + 1) % BARS.length;
    }
  }

  function play() {
    if (!ac) setup();
    ac.resume();
    if (!started) {
      started = true; nextBar = ac.currentTime + .15; barIndex = 0;
      timer = setInterval(tick, 100); tick();
    }
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(VOLUME, ac.currentTime, .8);
  }

  function pause() {
    if (!ac) return;
    master.gain.cancelScheduledValues(ac.currentTime);
    master.gain.setTargetAtTime(0, ac.currentTime, .25);
  }

  function render() {
    btn.setAttribute('aria-pressed', String(wanted));
    btn.setAttribute('aria-label', wanted ? 'Turn sound off' : 'Turn sound on');
    btn.classList.toggle('is-on', wanted && started);
  }

  btn.addEventListener('click', e => {
    e.stopPropagation();
    wanted = !(wanted && started);
    try { localStorage.setItem(KEY, wanted ? 'on' : 'off'); } catch (err) {}
    wanted ? play() : pause();
    render();
  });

  // first tap or key anywhere starts the music (if it hasn't been switched off)
  const first = e => {
    if (e.target.closest && e.target.closest('#music')) return;
    removeEventListener('pointerdown', first); removeEventListener('keydown', first);
    if (wanted) { play(); render(); }
  };
  addEventListener('pointerdown', first);
  addEventListener('keydown', first);

  /* ---------- snow inside the globe ----------
     a soft swish of falling snow that follows the sway (panning left and right with the glass),
     with tiny glassy tinkles as flakes brush the dome; both grow with the shake and fade as it settles */
  let snowBuf;
  function primeSnow() {
    if (snowBuf) return;
    snowBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = snowBuf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) { b = b * .6 + (Math.random() * 2 - 1) * .4; d[i] = b; } // softened noise
  }
  // one glassy tinkle, as a flake brushes the dome
  function tinkle(tt) {
    const o = ac.createOscillator(), og = ac.createGain();
    const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    if (p.pan) p.pan.value = Math.random() * 1.4 - .7;
    o.type = 'sine'; o.frequency.value = 3200 + Math.random() * 4200;
    og.gain.setValueAtTime(0, tt);
    og.gain.linearRampToValueAtTime(.006 + Math.random() * .012, tt + .003);
    og.gain.exponentialRampToValueAtTime(.0002, tt + .12 + Math.random() * .2);
    o.connect(og).connect(p); out(p, .8);
    o.start(tt); o.stop(tt + .4);
  }
  function snowSound({ period, rampIn, shakeEnd, stillAt }) {
    primeSnow();
    const t0 = ac.currentTime + .05, end = t0 + stillAt + 1.2;
    const level = t => t < rampIn ? t / rampIn : t < shakeEnd ? 1 : Math.max(0, 1 - (t - shakeEnd) / (stillAt + 1 - shakeEnd));

    const src = ac.createBufferSource(); src.buffer = snowBuf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .8; bp.frequency.value = 2200;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    const g = ac.createGain(); g.gain.setValueAtTime(0, t0);
    const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    src.connect(hp).connect(bp).connect(g).connect(pan);
    out(pan, 1);

    // one swish for each swing of the globe
    const half = period / 2;
    for (let t = 0, k = 0; t < stillAt + 1; t += half, k++) {
      const a = level(t + half / 2);
      g.gain.linearRampToValueAtTime(.012 + .05 * a, t0 + t + half * .45);
      g.gain.linearRampToValueAtTime(.01 + .018 * a, t0 + t + half);
      bp.frequency.linearRampToValueAtTime(1800 + 1600 * a, t0 + t + half * .45);
      bp.frequency.linearRampToValueAtTime(1600 + 600 * a, t0 + t + half);
      if (pan.pan) pan.pan.linearRampToValueAtTime((k % 2 ? -1 : 1) * .45 * a, t0 + t + half);
    }
    g.gain.linearRampToValueAtTime(0, end);
    src.start(t0); src.stop(end + .1);

    // tinkles: denser in the thick of the shake, a few stragglers while it settles
    for (let t = .2; t < stillAt + .8; t += .04) {
      if (Math.random() > .05 + level(t) * .4) continue;
      tinkle(t0 + t);
    }
  }

  /* live snow for the drag version: follows how hard the globe is being shaken */
  let liveChain = null, lastTink = 0;
  function snowLive(level, panX) {
    primeSnow();
    if (!liveChain) {
      const src = ac.createBufferSource(); src.buffer = snowBuf; src.loop = true;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .8; bp.frequency.value = 2000;
      const g = ac.createGain(); g.gain.value = 0;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
      src.connect(hp).connect(bp).connect(g).connect(pan); out(pan, 1); src.start();
      liveChain = { g, bp, pan };
    }
    const t = ac.currentTime;
    liveChain.g.gain.setTargetAtTime(level > .02 ? .01 + .06 * level : 0, t, .06);
    liveChain.bp.frequency.setTargetAtTime(1700 + 1900 * level, t, .08);
    if (liveChain.pan.pan) liveChain.pan.pan.setTargetAtTime(panX * .6, t, .08);
    if (level > .05 && t - lastTink > .03 && Math.random() < level * .25) { lastTink = t; tinkle(t); }
  }

  // sound for the globe: a jingle as it begins to stir, then the snow
  const live = () => ac && started && wanted;
  window.oracleMusic = {
    jingle() { if (live()) bells(ac.currentTime + .05, 1); },
    // the postcard drifting down: three papery swishes as it swings, then a soft tap on landing
    paper() {
      if (!live()) return;
      const t0 = ac.currentTime + .03, sr = ac.sampleRate;
      const buf = ac.createBuffer(1, sr * 1, sr), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const rustle = (t, dur, level, panTo) => {
        const s = ac.createBufferSource(); s.buffer = buf;
        const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1100;
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .6;
        bp.frequency.setValueAtTime(2200, t); bp.frequency.linearRampToValueAtTime(3800, t + dur * .5); bp.frequency.linearRampToValueAtTime(2000, t + dur);
        const g = ac.createGain(); g.gain.setValueAtTime(0, t);
        // paper crinkle: a jittery envelope of tiny crackles
        for (let k = 0; k < dur / .018; k++) {
          const tt = t + k * .018, env = Math.sin(Math.PI * Math.min(1, k * .018 / dur));
          g.gain.setValueAtTime(level * env * (.35 + Math.random() * .9), tt);
        }
        g.gain.setValueAtTime(0, t + dur);
        const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
        if (p.pan) { p.pan.setValueAtTime(-panTo, t); p.pan.linearRampToValueAtTime(panTo, t + dur); }
        s.connect(hp).connect(bp).connect(g).connect(p); out(p, 1);
        s.start(t, Math.random() * .3); s.stop(t + dur + .05);
      };
      rustle(t0 + .05, .55, .05, .5);
      rustle(t0 + .7, .45, .06, -.5);
      rustle(t0 + 1.2, .35, .05, .3);
      // landing: a soft papery tap
      const s = ac.createBufferSource(); s.buffer = buf;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      const g = ac.createGain(), tl = t0 + 1.62;
      g.gain.setValueAtTime(0, tl); g.gain.linearRampToValueAtTime(.16, tl + .006); g.gain.exponentialRampToValueAtTime(.001, tl + .12);
      s.connect(lp).connect(g); out(g, 1); s.start(tl); s.stop(tl + .15);
      rustle(tl + .01, .12, .04, 0);
    },
    // the postcard folds into a paper plane and flies off: an airy rush that sweeps left to right
    // with the plane, and the paper wings fluttering as it goes
    whoosh() {
      if (!live()) return;
      const t = ac.currentTime + .28, sr = ac.sampleRate, dur = 1.6;
      const buf = ac.createBuffer(1, sr * 1.8, sr), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const pan = () => {
        const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
        if (p.pan) { p.pan.setValueAtTime(-.35, t); p.pan.linearRampToValueAtTime(.9, t + dur); }
        return p;
      };
      // the rush of air: swells as the plane passes, then fades into the distance
      const s = ac.createBufferSource(); s.buffer = buf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(450, t); bp.frequency.exponentialRampToValueAtTime(2400, t + dur * .45); bp.frequency.exponentialRampToValueAtTime(1100, t + dur);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.24, t + .4); g.gain.exponentialRampToValueAtTime(.002, t + dur);
      const p1 = pan(); s.connect(bp).connect(g).connect(p1); out(p1, .9); s.start(t); s.stop(t + dur + .05);
      // the paper wings: a quick flutter that slows as it flies away
      const f = ac.createBufferSource(); f.buffer = buf;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
      const fg = ac.createGain(); fg.gain.setValueAtTime(0, t);
      let tt = t + .05, rate = 22;
      while (tt < t + dur * .8) {
        const lvl = .075 * (1 - (tt - t) / dur);
        fg.gain.setValueAtTime(lvl, tt); fg.gain.linearRampToValueAtTime(lvl * .15, tt + .5 / rate);
        tt += 1 / rate; rate = Math.max(9, rate * .97);
      }
      fg.gain.linearRampToValueAtTime(0, t + dur * .82);
      const p2 = pan(); f.connect(hp).connect(fg).connect(p2); out(p2, .6); f.start(t); f.stop(t + dur + .05);
    },
    // a finger rubbing frosty glass: a short soft squeak of filtered noise
    wipe() {
      if (!live()) return;
      const t = ac.currentTime + .01, sr = ac.sampleRate, buf = ac.createBuffer(1, sr * .16, sr), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(); s.buffer = buf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.2;
      const f = 2400 + Math.random() * 900;
      bp.frequency.setValueAtTime(f, t); bp.frequency.linearRampToValueAtTime(f * 1.25, t + .14);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .15);
      s.connect(bp).connect(g); out(g, 1); s.start(t); s.stop(t + .16);
    },
    // Jack Frost at work: icy little tinkles as the glass frosts over
    frost() { if (!live()) return; const t = ac.currentTime + .02; [0, .35, .8, 1.3].forEach((dt, i) => bells(t + dt, .35 + i * .08)); },
    // the postcard lands: a little music-box flourish
    chime() { if (!live()) return; const t = ac.currentTime + .02; [N.G5, N.D6, N.Bb5 + 12].forEach((n, i) => box(n, t + i * .12, .8)); bells(t + .05, .4); },
    // two champagne coupes touching: a bright glassy ring from each, a hair apart, over a tiny tick
    clink() {
      if (!live()) return;
      const t0 = ac.currentTime + .01;
      [[2380, 0, -.25, 1], [2655, .011, .25, .8]].forEach(([f, dt, pan, lvl]) => {
        const t = t0 + dt;
        const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
        if (p.pan) p.pan.value = pan;
        [[1, .2, 1.5], [2.32, .09, .9], [3.86, .045, .45], [1.003, .1, 1.7]].forEach(([m, a, d]) => {
          const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
          const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * lvl, t + .002); g.gain.exponentialRampToValueAtTime(.0005, t + d);
          o.connect(g).connect(p); o.start(t); o.stop(t + d + .05);
        });
        out(p, 1);
      });
      const sr = ac.sampleRate, buf = ac.createBuffer(1, sr * .03, sr), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
      const n = ac.createBufferSource(); n.buffer = buf;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3200;
      const g = ac.createGain(); g.gain.value = .12;
      n.connect(hp).connect(g); out(g, 1); n.start(t0);
    },
    snow(timing) { if (live()) snowSound(timing); },
    snowLive(level, panX) { if (live()) snowLive(level, panX); else if (liveChain) liveChain.g.gain.setTargetAtTime(0, ac.currentTime, .05); },
  };

  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    document.hidden ? ac.suspend() : (wanted && started && ac.resume());
  });
  render();
}
