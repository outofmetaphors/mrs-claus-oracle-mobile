{
  const stage = document.getElementById('stage');
  const globe = document.getElementById('globe');
  const magicBtn = document.getElementById('magic');
  const loadingLine = document.querySelector('#loading span');
  const canvas = document.getElementById('snow');
  const ctx = canvas.getContext('2d');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- the sequence (seconds from the tap) ---------- */
  const SWAY_PERIOD = 1.1;    // one left-right-left
  const SWAY_MAX = 7;         // degrees at full shake
  const RAMP_IN = 1.0;        // shake builds up
  const SHAKE_END = 5.0;      // full shake until here, snow heaviest here
  const STILL_AT = 6.4;       // sway has eased to a stop
  const HANDS_LEAVE = 6.2;    // hands drift away
  const COPY_OUT = 7.6;       // loading line fades
  const DONE = 8.2;           // heading and button are back
  const MAX_FLAKES = 1100;

  /* ---------- loading copy ---------- */
  // each tap shows two of these four, picked at random (kept in this order)
  const LINES = [
    'Mrs Claus is warming her hands…',
    'Asking the reindeer for a second opinion…',
    'Checking the list. Twice.',
    'Shh… the snow is settling.',
  ];
  const pickTwo = () => {
    const i = Math.floor(Math.random() * 4);
    let k = Math.floor(Math.random() * 3); if (k >= i) k++;
    return [LINES[Math.min(i, k)], LINES[Math.max(i, k)]];
  };

  /* ---------- two fortunes per visit ----------
     every page load starts fresh: the card in the globe and two fortunes to reveal,
     drawn at random from the seven scenes (see pickFortunes below) */
  const PER_DAY = 2;
  const clinkTimers = [], CLINK_AT = 1680, CLINK_EVERY = 4000;   // matches the chx-l / chx-r keyframes in style.css

  // Scene 5's little film: 60 frames in one sprite sheet, drawn onto a canvas at 30 fps.
  // Drawing the frames ourselves means no video codecs, autoplay rules or stale video caches.
  const mailFilm = (() => {
    const FW = 460, FH = 478, COLS = 10, COUNT = 60, FPS = 30;
    const canvas = document.getElementById('mailFilm');
    const ctx = canvas ? canvas.getContext('2d') : null;
    const sheet = new Image();
    let frame = 0, timer = 0, raf = 0, ready = false;
    const draw = (n) => {
      frame = n;
      if (!ctx || !ready) return;
      ctx.drawImage(sheet, (n % COLS) * FW, Math.floor(n / COLS) * FH, FW, FH, 0, 0, FW, FH);
    };
    sheet.onload = () => { ready = true; draw(frame); };
    if (canvas) sheet.src = 'assets/fortune-5-film.webp';
    const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); };
    return {
      reset() { stop(); draw(0); },
      end() { stop(); draw(COUNT - 1); },
      playAfter(ms) {
        stop();
        timer = setTimeout(() => {
          const t0 = performance.now();
          const tick = (now) => {
            const n = Math.min(COUNT - 1, Math.floor((now - t0) / 1000 * FPS));
            if (n !== frame) draw(n);
            if (n < COUNT - 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }, ms);
      },
    };
  })();
  let spent = 0;
  const used = () => spent;
  const spend = () => { spent++; saveDay(); };
  try { localStorage.removeItem('oracle-fortunes'); } catch (e) {}   // forget counts saved by earlier versions
  // two fortunes a day, really: the day's picks, how many are used and the bonus are kept in
  // this browser until midnight, so a reload doesn't hand out new ones. ?reset starts the day afresh.
  const DAY_KEY = 'oracle-day';
  const today = (() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })();
  if (location.search.includes('reset')) {
    try { localStorage.removeItem(DAY_KEY); } catch (e) {}
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  }
  let savedDay = null;
  try { savedDay = JSON.parse(localStorage.getItem(DAY_KEY) || 'null'); } catch (e) {}
  if (!savedDay || savedDay.date !== today || !Array.isArray(savedDay.fortunes) || savedDay.fortunes.length !== PER_DAY) savedDay = null;
  let saveDay = () => {};

  /* ---------- fortunes: each one is a scene that appears inside the globe ---------- */
  const FORTUNES = [
    {
      scene: 'assets/fortune-1.webp',
      alt: 'A cosy fireside: a twinkling Christmas tree with presents, stockings over a crackling fire, and a red armchair with a striped blanket',
      text: 'Cosy era: unlocked. You’re not behind, you’re recharging. Rest is the main quest this Christmas, so go touch… a blanket.',
    },
    {
      scene: 'assets/fortune-2.webp',
      alt: 'A turning Christmas carousel glowing with lights in a snowy town square, with a clock tower, lit houses and families walking by',
      text: 'Main character energy: say yes to the festive plans. Joy isn’t earned, it’s a leap you take just because.',
    },
    {
      scene: 'assets/fortune-3.webp',
      alt: 'A cosy baking table seen from above: a plate of iced Christmas cookies, a mug of cocoa, fairy lights, a rolling pin, a candy cane and a hand piping icing',
      text: 'Icing on top: you don’t need a recipe to be enough. Add a little sugar, a lot of love, and let the rest crumble.',
    },
    {
      scene: 'assets/fortune-4.webp',
      alt: 'A pile of snow-dusted Christmas presents on a pink snowy day: a red polka-dot box with a cream bow, a green plaid gift, a striped parcel with a heart tag and a pine cone',
      text: 'You’re on your own nice list too. Gift yourself something, no guilt attached.',
    },
    {
      scene: 'assets/fortune-5.webp',
      alt: 'A snowy night: a mint-green mailbox with a wreath on its door swings open, and a hand posts a letter with a little Christmas tree sticker inside',
      text: 'Hit send before the year ends. That text you’ve been overthinking is shorter than the silence it’s causing.',
    },
    {
      scene: 'assets/fortune-6.webp',
      alt: 'Two hands, one in a mustard jumper and one in a pink ruffled sleeve, clink champagne coupes in front of a Christmas tree with a red ribbon, gold baubles and fairy lights',
      text: 'Cheers to new beginnings. The past already had its toast, so raise a glass to right now.',
    },
    {
      scene: 'assets/fortune-7.webp',
      alt: 'Inside a cosy red train carriage at night: two blue mugs of cocoa on a little table by the window, and a snowy village, frozen lake and pine trees gliding past outside',
      text: 'Book the trip, take the window seat. The best views come to those who go.',
    },
  ];
  // This visit's two fortunes. One always comes from the favourites (the fireplace, the carousel,
  // the train); the other is any remaining scene, with the favourites three times as likely.
  // The pair is shown in a random order.
  const FAVOURITES = [0, 1, 6];
  const pickFortunes = () => {
    const first = FAVOURITES[Math.floor(Math.random() * FAVOURITES.length)];
    const rest = FORTUNES.map((_, i) => i).filter(i => i !== first);
    const weights = rest.map(i => (FAVOURITES.includes(i) ? 3 : 1));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0), second = rest[rest.length - 1];
    for (let j = 0; j < rest.length; j++) { r -= weights[j]; if (r < 0) { second = rest[j]; break; } }
    return Math.random() < .5 ? [first, second] : [second, first];
  };
  const visitFortunes = savedDay ? savedDay.fortunes : pickFortunes();
  if (savedDay) spent = Math.max(0, Math.min(PER_DAY, savedDay.spent | 0));
  // the easter egg: once both fortunes are sent off, a good shake gives one bonus fortune,
  // drawn from the scenes not seen yet (favourites first)
  let bonusUsed = !!(savedDay && savedDay.bonus), inBonus = false;
  saveDay = () => {
    try { localStorage.setItem(DAY_KEY, JSON.stringify({ date: today, fortunes: visitFortunes, spent, bonus: bonusUsed })); } catch (e) {}
  };
  saveDay();
  const bonusFortune = () => {
    const rest = FORTUNES.map((_, i) => i).filter(i => !visitFortunes.includes(i));
    const w = rest.map(i => (FAVOURITES.includes(i) ? 3 : 1));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let j = 0; j < rest.length; j++) { r -= w[j]; if (r < 0) return rest[j]; }
    return rest[rest.length - 1];
  };
  const sceneImg = document.getElementById('fortuneScene');
  [...FORTUNES.map(f => f.scene), 'assets/fortune-2-horse1.webp', 'assets/fortune-2-horse2.webp', 'assets/fortune-2-horse3.webp', 'assets/fortune-2-lights.webp', 'assets/fortune-2-off.webp', 'assets/fortune-1-flame.webp', 'assets/fortune-1-front.webp', 'assets/fortune-4-lid.webp', 'assets/fortune-3-hand.webp', 'assets/fortune-6-glass-l.webp', 'assets/fortune-6-glass-r.webp', 'assets/fortune-7-view.webp', 'assets/paper-plane.webp']
    .forEach(src => { const i = new Image(); i.src = src; });   // ready before the reveal
  const showFortune = (n, fade) => {
    const f = FORTUNES[n % FORTUNES.length];
    globe.classList.toggle('no-fade', !fade);
    sceneImg.src = f.scene; sceneImg.alt = f.alt;
    globe.dataset.scene = String(n % FORTUNES.length + 1);   // scene 2 (the carousel) has moving layers
    // scene 5 is a short film: it waits on its first frame until the postcard has landed
    mailFilm.reset();
    clinkTimers.forEach(clearTimeout); clinkTimers.length = 0;
    globe.classList.add('has-fortune');
  };

  /* ---------- the postcard ---------- */
  const postcard = document.getElementById('postcard');
  const pcText = document.getElementById('pcText');
  const pcTitle = postcard.querySelector('.pc-title');
  const plane = document.getElementById('plane');
  const subtitle = document.querySelector('.subtitle');
  const eggBtn = document.getElementById('eggBtn');
  const eggText = document.getElementById('eggText');
  const SUBTITLE = subtitle.textContent;
  // on a touch screen (a phone or tablet) the second fortune comes from a shake and the secret is frost
  // on the glass; with a mouse it stays tap, tap, and drag the globe for the secret
  const PHONE = matchMedia('(pointer: coarse)').matches;
  const frostCanvas = document.getElementById('frost');
  const FROST = PHONE && !!frostCanvas;
  const FROST_LINE = 'Psst… the frost hides another fortune';
  { // the stamps' perforated edges
    const dots = [];
    for (let x = 0; x <= 100; x += 8.33) dots.push([x, 0], [x, 124]);
    for (let y = 8.86; y < 124; y += 8.86) dots.push([0, y], [100, y]);
    const html = dots.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.1"/>`).join('');
    document.querySelectorAll('.perf-dots').forEach(g => { g.innerHTML = html; });
  }
  const dropPostcard = (n) => {
    pcText.textContent = FORTUNES[n % FORTUNES.length].text;
    pcTitle.textContent = inBonus ? 'A little extra magic' : 'Merry Christmas';
    postcard.classList.remove('is-leaving');
    stage.classList.add('is-postcard');
    // fortune 5: once the card has settled (it falls for 2.1s), the hand posts the letter
    // halfway into the mailbox and the film holds on that last frame
    if (globe.dataset.scene === '5') {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) mailFilm.end();
      else mailFilm.playAfter(2300);
    }
    // fortune 6: the glasses clink twice once the card has landed; each touch rings
    if (globe.dataset.scene === '6') {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const ring = () => { if (window.oracleMusic && window.oracleMusic.clink) window.oracleMusic.clink(); };
      (still ? [2400] : [0, 1].map(k => 2300 + CLINK_AT + k * CLINK_EVERY)).forEach(ms => clinkTimers.push(setTimeout(ring, ms)));
    }
    if (window.oracleMusic) {
      if (window.oracleMusic.paper) window.oracleMusic.paper();          // rustles as it swings down, taps as it lands
      if (window.oracleMusic.chime) setTimeout(() => window.oracleMusic.chime(), 1900);
    }
  };
  const liftPostcard = () => {
    if (!stage.classList.contains('is-postcard')) return;
    stage.classList.remove('is-postcard');
    postcard.classList.add('is-leaving');
    setTimeout(() => postcard.classList.remove('is-leaving'), 750);
  };

  const baseTexts = document.querySelectorAll('.base-text');
  const nextHint = document.getElementById('nextHint');
  const renderLeft = () => {
    const left = Math.max(0, PER_DAY - used());
    // on a phone, the second fortune comes from shaking it like a real snow globe
    const label = left === PER_DAY ? 'Tap for magic' : left ? (shakeWanted() ? 'Shake your phone for more magic' : 'Tap for more magic') : 'More magic tomorrow';
    magicBtn.textContent = label;
    shakeHinted = false;
    // the count is engraved on the globe's base
    baseTexts.forEach(t => { t.textContent = left === 1 ? '1 fortune left today' : `${left} fortunes left today`; });
    // the cards carry their own send button now; only the bonus card says goodnight
    nextHint.textContent = inBonus ? 'That’s all the magic for today. Come back tomorrow' : '';
    magicBtn.classList.toggle('is-spent', !left);
    stage.classList.toggle('is-spent-day', !left);
    magicBtn.setAttribute('aria-label', left
      ? `${label}. ${left} of ${PER_DAY} fortunes left today`
      : 'No fortunes left today. More magic tomorrow');
    magicBtn.setAttribute('aria-disabled', String(!left));
    return left;
  };

  /* ---------- sending a postcard: it folds into a paper plane and flies off ---------- */
  // fly = true: the send button, a paper plane takes it away; false: the cross, it just closes
  let sending = false;
  const sendCard = (fly = true) => {
    if (busy || sending || !stage.classList.contains('is-postcard')) return;
    sending = true;
    // measure the card before anything changes, so the heading's wait applies from the start
    const sr = stage.getBoundingClientRect(), cr = postcard.querySelector('.postcard').getBoundingClientRect();
    if (fly) stage.classList.add('is-sent');
    stage.classList.remove('is-postcard');
    if (fly) {
      plane.style.left = `${cr.left + cr.width / 2 - sr.left}px`;
      plane.style.top = `${cr.top + cr.height / 2 - sr.top}px`;
      postcard.classList.add('is-sending');
      plane.classList.remove('is-flying'); void plane.offsetWidth; plane.classList.add('is-flying');
      if (window.oracleMusic && window.oracleMusic.whoosh) window.oracleMusic.whoosh();
    } else {
      postcard.classList.add('is-closing');
    }
    if (inBonus) {                                    // the bonus is gone too: see you tomorrow
      inBonus = false;
      stage.classList.remove('is-bonus');
      stage.classList.add('is-day-over');
    } else if (used() >= PER_DAY && !bonusUsed) {
      enterEgg();
    }
    renderLeft();
    const focusTo = stage.classList.contains('is-egg') ? eggBtn : magicBtn;
    if (postcard.contains(document.activeElement)) focusTo.focus({ preventScroll: true });
    if (fly) {
      setTimeout(() => postcard.classList.remove('is-sending'), 520);
      setTimeout(() => { plane.classList.remove('is-flying'); stage.classList.remove('is-sent'); sending = false; }, 2200);
    } else {
      setTimeout(() => { postcard.classList.remove('is-closing'); sending = false; }, 300);
    }
  };
  // iPhones only allow motion after a tap: ask while the first card is sent, so the shake is ready
  const askBeforeShake = () => { if (PHONE && COARSE && motionState === 'unknown' && used() < PER_DAY) askMotion(); };
  document.getElementById('pcSend').addEventListener('click', () => { askBeforeShake(); sendCard(true); });
  document.getElementById('pcClose').addEventListener('click', () => { askBeforeShake(); sendCard(false); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') sendCard(false); });

  /* ---------- the easter egg ---------- */
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const motionNeedsAsking = !!(window.DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === 'function');
  // 'unknown' until asked (iPhone), 'on' when listening, 'denied' or 'none' when the phone can't be used
  let motionState = window.DeviceMotionEvent ? 'unknown' : 'none', jolts = [], shakeHinted = false;
  const shakeWanted = () => PHONE && COARSE && motionState !== 'denied' && motionState !== 'none';
  // the second fortune is waiting for a shake: heading showing, no card, nothing running
  const shakeNext = () => shakeWanted() && used() > 0 && used() < PER_DAY && !busy && !sending
    && !stage.classList.contains('is-postcard') && !stage.classList.contains('is-egg');
  const eggShake = () => stage.classList.contains('is-egg') && !FROST;     // the desktop's secret is a shake
  const onMotion = (e) => {
    const egg = eggShake(), next = shakeNext();
    if ((!egg && !next) || busy) return;
    const a = e.acceleration;
    let m, dir;
    if (a && a.x != null) { m = Math.hypot(a.x || 0, a.y || 0, a.z || 0); dir = Math.sign(a.x) || 1; }
    else {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null) return;
      m = Math.abs(Math.hypot(g.x || 0, g.y || 0, g.z || 0) - 9.81); dir = Math.sign(g.x) || 1;
    }
    const now = performance.now();
    if (m > 13 && (!jolts.length || now - jolts[jolts.length - 1] > 130)) { jolts.push(now); kick(dir); }
    jolts = jolts.filter(t => now - t < 1600);
    if (jolts.length >= 3) { jolts = []; if (egg) startBonus(); else shakeReveal(); }   // three good jolts in quick succession
  };
  const listenMotion = () => { if (motionState !== 'on') { motionState = 'on'; window.addEventListener('devicemotion', onMotion); } };
  const askMotion = (then) => {
    if (!window.DeviceMotionEvent) { motionState = 'none'; renderLeft(); return; }
    if (!motionNeedsAsking) { listenMotion(); if (then) then(); return; }
    DeviceMotionEvent.requestPermission().then(state => {
      if (state === 'granted') listenMotion(); else motionState = 'denied';
      if (!busy && !stage.classList.contains('is-egg')) renderLeft();
      if (state === 'granted' && then) then();
    }).catch(() => { motionState = 'denied'; if (!busy) renderLeft(); });
  };
  if (PHONE && COARSE && window.DeviceMotionEvent && !motionNeedsAsking) listenMotion();
  const shakeReveal = () => { if (shakeNext()) reveal(null); };
  const enterEgg = () => {
    stage.classList.add('is-egg');
    if (FROST) {
      stage.classList.add('is-frost');
      subtitle.textContent = FROST_LINE;
      eggText.textContent = COARSE ? 'Wipe the glass with your finger' : 'Click and rub the frosty glass';
      eggBtn.setAttribute('aria-label', 'A secret: wipe the frost off the globe for a bonus fortune. Each tap of this button wipes a little more.');
      frost.cover();
      return;
    }
    subtitle.textContent = 'Psst… the snow is keeping a secret';
    eggText.textContent = !COARSE ? 'Click and drag the globe from side to side'
      : motionNeedsAsking ? 'Tap here, then shake your phone'
      : 'Shake your phone or drag the globe';
    eggBtn.setAttribute('aria-label', 'A secret: shake the globe for a bonus fortune. ' + eggText.textContent);
    if (COARSE && !motionNeedsAsking) listenMotion();
  };
  const exitEgg = () => {
    stage.classList.remove('is-egg', 'is-frost');
    subtitle.textContent = SUBTITLE;
  };
  const wobble = () => {
    globe.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(5deg)' },
      { transform: 'rotate(-3deg)' }, { transform: 'rotate(0)' }], { duration: 700, easing: 'ease-in-out' });
  };
  eggBtn.addEventListener('click', () => {
    if (FROST) { frost.wipeBand(); return; }                       // each tap wipes another stripe of frost
    if (COARSE) askMotion(() => { eggText.textContent = 'Now shake your phone!'; });
    wobble();
  });
  let startBonus = () => {};

  /* ---------- the phone's secret: Jack Frost frosts over the glass; wipe it clear for one more ---------- */
  const frost = (() => {
    if (!FROST) return null;
    const c = frostCanvas, x = c.getContext('2d');
    const G = 24;                          // a grid over the glass, to tell how much has been wiped
    let W = 0, R = 0, cells = null, inside = 0, cleared = 0, done = true, last = null, pid = null, moved = false, band = 0, soundAt = 0;
    const sizeUp = () => {
      const r = c.getBoundingClientRect();
      W = Math.round(r.width * Math.min(2, window.devicePixelRatio || 1)); R = W * .465;
      c.width = c.height = W;
    };
    const paint = () => {
      sizeUp(); if (!W) return;
      const cx = W / 2, cy = W / 2;
      x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, W);
      x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.clip();
      // thicker towards the rim, like breath-frost on a cold window, a little see-through in the middle
      const g = x.createRadialGradient(cx, cy * .92, R * .05, cx, cy, R);
      g.addColorStop(0, 'rgba(222,236,252,.74)'); g.addColorStop(.62, 'rgba(232,242,255,.85)'); g.addColorStop(1, 'rgba(250,253,255,.96)');
      x.fillStyle = g; x.fillRect(0, 0, W, W);
      for (let i = 0; i < 1600; i++) {             // icy grain
        const a = Math.random() * Math.PI * 2, rr = R * Math.sqrt(Math.random()), sz = W * (.002 + Math.random() * .004);
        x.fillStyle = `rgba(255,255,255,${(.2 + Math.random() * .45).toFixed(2)})`;
        x.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, sz, sz);
      }
      // feathery frost ferns creeping in from the rim: short, curling, many-branched
      x.lineCap = 'round';
      const fern = (px, py, ang, len, w, depth, curl) => {
        if (depth < 0 || len < W * .006) return;
        let ax = px, ay = py, a = ang;
        const segs = 4, sl = len / segs;
        x.strokeStyle = `rgba(255,255,255,${(.32 + depth * .12).toFixed(2)})`; x.lineWidth = w;
        x.beginPath(); x.moveTo(ax, ay);
        const pts = [];
        for (let k = 0; k < segs; k++) { a += curl; ax += Math.cos(a) * sl; ay += Math.sin(a) * sl; x.lineTo(ax, ay); pts.push([ax, ay, a]); }
        x.stroke();
        pts.forEach(([bx, by, ba], k) => {
          if (k === segs - 1) return;
          const l2 = len * (.5 - k * .1);
          fern(bx, by, ba + 1.05, l2, w * .65, depth - 1, curl * -.8);
          fern(bx, by, ba - 1.05, l2, w * .65, depth - 1, curl * -.8);
        });
      };
      for (let i = 0; i < 30; i++) {
        const a = i / 30 * Math.PI * 2 + Math.random() * .2, rim = R * (1.02 - Math.random() * .08);
        fern(cx + Math.cos(a) * rim, cy + Math.sin(a) * rim, a + Math.PI + (Math.random() - .5) * .9,
          R * (.16 + Math.random() * .16), W * .0045, 2, (Math.random() - .5) * .22);
      }
      // and tiny six-armed ice crystals dotted all over
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2, rr = R * Math.sqrt(Math.random()) * .92, sz = W * (.008 + Math.random() * .014);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr, rot = Math.random();
        x.strokeStyle = `rgba(255,255,255,${(.45 + Math.random() * .4).toFixed(2)})`; x.lineWidth = W * .0022;
        x.beginPath();
        for (let k = 0; k < 6; k++) { const q = rot + k * Math.PI / 3; x.moveTo(px, py); x.lineTo(px + Math.cos(q) * sz, py + Math.sin(q) * sz); }
        x.stroke();
      }
      x.restore();
      cells = new Uint8Array(G * G); inside = 0; cleared = 0;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        if (Math.hypot((i + .5) / G * W - cx, (j + .5) / G * W - cy) < R * .9) inside++; else cells[j * G + i] = 2;
      }
    };
    const brush = () => W * .115;
    const dab = (px, py) => {
      const r = brush(), g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.55, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
      const rc = r * .7, cs = W / G;
      for (let j = Math.max(0, Math.floor((py - rc) / cs)); j <= Math.min(G - 1, Math.floor((py + rc) / cs)); j++)
        for (let i = Math.max(0, Math.floor((px - rc) / cs)); i <= Math.min(G - 1, Math.floor((px + rc) / cs)); i++)
          if (!cells[j * G + i] && Math.hypot((i + .5) * cs - px, (j + .5) * cs - py) < rc) { cells[j * G + i] = 1; cleared++; }
    };
    const wipeTo = (p) => {
      if (done) return;
      const a = last || p, d = Math.hypot(p.x - a.x, p.y - a.y), n = Math.max(1, Math.ceil(d / (brush() * .3)));
      for (let k = 1; k <= n; k++) dab(a.x + (p.x - a.x) * k / n, a.y + (p.y - a.y) * k / n);
      last = p;
      const now = performance.now();
      if (d > 2 && now - soundAt > 110 && window.oracleMusic && window.oracleMusic.wipe) { soundAt = now; window.oracleMusic.wipe(); }
      if (cleared / inside > .58) melt();
    };
    const melt = () => {               // enough is clear: the rest melts away and the bonus begins
      done = true; pid = null;
      c.classList.add('is-melting');
      if (window.oracleMusic && window.oracleMusic.chime) window.oracleMusic.chime();
      startBonus();
      setTimeout(() => { c.classList.remove('is-melting'); x.clearRect(0, 0, W, W); }, 1000);
    };
    const toCanvas = (ev) => { const r = c.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * W }; };
    globe.addEventListener('pointerdown', ev => {
      if (done || busy || ev.button > 0 || !stage.classList.contains('is-frost')) return;
      pid = ev.pointerId; moved = false; last = null;
      globe.setPointerCapture(ev.pointerId);
      wipeTo(toCanvas(ev));
    });
    globe.addEventListener('pointermove', ev => {
      if (ev.pointerId !== pid || done) return;
      moved = true; wipeTo(toCanvas(ev));
    });
    const up = ev => { if (ev.pointerId === pid) { pid = null; last = null; if (moved) suppressClick = true; } };
    globe.addEventListener('pointerup', up);
    globe.addEventListener('pointercancel', up);
    window.addEventListener('resize', () => { if (!done && stage.classList.contains('is-frost')) paint(); });
    return {
      cover() {
        done = false; band = 0;
        c.classList.remove('is-melting');
        requestAnimationFrame(() => paint());
        if (window.oracleMusic && window.oracleMusic.frost) setTimeout(() => window.oracleMusic.frost(), stage.classList.contains('is-sent') ? 1500 : 200);
      },
      // the button's way (and the keyboard's): each press wipes one stripe across the glass
      wipeBand() {
        if (done || busy || !W) return;
        const rows = [.42, .6, .26, .76, .5, .34, .68, .18, .84];
        const y = W * (.035 + rows[band++ % rows.length] * .93), x0 = W * .1, x1 = W * .9, t0 = performance.now();
        last = { x: x0, y };
        const step = (now) => {
          const t = Math.min(1, (now - t0) / 380);
          wipeTo({ x: x0 + (x1 - x0) * t, y: y + Math.sin(t * Math.PI * 2) * W * .025 });
          if (t < 1 && !done) requestAnimationFrame(step); else last = null;
        };
        requestAnimationFrame(step);
      },
    };
  })();

  let lineTimer = 0;
  const showLine = (text) => {
    loadingLine.classList.remove('on');
    clearTimeout(lineTimer);
    lineTimer = setTimeout(() => {
      loadingLine.textContent = text;
      loadingLine.classList.add('on');
    }, loadingLine.textContent ? 380 : 0);
  };
  const hideLine = () => loadingLine.classList.remove('on');

  /* ---------- stars that sparkle (positions measured from the background art) ---------- */
  const STARS = [
    [1923,6,14],[418,10,10],[1636,14,5],[166,52,7],[303,73,38],[1625,118,43],[1839,140,8],[171,145,14],
    [449,188,25],[574,211,9],[1661,220,10],[1477,239,30],[1573,226,5],[150,344,9],[494,390,9],
  ];
  // the band the loading lines sit in, in art pixels (no stars fall in it in this art, kept as a guard)
  const inTextBand = (x, y) => x > 565 && x < 1435 && y < 160;
  const sparkleSvg = '<svg viewBox="-10 -10 20 20"><path d="M0-10C.9-2.2 2.2-.9 10 0 2.2.9.9 2.2 0 10-.9 2.2-2.2.9-10 0-2.2-.9-.9-2.2 0-10Z" fill="#FFF3C4"/></svg>';
  const sparkleLayer = document.getElementById('sparkles');
  // the phone's tall art (852 x 1846) has its own stars; CSS shows one set or the other
  const TALL_STARS = [
    [209,68,34],[133,213,32],[153,445,32],[625,121,32],[625,282,32],[805,70,32],[735,456,32],
    [60,39,6],[142,97,6],[297,158,6],[537,69,6],[680,41,6],[557,180,6],[519,232,6],[328,260,6],[60,314,6],
    [209,318,6],[437,375,6],[801,350,6],[624,540,6],[800,544,6],[86,546,6],[230,620,6],[278,508,6],[604,663,6],
  ];
  const star = (x, y, s, cls, size, bd) => {
    const t = (3.5 + Math.random() * 5).toFixed(2);
    const delay = (-Math.random() * 9).toFixed(2);
    return `<span class="sparkle ${cls}" style="--x:${x};--y:${y};--s:${size};--t:${t}s;--delay:${delay}s;--bd:${bd}s">${sparkleSvg}</span>`;
  };
  sparkleLayer.innerHTML =
    STARS.map(([x, y, s]) => star(x, y, s, 'wide' + (inTextBand(x, y) ? ' in-text' : ''), Math.max(14, s * 1.9),
      (Math.hypot(x - 1000, y - 300) / 2000 * 1.3).toFixed(2))).join('') +       // ripple outward from the globe
    TALL_STARS.map(([x, y, s]) => star(x, y, s, 'tall', Math.max(30, s * 1.9),
      (Math.hypot(x - 426, y - 1300) / 1300 * 1.3).toFixed(2))).join('');

  /* ---------- flake art: soft puffs, six-armed crystals and tiny glints ---------- */
  const makeSprite = (paint) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    paint(c.getContext('2d')); return c;
  };
  const SOFT = makeSprite(s => {
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.32, 'rgba(255,255,255,.92)');
    g.addColorStop(.6, 'rgba(240,246,255,.38)');
    g.addColorStop(1, 'rgba(230,238,255,0)');
    s.fillStyle = g; s.fillRect(0, 0, 64, 64);
  });
  const CRYSTAL = makeSprite(s => {
    s.translate(32, 32);
    s.strokeStyle = '#fff'; s.lineCap = 'round';
    s.shadowColor = 'rgba(255,255,255,.9)'; s.shadowBlur = 4;
    for (let k = 0; k < 6; k++) {
      s.save(); s.rotate(k * Math.PI / 3);
      s.lineWidth = 3.2; s.beginPath(); s.moveTo(0, 0); s.lineTo(0, -26); s.stroke();
      s.lineWidth = 2.2;
      for (const [y, l] of [[-12, 8], [-19, 6]]) {
        s.beginPath(); s.moveTo(0, y); s.lineTo(-l, y - l * .8); s.moveTo(0, y); s.lineTo(l, y - l * .8); s.stroke();
      }
      s.restore();
    }
    s.fillStyle = '#fff'; s.beginPath(); s.arc(0, 0, 4, 0, Math.PI * 2); s.fill();
  });
  const GLINT = makeSprite(s => {
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 14);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,250,230,.8)'); g.addColorStop(1, 'rgba(255,250,230,0)');
    s.fillStyle = g; s.fillRect(0, 0, 64, 64);
    s.fillStyle = 'rgba(255,255,255,.75)';
    s.fillRect(31, 6, 2, 52); s.fillRect(6, 31, 52, 2);
  });

  /* ---------- canvas sizing ---------- */
  let S = 0, dpr = 1;
  const fit = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    S = canvas.clientWidth;
    canvas.width = Math.round(S * dpr);
    canvas.height = Math.round(S * dpr);
  };
  const sizeObserver = new ResizeObserver(fit);
  sizeObserver.observe(canvas);

  /* ---------- helpers ---------- */
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - (1 - t) ** 3;
  const smooth = t => t * t * (3 - 2 * t);
  const R = 0.9;      // flakes stay inside this fraction of the glass radius
  const FLOOR = 0.72; // ...and above the snow bank at the bottom of the glass

  const spawn = () => {
    // positions are normalised: centre of the sphere is 0,0 and its edge is 1
    let x, y;
    do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; } while (x * x + y * y > R * R || y > FLOOR);
    const roll = Math.random();
    const kind = roll < .09 ? CRYSTAL : roll < .22 ? GLINT : SOFT;
    const z = Math.random();                       // depth: 0 far, 1 near the glass
    const size = kind === CRYSTAL ? .011 + z * .012
               : kind === GLINT ? .009 + Math.random() * .006
               : .006 + z * z * .02;
    return {
      x, y, z, kind, size,
      vx: (Math.random() - .5) * .4,
      vy: (Math.random() - .5) * .4,
      alpha: kind === SOFT ? .45 + z * .5 : kind === CRYSTAL ? .55 + z * .35 : .7 + Math.random() * .3,
      rot: Math.random() * Math.PI, spin: (Math.random() - .5) * 3,
      seed: Math.random() * 1000,
      life: 0, fade: 1, landed: false,
    };
  };

  /* ---------- state ---------- */
  let busy = false, start = 0, last = 0, phase = 0, prevAngle = 0, prevOmega = 0;
  let flakes = [];
  const timers = [];
  const at = (sec, fn) => timers.push(setTimeout(fn, sec * 1000));

  const swayAmplitude = (e) => {
    if (reduceMotion.matches) return 0;
    if (e < RAMP_IN) return SWAY_MAX * easeOut(e / RAMP_IN);
    if (e < SHAKE_END) return SWAY_MAX;
    if (e < STILL_AT) return SWAY_MAX * (1 - smooth((e - SHAKE_END) / (STILL_AT - SHAKE_END)));
    return 0;
  };

  /* ---------- snow physics, shared by the reveal and by dragging ----------
     I: how stirred the water is (0..1); swirlDir: which way it spins;
     lagX/lagY: the glass's acceleration, which the water lags behind */
  // amount: how much snow is stirred up (0..1); fall: how fast it sinks once the shaking stops
  const stepFlakes = (dt, now, I, shaking, swirlDir, lagX, lagY, amount = I, fall = 1.1) => {
    if (shaking) {
      const target = Math.round(60 + (MAX_FLAKES - 60) * amount);
      while (flakes.length < target) flakes.push(spawn());
    }
    const speed = .55 + 1.1 * I;
    const swirl = 1.4 * I * swirlDir;
    const drag = Math.exp(-1.6 * dt);
    const gravity = shaking ? .12 : fall;

    for (const f of flakes) {
      f.life += dt;
      f.rot += f.spin * dt * (.3 + I);
      if (f.landed) { f.fade -= dt * 1.4; continue; }
      const depth = .7 + .6 * f.z;                       // near flakes move a touch faster
      f.vx -= lagX * dt;
      f.vy -= lagY * dt;
      f.vx += -f.y * swirl * dt;                           // swirl around the centre
      f.vy += f.x * swirl * dt;
      f.vx += Math.sin(now * 1.3 + f.seed) * .5 * I * dt;  // turbulence
      f.vy += (gravity * (f.kind === GLINT ? .6 : 1) + Math.cos(now * 1.1 + f.seed) * .35 * I) * dt;
      f.vx *= drag; f.vy *= drag;
      f.x += f.vx * speed * depth * dt;
      f.y += f.vy * speed * depth * dt;

      const d = Math.hypot(f.x, f.y);
      if (d > R) {
        const nx = f.x / d, ny = f.y / d;
        f.x = nx * R; f.y = ny * R;
        const vn = f.vx * nx + f.vy * ny;
        if (vn > 0) { f.vx -= 1.6 * vn * nx; f.vy -= 1.6 * vn * ny; }
        if (shaking) {
          // flakes resting at the bottom get swept back up into the swirl
          if (ny > .6 && Math.hypot(f.vx, f.vy) < .15 && Math.random() < .04 + .3 * I) Object.assign(f, spawn());
        } else if (ny > .25) {
          f.landed = true;  // settling: it lands in the drift and melts away
        }
      }
      if (f.y > FLOOR) {
        f.y = FLOOR;
        if (f.vy > 0) f.vy *= -.3;
        if (shaking) { if (Math.random() < .04 + .3 * I) Object.assign(f, spawn()); }
        else f.landed = true;
      }
    }
  };

  const frame = (nowMs) => {
    const now = nowMs / 1000;
    const dt = Math.min(.05, last ? now - last : .016);
    last = now;
    const e = now - start;

    // the globe rocks left and right, pivoting at its base
    const amp = swayAmplitude(e);
    phase += (2 * Math.PI * dt) / SWAY_PERIOD;
    const angle = amp * Math.sin(phase);
    const shift = angle * (S / 600);  // the base barely shifts; the dome does the swinging
    globe.style.transform = amp ? `translateX(${shift.toFixed(2)}px) rotate(${angle.toFixed(3)}deg)` : '';
    const omega = (angle - prevAngle) * Math.PI / 180 / dt;
    const alphaAcc = (omega - prevOmega) / dt;
    prevAngle = angle; prevOmega = omega;

    // snow: builds while shaking, then settles to the bottom and melts away
    const shaking = e < SHAKE_END;
    const cap = reduceMotion.matches ? .45 : 1;
    const I = shaking ? cap * smooth(clamp01(e / SHAKE_END)) : cap * (1 - smooth(clamp01((e - SHAKE_END) / 1.2)));
    stepFlakes(dt, now, I, shaking, Math.sign(omega || 1), alphaAcc * .03, 0);
    // after the snow has mostly settled, melt whatever is still drifting
    if (e > STILL_AT + .4) for (const f of flakes) f.fade -= dt * 1.2;
    flakes = flakes.filter(f => f.fade > 0);

    draw(I, now);
    if (busy) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, canvas.width, canvas.height); globe.style.transform = ''; }
  };

  const draw = (I, now) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    const c = S / 2;
    if (I > .01) {
      const haze = ctx.createRadialGradient(c, c * 1.1, 0, c, c, c);
      haze.addColorStop(0, `rgba(255,255,255,${(.03 * I).toFixed(3)})`);
      haze.addColorStop(1, `rgba(235,240,255,${(.16 * I).toFixed(3)})`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, S, S);
    }
    for (const f of flakes) {
      const px = c + f.x * c, py = c + f.y * c;
      const r = f.size * S * (1 + .3 * I);
      let a = f.alpha * clamp01(f.life / .6) * clamp01(f.fade);
      if (f.kind === GLINT) a *= .45 + .55 * Math.abs(Math.sin(now * 3 + f.seed)); // glints twinkle
      ctx.globalAlpha = a;
      if (f.kind === CRYSTAL) {
        ctx.setTransform(dpr, 0, 0, dpr, px * dpr, py * dpr);
        ctx.rotate(f.rot);
        ctx.drawImage(CRYSTAL, -r, -r, r * 2, r * 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } else {
        ctx.drawImage(f.kind, px - r, py - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
  };

  /* ---------- drag version: pick the globe up and shake it yourself ---------- */
  const DRAG = stage.dataset.mode === 'drag';
  const globeWrap = globe.closest('.globe-wrap');
  let held = null, suppressClick = false, freeRunning = false, freeLast = 0;
  const pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  let tilt = 0, stir = 0, prevTilt = 0, tiltVel = 0, density = 0;

  const freeFrame = (nowMs) => {
    if (busy) { freeRunning = false; stage.classList.remove('is-stirring'); return; }            // a reveal took over
    const now = nowMs / 1000;
    const dt = Math.min(.05, freeLast ? now - freeLast : .016);
    freeLast = now;
    const W = globeWrap.clientWidth || 300;
    const px = pos.x, py = pos.y, pvx = vel.x, pvy = vel.y;

    if (held) {
      // follow the pointer, within reach of the table
      // it stays on its spot in the snow: only a short slide left and right,
      // easing to a stop at the ends of its reach
      const reach = W * .02;
      const tx = reach * Math.tanh(held.dx / reach);
      pos.x += (tx - pos.x) * Math.min(1, dt * 28);
      pos.y = 0;
    } else {
      // let go: it springs back to its spot and wobbles to a stop
      const k = 90, c = 9;
      vel.x += (-k * pos.x - c * vel.x) * dt; vel.y = 0;
      pos.x += vel.x * dt; pos.y = 0;
    }
    const nvx = (pos.x - px) / dt, nvy = (pos.y - py) / dt;
    const ax = (nvx - pvx) / dt, ay = (nvy - pvy) / dt;
    vel.x = nvx; vel.y = nvy;

    // the glass leans into the motion
    // the dome swings from the base: the pointer leans it over, and on release it
    // rocks back upright like a weighted globe, so the top moves far more than the base
    const lean = held ? 10 * Math.tanh(held.dx / (W * .45)) + clamp(vel.x / W * 2, -3, 3) : 0;
    const tk = held ? 260 : 140, tc = held ? 30 : 7;
    tiltVel += (tk * (lean - tilt) - tc * tiltVel) * dt;
    tilt += tiltVel * dt;
    const omega = (tilt - prevTilt) / dt; prevTilt = tilt;
    // the top of the dome is about 1.2 globe-widths above the pivot
    const alphaT = (omega - (freeFrame.prevOmega || 0)) / dt; freeFrame.prevOmega = omega;
    const domeAcc = alphaT * Math.PI / 180 * W * 1.2;
    globe.style.transform = `translateX(${pos.x.toFixed(1)}px) rotate(${tilt.toFixed(2)}deg)`;

    // shaking stirs the water; stillness lets it settle
    const jolt = Math.hypot(ax + domeAcc * .5, ay) / W;
    stir = clamp01(stir * Math.exp(-.9 * dt) + jolt * dt * .03);
    const shaking = stir > .08;
    // like a real globe, the snow builds up the longer you keep shaking,
    // and stays thick for a moment before it starts to drift down
    if (shaking) density = clamp01(density + (.12 + stir) * dt * .45);
    else density *= Math.exp(-.35 * dt);
    stepFlakes(dt, now, Math.max(stir, density * .6), shaking, Math.sign(omega || vel.x || 1),
      clamp((ax + domeAcc * .5) / W, -60, 60) * .06, clamp(ay / W, -60, 60) * .06, density, .45);
    flakes = flakes.filter(f => f.fade > 0);
    draw(Math.max(stir, density * .5), now);
    if (window.oracleMusic && window.oracleMusic.snowLive) window.oracleMusic.snowLive(stir, clamp(pos.x / W, -1, 1));
    // the easter egg: a proper shake (the snow piles up) wakes the bonus fortune
    if (density > EGG_SHAKE && (eggShake() || shakeNext())) {
      freeRunning = false; freeLast = 0;
      if (eggShake()) startBonus(); else shakeReveal();
      return;
    }

    const resting = !held && Math.abs(pos.x) < .3 && Math.hypot(vel.x, vel.y) < 2 && Math.abs(tilt) < .05 && Math.abs(tiltVel) < .5;
    if (resting && !flakes.length && stir < .02) {
      freeRunning = false; freeLast = 0;
      pos.x = pos.y = vel.x = vel.y = tilt = prevTilt = tiltVel = stir = density = 0; freeFrame.prevOmega = 0;
      globe.style.transform = '';
      stage.classList.remove('is-stirring');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (window.oracleMusic && window.oracleMusic.snowLive) window.oracleMusic.snowLive(0, 0);
      return;
    }
    requestAnimationFrame(freeFrame);
  };
  const EGG_SHAKE = .3;   // how much snow a shake must stir up to count
  const runFree = () => { if (!freeRunning) { freeRunning = true; freeLast = 0; stage.classList.add('is-stirring'); requestAnimationFrame(freeFrame); } };
  // every jolt of the phone answers straight away: the globe rocks, the snow swirls up, a tiny buzz
  const kick = (dir) => {
    if (busy) return;
    tiltVel += dir * 140;
    stir = clamp01(stir + .2);
    density = clamp01(density + .07);
    runFree();
    if (navigator.vibrate) { try { navigator.vibrate(18); } catch (e) {} }
  };

  // the drag version can always be picked up; the tap version only for the easter egg
  {
    globe.addEventListener('pointerdown', ev => {
      if (busy || ev.button > 0 || !(DRAG || eggShake() || shakeNext())) return;
      held = { id: ev.pointerId, sx: ev.clientX - pos.x, sy: ev.clientY - pos.y, ox: ev.clientX, oy: ev.clientY, dx: pos.x, dy: pos.y, moved: false };
      globe.setPointerCapture(ev.pointerId);
      stage.classList.add('is-holding');
      runFree();
    });
    globe.addEventListener('pointermove', ev => {
      if (!held || ev.pointerId !== held.id) return;
      held.dx = ev.clientX - held.sx; held.dy = ev.clientY - held.sy;
      if (Math.hypot(ev.clientX - held.ox, ev.clientY - held.oy) > 6) held.moved = true;
    });
    const letGo = ev => {
      if (!held || ev.pointerId !== held.id) return;
      suppressClick = held.moved;                 // a drag is not a tap
      held = null;
      stage.classList.remove('is-holding');
    };
    globe.addEventListener('pointerup', letGo);
    globe.addEventListener('pointercancel', letGo);
  }

  /* ---------- run the reveal ---------- */
  const reveal = (ev, bonus = false) => {
    if (ev && ev.currentTarget === globe && suppressClick) { suppressClick = false; return; }
    if (busy || sending) return;
    if (!bonus) {
      if (stage.classList.contains('is-egg')) { if (!FROST) wobble(); return; }    // a tap is not a shake (nor a wipe)
      if (ev && shakeNext()) { wobble(); return; }                       // on a phone, the globe wants a shake
      if (inBonus) { sendCard(false); return; }
      if (!renderLeft()) {
        // a card still showing: tapping the globe sends it on its way
        if (stage.classList.contains('is-postcard')) { sendCard(false); return; }
        magicBtn.classList.remove('nudge'); void magicBtn.offsetWidth; magicBtn.classList.add('nudge');   // a little shake of the head
        return;
      }
    }
    let fortuneNo;
    if (bonus) {
      fortuneNo = bonusFortune();
      bonusUsed = true; inBonus = true; saveDay();
      // swap the heading back only once it has faded out, so 'More magic tomorrow' never flashes up
      setTimeout(exitEgg, 900);
      stage.classList.add('is-bonus');
    } else {
      fortuneNo = visitFortunes[used() % visitFortunes.length];
      spend();
    }
    busy = true;
    held = null; pos.x = pos.y = vel.x = vel.y = tilt = prevTilt = tiltVel = stir = density = 0; freeFrame.prevOmega = 0;
    stage.classList.remove('is-holding', 'is-stirring');
    if (window.oracleMusic && window.oracleMusic.snowLive) window.oracleMusic.snowLive(0, 0);
    timers.splice(0).forEach(clearTimeout);
    flakes = []; phase = 0; prevAngle = 0; prevOmega = 0; last = 0;
    start = performance.now() / 1000;

    liftPostcard();
    stage.classList.remove('is-leaving', 'is-sparkling');
    stage.classList.add('is-loading', 'is-busy');
    if (window.oracleMusic) {
      window.oracleMusic.jingle();
      window.oracleMusic.snow({ period: SWAY_PERIOD, rampIn: RAMP_IN, shakeEnd: SHAKE_END, stillAt: STILL_AT });
    }
    magicBtn.disabled = true;
    globe.setAttribute('aria-disabled', 'true');

    // just two lines, each long enough to read
    const [first, second] = pickTwo();
    at(.35, () => showLine(first));
    at(SHAKE_END - .6, () => showLine(second));
    at(1.3, () => stage.classList.add('is-hovering'));
    at(HANDS_LEAVE, () => { stage.classList.remove('is-hovering'); stage.classList.add('is-leaving'); });
    at(HANDS_LEAVE + .3, () => stage.classList.add('is-sparkling'));
    at(DONE + 1.6, () => stage.classList.remove('is-sparkling'));
    at(COPY_OUT, hideLine);
    // the scene appears behind the thickest snow, then clears into view as it settles
    at(SHAKE_END - 1.2, () => showFortune(fortuneNo, true));
    // the fortune arrives once the scene has cleared
    at(DONE - .3, () => dropPostcard(fortuneNo));
    at(DONE, () => {
      stage.classList.remove('is-loading', 'is-leaving', 'is-busy');
      loadingLine.textContent = '';
      magicBtn.disabled = false;
      globe.removeAttribute('aria-disabled');
      busy = false;
      renderLeft();
      // the fortune reveal will hook in here
    });

    requestAnimationFrame(frame);
  };

  startBonus = () => { if (!busy && !bonusUsed) reveal(null, true); };
  renderLeft();
  // back later the same day with both fortunes used: the secret shake if it's still unused, else see you tomorrow
  if (used() >= PER_DAY) { if (bonusUsed) stage.classList.add('is-day-over'); else enterEgg(); }
  magicBtn.addEventListener('animationend', () => magicBtn.classList.remove('nudge'));
  globe.addEventListener('click', reveal);
  magicBtn.addEventListener('click', ev => {
    if (shakeNext()) {
      // first tap: (ask if needed and) nudge towards shaking; a second tap is the backup and just reveals
      if (!shakeHinted) {
        shakeHinted = true;
        const nudge = () => { magicBtn.textContent = 'Now shake your phone!'; shakeHinted = true; };
        if (motionState === 'on') nudge(); else askMotion(nudge);
        wobble();
        return;
      }
      reveal(null);
      return;
    }
    reveal(ev);
  });
}

// In windows wider than the art, the stage overflows top and bottom; shrink the postcard to match
(function fitPostcard() {
  const stage = document.getElementById('stage');
  const fit = () => {
    const vis = Math.min(1, window.innerHeight / stage.getBoundingClientRect().height);
    stage.style.setProperty('--vis', vis.toFixed(3));
  };
  fit(); window.addEventListener('resize', fit);
})();
