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
  const rnd = (a, b) => a + Math.random() * (b - a);
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const side = () => (Math.random() < 0.5 ? -1 : 1);
  const SUNG = ['var(--sung)', 'var(--sung2)'];

  // One entry per kind: n particles per letter (a word gets about 2.5 times
  // as many), where on the letter they start (fraction of its box), their
  // size and life, the CSS animation, and their path (dx/dy/r, em and deg).
  const KINDS = {
    petal: { n: 0.9, at: [0.5, 0.2], size: [0.45, 0.7], d: [1.8, 2.6], a: 'byl-petal', path: 'petal', c: () => any(['#ffd1e1', '#ffb3cc', '#ffc2d6', '#ffe1ea', '#ff9fc0']),
      v: () => ({ dx: rnd(0.6, 2.2) * side(), dy: rnd(1.3, 2.6), r: rnd(200, 560) * side() }) },
    feather: { n: 0.55, at: [0.5, 0.1], size: [0.65, 0.95], d: [2.6, 3.4], a: 'byl-feather', e: 'ease-in-out', path: 'feather', c: () => any(['#ffffff', '#f4f0ff', '#fff6e6']),
      v: () => ({ dx: rnd(0.4, 0.9) * side(), dy: rnd(1.6, 2.4), r: 0 }) },
    heart: { n: 0.6, at: [0.5, 0.15], size: [0.35, 0.6], d: [1.3, 1.9], a: 'byl-rise', path: 'heart', c: () => any(['var(--sung)', '#ff5c8a', '#ff8fb1', '#ff3d6e']),
      v: () => ({ dx: rnd(-0.7, 0.7), dy: -rnd(1.3, 2.3), r: rnd(-25, 25) }) },
    bubble: { n: 0.5, at: [0.5, 0.5], size: [0.25, 0.55], d: [1.6, 2.4], a: 'byl-bubble', cls: 'bubble', c: () => '#fff',
      v: () => ({ dx: rnd(0.15, 0.35) * side(), dy: -rnd(1.2, 2.2), r: 0 }) },
    snow: { n: 1, at: [0.5, 0], size: [0.07, 0.17], d: [2, 3.2], a: 'byl-drift', cls: 'dot', c: () => '#ffffff', alt: { p: 0.3, path: 'flake', size: [0.22, 0.34] },
      v: () => ({ dx: rnd(0.2, 0.6) * side(), dy: rnd(1.2, 2.2), r: rnd(90, 240) * side() }) },
    ember: { n: 0.8, at: [0.5, 0.5], size: [0.08, 0.15], d: [1.6, 2.6], a: 'byl-ember', cls: 'glow', c: () => any(SUNG),
      v: () => ({ dx: rnd(-1, 1), dy: -rnd(0.9, 2), r: 0 }) },
    confetti: { n: 1.1, at: [0.5, 0.1], size: [0.22, 0.32], d: [1.4, 2], a: 'byl-confetti', cls: 'paper', c: () => any([...SUNG, '#4dd6ff', '#ff5c9a', '#ffe14d', '#7dff9a']),
      v: () => ({ dx: rnd(-1.4, 1.4), dy: rnd(0.9, 1.8), up: -rnd(0.5, 1.1), r: rnd(360, 900) * side() }) },
    note: { n: 0.45, at: [0.5, 0.1], size: [0.4, 0.6], d: [1.6, 2.3], a: 'byl-rise', path: 'note', c: () => any(SUNG),
      v: () => ({ dx: rnd(0.5, 1.3) * side(), dy: -rnd(1, 1.8), r: rnd(-30, 30) }) },
    stardust: { n: 2, at: [0.5, 0.6], size: [0.22, 0.4], d: [0.8, 1.3], a: 'byl-star', path: 'star', cls: 'shine', c: () => any([...SUNG, '#ffffff']),
      v: () => ({ dx: rnd(-0.3, 0.9), dy: rnd(0.35, 1), r: rnd(90, 270) * side() }) },
    firework: { n: 0, at: [0.5, 0.2], size: [0.07, 0.1], d: [1, 1.4], a: 'byl-burst', e: 'cubic-bezier(.1,.7,.3,1)', cls: 'glow', c: () => any(SUNG), v: () => ({}) },
    dust: { n: 3, at: [0.5, 0.55], size: [0.05, 0.11], d: [1, 1.6], a: 'byl-wind', e: 'cubic-bezier(.5,0,.8,.6)', cls: 'dot', c: () => 'var(--sung)',
      v: () => ({ dx: rnd(1, 3), dy: rnd(-0.9, 0.2), r: 0 }) },
  };
  const KEYS = ['none', ...Object.keys(KINDS)];
  // Labels go through L() where they are shown.
  const NAMES = [
    ['petal', 'Hoa anh đào'], ['feather', 'Lông vũ'], ['heart', 'Trái tim'], ['bubble', 'Bong bóng'], ['snow', 'Tuyết'], ['ember', 'Đom đóm'],
    ['confetti', 'Pháo giấy'], ['note', 'Nốt nhạc'], ['stardust', 'Bụi sao'], ['firework', 'Pháo hoa'], ['dust', 'Tan theo gió'],
  ];

  function shape(doc, kind, k) {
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
    const [s0, s1] = alt ? alt.size : k.size;
    p.style.fontSize = rnd(s0, s1).toFixed(3) + 'em';
    return p;
  }

  // One particle at (x, y) px in the layer. Its path is in em of the lyrics,
  // carried as --dx/--dy in the particle's own em: scale by its size.
  function one(layer, kind, x, y, vars) {
    const k = KINDS[kind];
    const p = shape(layer.ownerDocument, kind, k);
    const fs = parseFloat(p.style.fontSize);
    const v = vars || k.v();
    const s = p.style;
    s.left = x.toFixed(1) + 'px';
    s.top = y.toFixed(1) + 'px';
    s.setProperty('--c', k.c());
    for (const n of ['dx', 'dy', 'up']) if (v[n] !== undefined) s.setProperty('--' + n, (v[n] / fs).toFixed(2) + 'em');
    s.setProperty('--r', (v.r || 0).toFixed(0) + 'deg');
    s.animation = `${k.a} ${rnd(k.d[0], k.d[1]).toFixed(2)}s ${k.e || 'cubic-bezier(.25,.6,.4,1)'} forwards`;
    p.addEventListener('animationend', () => p.remove(), { once: true });
    layer.append(p);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // A letter (or word) the voice just reached. end: it closes a word (the
  // fireworks go off there). amount: the look's fxAmount, in percent.
  function spawn(R, span, kind, amount, end) {
    const k = KINDS[kind];
    if (!k || still.matches || !R.fx || !span.isConnected) return;
    if (R.fx.childElementCount > 90) return;
    const h = R.host.getBoundingClientRect();
    const b = span.getBoundingClientRect();
    if (!b.width) return;
    const em = parseFloat(getComputedStyle(span).fontSize) || 16;
    const x0 = b.left - h.left;
    const y0 = b.top - h.top;
    const scale = em / (parseFloat(getComputedStyle(R.host).fontSize) || em);
    const word = !span.classList.contains('c');
    const f = (amount ?? 100) / 100;
    if (kind === 'firework') {
      if (!end) return;
      const n = Math.round(9 * Math.min(1.6, Math.max(0.5, f)));
      const x = x0 + b.width * 0.5;
      const y = y0 + b.height * 0.15;
      const r = rnd(0.9, 1.3) * scale;
      const turn = Math.random();
      for (let i = 0; i < n; i++) {
        const a = ((i + turn) / n) * Math.PI * 2;
        one(R.fx, kind, x, y, { dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.9, r: 0 });
      }
      return;
    }
    let n = k.n * f * (word ? 2.5 : 1);
    while (n > 0) {
      if (n >= 1 || Math.random() < n) {
        const x = x0 + b.width * (word ? Math.random() : k.at[0] + rnd(-0.3, 0.3));
        const y = y0 + b.height * k.at[1];
        const v = k.v();
        for (const key of ['dx', 'dy', 'up']) if (v[key] !== undefined) v[key] *= scale;
        one(R.fx, kind, x, y, v);
      }
      n -= 1;
    }
  }

  // A few particles looping over a style tile (Settings · Kiểu chữ).
  function sample(look) {
    const k = KINDS[look.particles];
    if (!k) return [];
    const out = [];
    const tmp = document.createElement('div');
    const fw = look.particles === 'firework';
    for (let i = 0; i < (fw ? 8 : 4); i++) {
      const a = (i / 8) * Math.PI * 2;
      one(tmp, look.particles, fw ? 60 : 20 + i * 18 + rnd(-4, 4), fw ? 22 : 14, fw ? { dx: Math.cos(a) * 1.2, dy: Math.sin(a), r: 0 } : null);
    }
    for (const p of [...tmp.children]) {
      p.style.setProperty('--sung', look.sung);
      p.style.setProperty('--sung2', look.sung2 || look.sung);
      // In the tile the path is in px of a 20px font, and it loops.
      for (const n of ['dx', 'dy', 'up']) {
        const v = parseFloat(p.style.getPropertyValue('--' + n));
        if (!Number.isNaN(v)) p.style.setProperty('--' + n, (v * 0.55).toFixed(2) + 'em');
      }
      p.style.animationIterationCount = 'infinite';
      p.style.animationDelay = (-Math.random() * 2).toFixed(2) + 's';
      out.push(p);
    }
    return out;
  }

  const CSS = `
    .fx { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 3; }
    .pt { position: absolute; left: 0; top: 0; width: 1em; height: 1em; margin: -.5em 0 0 -.5em; color: var(--c); opacity: 0;
      pointer-events: none; will-change: transform, opacity; -webkit-text-stroke: 0; }
    .pt svg { display: block; width: 100%; height: 100%; fill: currentColor; overflow: visible; filter: drop-shadow(0 .04em .06em rgba(0,0,0,.35)); }
    .pt.dot { border-radius: 50%; background: var(--c); box-shadow: 0 0 .5em var(--c); }
    .pt.glow { border-radius: 50%; background: #fff; box-shadow: 0 0 .25em .12em var(--c), 0 0 .8em .2em var(--c); }
    .pt.paper { width: .55em; border-radius: .06em; background: var(--c); }
    .pt.shine svg { filter: drop-shadow(0 0 .25em var(--c)); }
    .pt.bubble { border-radius: 50%; border: .06em solid rgba(255,255,255,.8); box-sizing: border-box;
      background: radial-gradient(circle at 32% 30%, rgba(255,255,255,.95) 0 10%, rgba(255,255,255,.18) 22%, rgba(150,220,255,.12) 60%, rgba(255,255,255,.4) 100%); }
    @keyframes byl-petal { 0% { transform: translate(0,0) rotate3d(1,.6,.2,0deg); opacity: 0; } 10% { opacity: 1; }
      50% { transform: translate(calc(var(--dx) * .45), calc(var(--dy) * .5)) rotate3d(1,.6,.2,calc(var(--r) * .5)); } 80% { opacity: 1; }
      100% { transform: translate(var(--dx), var(--dy)) rotate3d(1,.6,.2,var(--r)); opacity: 0; } }
    @keyframes byl-feather { 0% { transform: translate(0,0) rotate(-30deg); opacity: 0; } 12% { opacity: .95; }
      25% { transform: translate(var(--dx), calc(var(--dy) * .22)) rotate(25deg); }
      50% { transform: translate(calc(var(--dx) * -.4), calc(var(--dy) * .5)) rotate(-28deg); }
      75% { transform: translate(calc(var(--dx) * .7), calc(var(--dy) * .78)) rotate(22deg); opacity: .9; }
      100% { transform: translate(0, var(--dy)) rotate(-15deg); opacity: 0; } }
    @keyframes byl-rise { 0% { transform: translate(0,0) scale(.3); opacity: 0; }
      15% { opacity: 1; transform: translate(calc(var(--dx) * .15), calc(var(--dy) * .15)) scale(1) rotate(calc(var(--r) * .3)); }
      55% { transform: translate(calc(var(--dx) * .6), calc(var(--dy) * .55)) scale(1) rotate(calc(var(--r) * -.4)); opacity: 1; }
      100% { transform: translate(var(--dx), var(--dy)) scale(.8) rotate(var(--r)); opacity: 0; } }
    @keyframes byl-bubble { 0% { transform: translate(0,0) scale(.2); opacity: 0; } 15% { opacity: 1; transform: translate(0, calc(var(--dy) * .1)) scale(1); }
      40% { transform: translate(var(--dx), calc(var(--dy) * .45)); } 70% { transform: translate(calc(var(--dx) * -.6), calc(var(--dy) * .75)); opacity: 1; }
      90% { transform: translate(calc(var(--dx) * .2), calc(var(--dy) * .92)) scale(1.05); opacity: 1; }
      100% { transform: translate(calc(var(--dx) * .2), var(--dy)) scale(1.7); opacity: 0; } }
    @keyframes byl-drift { 0% { transform: translate(0,0); opacity: 0; } 15% { opacity: 1; }
      50% { transform: translate(var(--dx), calc(var(--dy) * .5)) rotate(calc(var(--r) * .5)); } 85% { opacity: .9; }
      100% { transform: translate(calc(var(--dx) * -.3), var(--dy)) rotate(var(--r)); opacity: 0; } }
    @keyframes byl-ember { 0% { transform: translate(0,0) scale(.5); opacity: 0; }
      15% { opacity: 1; transform: translate(calc(var(--dx) * .2), calc(var(--dy) * .15)) scale(1); } 35% { opacity: .35; }
      50% { opacity: 1; transform: translate(calc(var(--dx) * -.3), calc(var(--dy) * .5)) scale(.9); } 65% { opacity: .4; } 80% { opacity: .9; }
      100% { transform: translate(var(--dx), var(--dy)) scale(.4); opacity: 0; } }
    @keyframes byl-confetti { 0% { transform: translate(0,0) rotate3d(1,1,0,0deg); opacity: 1; }
      30% { transform: translate(calc(var(--dx) * .45), var(--up)) rotate3d(1,1,0,calc(var(--r) * .3)); opacity: 1; }
      100% { transform: translate(var(--dx), var(--dy)) rotate3d(1,1,0,var(--r)); opacity: 0; } }
    @keyframes byl-star { 0% { transform: translate(0,0) scale(0); opacity: 1; }
      25% { transform: translate(calc(var(--dx) * .25), calc(var(--dy) * .25)) scale(1) rotate(calc(var(--r) * .25)); opacity: 1; }
      100% { transform: translate(var(--dx), var(--dy)) scale(0) rotate(var(--r)); opacity: .6; } }
    @keyframes byl-burst { 0% { transform: translate(0,0) scale(1.3); opacity: 1; } 60% { transform: translate(var(--dx), var(--dy)) scale(.9); opacity: 1; }
      100% { transform: translate(var(--dx), calc(var(--dy) + .6em)) scale(.3); opacity: 0; } }
    @keyframes byl-wind { 0% { transform: translate(0,0); opacity: 0; } 10% { opacity: .95; } 100% { transform: translate(var(--dx), var(--dy)) scale(.3); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .pt { display: none; } }
  `;

  return { KEYS, NAMES, spawn, sample, CSS };
})();
