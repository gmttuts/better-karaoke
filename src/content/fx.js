'use strict';

// Hạt bay: little things that fly off the words as they are sung (petals,
// feathers, hearts, snow, sparks…), after anime karaoke and Japanese /
// Chinese lyric videos. A look picks one with `particles` and how many with
// `fxAmount`; the renderer calls spawn() for each letter (or word) the voice
// reaches. Particles live in their own layer, so they outlast the line.
BYL.particles = (() => {
  // Shapes drawn in a 24×24 box, filled with the particle's colour.
  const PATHS = {
    heart: 'M12 21.2s-7.6-4.7-9.7-9.3C.8 8.4 2.9 4.4 6.6 4.4c2.1 0 3.7 1.2 5.4 3.1 1.7-1.9 3.3-3.1 5.4-3.1 3.7 0 5.8 4 4.3 7.5-2.1 4.6-9.7 9.3-9.7 9.3z',
    petal: 'M12 1.5c4.6 3.4 7.4 9.2 4.4 15.6-.9 1.9-2.6 3.2-4.4 3.2s-3.5-1.3-4.4-3.2C4.6 10.7 7.4 4.9 12 1.5zm0 18.8.9 2.2h-1.8z',
    feather: 'M12.6 1c4.2 2.8 6.4 8 5.2 12.9-.8 3.2-3 5.8-5.3 7.4l.2 2.7h-1.4l.1-2.8C9 19.6 7.1 17 6.4 13.9 5.3 8.9 8.2 3.6 12.6 1z',
    note: 'M9.5 2.5 20 .5v13.8a3.4 3.4 0 1 1-2-3.1V5.4l-6.5 1.3v10.6a3.4 3.4 0 1 1-2-3.1z',
    star: 'M12 0c.8 6.4 4.8 10.6 12 12-7.2 1.4-11.2 5.6-12 12-.8-6.4-4.8-10.6-12-12C7.2 10.6 11.2 6.4 12 0z',
    flake: 'M11 0h2v24h-2zM1.6 5.3l1-1.7 19.8 14.9-1 1.7zm0 13.4L21.4 3.6l1 1.7L2.6 20.4z',
  };
  const CAP = 90; // particles alive at once, per renderer
  const rnd = (a, b) => a + Math.random() * (b - a);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const side = () => (Math.random() < 0.5 ? -1 : 1);
  const SUNG = ['var(--sung)', 'var(--sung2)'];

  // One entry per kind: n particles per letter (a word gets about 2.5 times
  // as many), where on the letter they start (fraction of its box), their
  // size and life, their path (dx/dy/r, em and deg) and m, the motions laid
  // on top of each other: go (the path, one smooth curve), sway (side to
  // side: swings, em), spin / spin3 / wob (turn), and how it fades. Each is
  // its own animation on its own property, so nothing stops halfway.
  const KINDS = {
    petal: { n: 0.9, at: [0.5, 0.55], size: [0.45, 0.7], d: [1.8, 2.6], m: ['go:cubic-bezier(.3,.1,.6,.9)', 'sway:2:.35', 'spin3', 'fade'], path: 'petal', c: () => any(['#ffd1e1', '#ffb3cc', '#ffc2d6', '#ffe1ea', '#ff9fc0']),
      v: () => ({ dx: rnd(0.6, 2.2) * side(), dy: rnd(1.3, 2.6), r: rnd(200, 560) * side() }) },
    feather: { n: 0.3, at: [0.5, 0.4], size: [0.4, 0.6], d: [2.6, 3.4], m: ['go:linear', 'sway:3:.55', 'wob:3:24', 'fade'], path: 'feather', c: () => any(['#dfe8ff', '#ffe3ef', '#fff1d6', 'var(--sung)']),
      v: () => ({ dx: rnd(-0.4, 0.4), dy: rnd(1.6, 2.4), r: 0 }) },
    heart: { n: 0.6, at: [0.5, 0.15], size: [0.35, 0.6], d: [1.6, 2.2], m: ['go:cubic-bezier(.25,.7,.45,1)', 'sway:3:.2', 'wob:3:14', 'popin'], path: 'heart', c: () => any(['var(--sung)', '#ff5c8a', '#ff8fb1', '#ff3d6e']),
      v: () => ({ dx: rnd(-0.7, 0.7), dy: -rnd(1.3, 2.3), r: rnd(-25, 25) }) },
    bubble: { n: 0.5, at: [0.5, 0.5], size: [0.25, 0.55], d: [1.6, 2.4], m: ['go:cubic-bezier(.3,.6,.5,1)', 'sway:3:.18', 'bubble'], cls: 'bubble', c: () => '#fff',
      v: () => ({ dx: rnd(0.15, 0.35) * side(), dy: -rnd(1.2, 2.2), r: 0 }) },
    snow: { n: 1, at: [0.5, 0], size: [0.07, 0.17], d: [2, 3.2], m: ['go:linear', 'sway:2:.25', 'spin', 'fade'], cls: 'dot', c: () => '#ffffff', alt: { p: 0.3, path: 'flake', size: [0.22, 0.34] },
      v: () => ({ dx: rnd(0.2, 0.6) * side(), dy: rnd(1.2, 2.2), r: rnd(90, 240) * side() }) },
    ember: { n: 0.8, at: [0.5, 0.5], size: [0.08, 0.15], d: [1.6, 2.6], m: ['go:cubic-bezier(.3,.6,.5,1)', 'sway:2:.35', 'flicker'], cls: 'glow', c: () => any(SUNG),
      v: () => ({ dx: rnd(-1, 1), dy: -rnd(0.9, 2), r: 0 }) },
    confetti: { n: 0.9, at: [0.5, 0.1], size: [0.3, 0.42], d: [1.4, 2], m: ['go:cubic-bezier(.35,.1,.7,.8)', 'hop', 'spin3', 'fadelate'], cls: 'paper', c: () => any([...SUNG, '#4dd6ff', '#ff5c9a', '#ffe14d', '#7dff9a']),
      v: () => ({ dx: rnd(0.6, 1.6) * side(), dy: rnd(0.9, 1.8), up: -rnd(0.6, 1.2), r: rnd(360, 900) * side() }) },
    note: { n: 0.45, at: [0.5, 0.1], size: [0.4, 0.6], d: [1.6, 2.3], m: ['go:cubic-bezier(.25,.7,.45,1)', 'sway:2:.28', 'wob:2:18', 'popin'], path: 'note', c: () => any(SUNG),
      v: () => ({ dx: rnd(0.5, 1.3) * side(), dy: -rnd(1, 1.8), r: rnd(-30, 30) }) },
    stardust: { n: 1.2, at: [0.5, 0.6], size: [0.22, 0.4], d: [0.8, 1.3], m: ['go:cubic-bezier(.3,.6,.4,1)', 'spin', 'shrink'], path: 'star', cls: 'shine', c: () => any([...SUNG, '#ffffff']),
      v: () => ({ dx: rnd(-0.3, 0.9), dy: rnd(0.35, 1), r: rnd(90, 270) * side() }) },
    firework: { n: 0, at: [0.5, 0.2], size: [0.12, 0.16], d: [1, 1.4], m: ['go:cubic-bezier(.1,.7,.3,1)', 'grav', 'fadelate'], cls: 'glow', c: () => any(SUNG), v: () => ({}) },
    dust: { n: 1.5, at: [0.5, 0.55], size: [0.05, 0.11], d: [1, 1.6], m: ['go:cubic-bezier(.5,0,.8,.6)', 'fade'], cls: 'dot', c: () => 'var(--sung)',
      v: () => ({ dx: rnd(1, 3), dy: rnd(-0.9, 0.2), r: 0 }) },
  };
  // Trộn ngẫu nhiên: each letter throws a different kind (not the fireworks,
  // which only go off at a word's end).
  const MIXED = Object.keys(KINDS).filter((k) => k !== 'firework');
  const KEYS = ['none', ...Object.keys(KINDS), 'mix'];
  // Labels go through L() where they are shown.
  const NAMES = [
    ['petal', 'Hoa anh đào'], ['feather', 'Lông vũ'], ['heart', 'Trái tim'], ['bubble', 'Bong bóng'], ['snow', 'Tuyết'], ['ember', 'Đom đóm'],
    ['confetti', 'Pháo giấy'], ['note', 'Nốt nhạc'], ['stardust', 'Sao rơi'], ['firework', 'Pháo hoa'], ['dust', 'Tan theo gió'],
    ['mix', '🎲 Trộn ngẫu nhiên'],
  ];

  // A value of [lo, hi]: its middle, more or less of the range by how random
  // (rand 0: always the middle, 0.5: as designed, 1: twice as wide).
  const pickIn = ([lo, hi], rand) => Math.max((lo + hi) / 2 * 0.25, (lo + hi) / 2 + rnd(-1, 1) * ((hi - lo) / 2) * rand * 2);

  function shape(doc, kind, k, size = 1, rand = 0.5) {
    const p = doc.createElement('span');
    const alt = k.alt && Math.random() < k.alt.p ? k.alt : null;
    const path = alt ? alt.path : k.path;
    p.className = 'pt' + (k.cls && !path ? ' ' + k.cls : '') + (k.cls === 'shine' ? ' shine' : '');
    if (path) {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      const d = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      d.setAttribute('d', PATHS[path]);
      svg.append(d);
      p.append(svg);
    }
    p.style.fontSize = (pickIn(alt ? alt.size : k.size, rand) * size).toFixed(3) + 'em';
    return p;
  }

  // Which way each kind goes by itself (deg, 0 = right, 90 = down); the
  // fireworks burst every way. Hướng bay turns that path to another way.
  const NATURAL = { petal: 90, feather: 90, heart: -90, bubble: -90, snow: 90, ember: -90, confetti: 90, note: -90, stardust: 90, firework: null, dust: 0 };
  const DIRS = { down: 90, downRight: 45, right: 0, upRight: -45, up: -90, upLeft: -135, left: 180, downLeft: 135 };
  // Labels go through L() where they are shown.
  const DIR_NAMES = [
    ['auto', 'Tự nhiên'], ['down', '↓ Rơi xuống'], ['downRight', '↘ Chéo sang phải'], ['right', '→ Sang phải'], ['upRight', '↗ Chéo lên phải'],
    ['up', '↑ Bay lên'], ['upLeft', '↖ Chéo lên trái'], ['left', '← Sang trái'], ['downLeft', '↙ Chéo sang trái'], ['spread', '✳ Mọi hướng'],
  ];
  // spread: Độ toả, how wide (deg) the particles fan out round their way.
  const turnFor = (kind, dir, spread = 24) => {
    const nat = NATURAL[kind];
    if (nat == null) return 0;
    if (dir === 'spread') return rnd(0, 360);
    const fan = rnd(-0.5, 0.5) * spread;
    // Tự nhiên keeps each kind's own fan; a wider Độ toả opens it up.
    if (!dir || dir === 'auto' || DIRS[dir] === undefined) return spread > 24 ? fan : 0;
    return DIRS[dir] - nat + fan;
  };

  // One particle at (x, y) px in the layer. Its path is in em of the lyrics,
  // carried as --dx/--dy in the particle's own em: scale by its size. turn:
  // the whole path turned (deg) by a holder round it, the shape turned back
  // so hearts and notes stay upright. slow: its life, times.
  function one(layer, kind, x, y, vars, turn = 0, slow = 1, size = 1, rand = 0.5) {
    const k = KINDS[kind];
    const doc = layer.ownerDocument;
    const box = doc.createElement('span');
    box.className = 'pto';
    box.style.left = x.toFixed(1) + 'px';
    box.style.top = y.toFixed(1) + 'px';
    if (turn) box.style.transform = `rotate(${turn.toFixed(0)}deg)`;
    const p = shape(doc, kind, k, size, rand);
    if (turn && p.firstChild) p.firstChild.style.transform = `rotate(${(-turn).toFixed(0)}deg)`;
    const fs = parseFloat(p.style.fontSize);
    const v = vars || k.v();
    const s = p.style;
    s.setProperty('--c', k.c());
    for (const n of ['dx', 'dy', 'up']) if (v[n] !== undefined) s.setProperty('--' + n, (v[n] / fs).toFixed(2) + 'em');
    s.setProperty('--r', (v.r || 0).toFixed(0) + 'deg');
    const d = pickIn(k.d, rand) * slow;
    const list = [];
    const phase = Math.random(); // sway and wob swing together, like a pendulum
    for (const m of k.m) {
      const [name, a, b] = m.split(':');
      if (name === 'go') list.push(`byl-go ${d.toFixed(2)}s ${a} both`);
      else if (name === 'sway' || name === 'wob') {
        // n swings over its life, starting from the middle of one.
        const n = Number(a);
        const per = d / n;
        if (name === 'sway') s.setProperty('--sw', ((Number(b) * (1 + rnd(-0.5, 0.5) * rand) * (vars?.scale || 1)) / fs).toFixed(2) + 'em');
        else s.setProperty('--w', (Number(b) * (0.6 + Math.random() * 0.8)).toFixed(0) + 'deg');
        list.push(`byl-${name} ${per.toFixed(2)}s ease-in-out ${(-per / 2 - phase * per).toFixed(2)}s ${n + 1} alternate both`);
      } else list.push(`byl-${name} ${d.toFixed(2)}s linear both`);
    }
    s.animation = list.join(', ');
    p.addEventListener('animationend', (e) => e.animationName === 'byl-go' && box.remove());
    box.append(p);
    layer.append(box);
    return p;
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // A letter (or word: o.word) the voice just reached. o.end: it closes a
  // word (the fireworks go off there). o.amount: how many, o.dist: how far
  // (both percent), o.dir: Hướng bay, o.size: Cỡ hạt (percent), o.spread:
  // Độ toả (deg), o.rand: Ngẫu nhiên (percent).
  function spawn(R, span, kind, o = {}) {
    if (kind === 'mix') kind = any(MIXED);
    const k = KINDS[kind];
    if (!k || still.matches || !R.fx || !span.isConnected) return;
    // Near the cap they thin out instead of stopping all at once. A burst
    // (a line coming apart, o.burst) is short: it may go past the cap a bit.
    const cap = o.burst ? CAP * 2 : CAP;
    const busy = () => !o.burst && Math.random() < (R.fx.childElementCount / CAP) ** 2;
    if (R.fx.childElementCount >= cap) return;
    const h = R.host.getBoundingClientRect();
    const b = span.getBoundingClientRect();
    if (!b.width) return;
    const em = parseFloat(getComputedStyle(span).fontSize) || 16;
    const x0 = b.left - h.left;
    const y0 = b.top - h.top;
    const far = Math.max(0.3, Math.min(4, (o.dist ?? 100) / 100));
    const scale = (em / (parseFloat(getComputedStyle(R.host).fontSize) || em)) * far;
    const slow = Math.sqrt(far);
    const f = (o.amount ?? 100) / 100;
    const size = Math.max(0.3, Math.min(3, (o.size ?? 100) / 100));
    const rand = Math.max(0, Math.min(1, (o.rand ?? 50) / 100));
    if (kind === 'firework') {
      // At the end of a line, and now and then at the end of a word.
      if (!o.lineEnd && !(o.end && Math.random() < 0.25)) return;
      const n = Math.round(9 * Math.min(1.6, Math.max(0.5, f)));
      const x = x0 + b.width * 0.5;
      const y = y0 + b.height * 0.15;
      const r = rnd(0.9, 1.3) * scale;
      const turn = Math.random();
      for (let i = 0; i < n; i++) {
        const a = ((i + turn) / n) * Math.PI * 2;
        one(R.fx, kind, x, y, { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.9, r: 0 }, 0, slow, size, rand);
      }
      return;
    }
    // o.count: just so many (on average), whatever the kind's own rate.
    let n = o.count ?? k.n * f * (o.word ? 2.5 : 1);
    while (n > 0) {
      if ((n >= 1 || Math.random() < n) && !busy()) {
        const x = x0 + b.width * (o.word ? Math.random() : k.at[0] + rnd(-0.3, 0.3));
        const turn = turnFor(kind, o.dir, o.spread);
        // Turned away from its own way, it starts from the letter's middle.
        const y = y0 + b.height * (turn ? 0.5 : k.at[1]);
        const v = k.v();
        // Ngẫu nhiên: some fly farther than others.
        const go = scale * (1 + rnd(-0.6, 0.6) * rand);
        for (const key of ['dx', 'dy', 'up']) if (v[key] !== undefined) v[key] *= go;
        v.scale = scale;
        one(R.fx, kind, x, y, v, turn, slow, size, rand);
      }
      n -= 1;
    }
  }

  // A few particles looping over a style tile (Settings · Kiểu chữ).
  function sample(look) {
    if (!KINDS[look.particles] && look.particles !== 'mix') return [];
    const tmp = document.createElement('div');
    const fw = look.particles === 'firework';
    const size = Math.max(0.3, Math.min(3, (look.fxSize ?? 100) / 100));
    const rand = (look.fxRandom ?? 50) / 100;
    const turned = !fw && look.fxDir && look.fxDir !== 'auto';
    for (let i = 0; i < (fw ? 8 : 4); i++) {
      const a = (i / 8) * Math.PI * 2;
      const kind = look.particles === 'mix' ? any(MIXED) : look.particles;
      const p = one(tmp, kind, fw ? 60 : 20 + i * 18 + rnd(-4, 4), fw || turned ? 26 : 14, fw ? { dx: Math.cos(a) * 1.2, dy: Math.sin(a), r: 0 } : null,
        turnFor(kind, look.fxDir, look.fxSpread), 1, size, rand);
      p.style.setProperty('--sung', look.sung);
      p.style.setProperty('--sung2', look.sung2 || look.sung);
      // In the tile the path is in px of a 20px font, and it loops.
      for (const n of ['dx', 'dy', 'up', 'sw']) {
        const v = parseFloat(p.style.getPropertyValue('--' + n));
        if (!Number.isNaN(v)) p.style.setProperty('--' + n, (v * 0.55).toFixed(2) + 'em');
      }
      p.style.animationIterationCount = 'infinite';
      p.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
    }
    return [...tmp.children];
  }

  const CSS = `
    /* Behind the words (.ov sits over it), so they never hide a letter. */
    .fx { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 0; }
    .pto { position: absolute; width: 0; height: 0; pointer-events: none; }
    .pt { position: absolute; left: 0; top: 0; width: 1em; height: 1em; margin: -.5em 0 0 -.5em; color: var(--c); opacity: 0;
      pointer-events: none; will-change: transform, opacity; -webkit-text-stroke: 0; }
    .pt svg { display: block; width: 100%; height: 100%; fill: currentColor; overflow: visible; filter: drop-shadow(0 .04em .06em rgba(0,0,0,.35)); }
    .pt.dot { border-radius: 50%; background: var(--c); box-shadow: 0 0 .5em var(--c); }
    .pt.glow { border-radius: 50%; background: #fff; box-shadow: 0 0 .25em .12em var(--c), 0 0 .8em .2em var(--c); }
    .pt.paper { width: .7em; border-radius: .06em; background: var(--c); }
    .pt.shine svg { filter: drop-shadow(0 0 .25em var(--c)); }
    .pt.bubble { border-radius: 50%; border: .06em solid rgba(255,255,255,.8); box-sizing: border-box;
      background: radial-gradient(circle at 32% 30%, rgba(255,255,255,.95) 0 10%, rgba(255,255,255,.18) 22%, rgba(150,220,255,.12) 60%, rgba(255,255,255,.4) 100%); }
    /* The path, and what rides on it: separate properties (translate,
       transform, rotate, scale, opacity), each its own smooth animation. */
    @keyframes byl-go { from { translate: 0 0; } to { translate: var(--dx, 0) var(--dy, 0); } }
    @keyframes byl-sway { from { transform: translateX(calc(var(--sw, .2em) * -1)); } to { transform: translateX(var(--sw, .2em)); } }
    @keyframes byl-wob { from { rotate: calc(var(--w, 15deg) * -1); } to { rotate: var(--w, 15deg); } }
    @keyframes byl-spin { from { rotate: 0deg; } to { rotate: var(--r); } }
    @keyframes byl-spin3 { from { rotate: 1 .6 .2 0deg; } to { rotate: 1 .6 .2 var(--r); } }
    @keyframes byl-hop { 0% { transform: translateY(0); animation-timing-function: cubic-bezier(.2,.7,.4,1); }
      35% { transform: translateY(var(--up, -.8em)); animation-timing-function: cubic-bezier(.6,0,.8,.4); } 100% { transform: translateY(0); } }
    @keyframes byl-grav { from { transform: translateY(0); animation-timing-function: cubic-bezier(.5,0,.9,.5); } to { transform: translateY(.7em); } }
    @keyframes byl-fade { 0% { opacity: 0; } 10% { opacity: 1; } 72% { opacity: 1; } 100% { opacity: 0; } }
    @keyframes byl-fadelate { 0% { opacity: 1; } 65% { opacity: 1; } 100% { opacity: 0; } }
    @keyframes byl-popin { 0% { opacity: 0; scale: .3; } 10% { opacity: 1; scale: 1.08; } 20% { scale: 1; } 70% { opacity: 1; } 100% { opacity: 0; scale: .85; } }
    @keyframes byl-bubble { 0% { opacity: 0; scale: .2; } 12% { opacity: 1; scale: 1; } 88% { opacity: 1; scale: 1.05; } 100% { opacity: 0; scale: 1.8; } }
    @keyframes byl-flicker { 0% { opacity: 0; scale: .5; } 12% { opacity: 1; scale: 1; } 30% { opacity: .4; } 46% { opacity: 1; } 62% { opacity: .45; }
      78% { opacity: .95; } 100% { opacity: 0; scale: .4; } }
    @keyframes byl-shrink { 0% { opacity: 1; scale: 0; } 22% { scale: 1; } 100% { opacity: .5; scale: 0; } }
    @media (prefers-reduced-motion: reduce) { .pt { display: none; } }
  `;

  return { KEYS, NAMES, DIR_NAMES, DIR_KEYS: DIR_NAMES.map(([k]) => k), spawn, sample, CSS };
})();
