'use strict';

// Ánh sáng nền (ambient light), after the model of "Ambient light for
// YouTube" (github.com/WesselKroos/youtube-ambilight, MIT): the colours at the
// edge of the picture light up the whole page around the video.
//
//  - One layer under the page (inside ytd-app, below #page-manager), placed in
//    page coordinates so it scrolls with the video. The page turns black (dark
//    theme) or white (light), the player's black backgrounds and theater
//    mode's black band go, the header is see-through at the top.
//  - The frame is copied onto several canvases, each one a step (EDGE) larger
//    than the last, the smaller ones on top: at any distance from the video
//    you see the edge of the picture pushed out that far. Then all of it is
//    blurred, and a fade to the page colour ends it softly (the "spread").
//  - Black bars inside the picture (a 4:3 clip in a 16:9 file, letterboxed
//    films) are found from a small copy of the frame: the light takes its
//    colours from inside them, and "Phóng to để bỏ viền đen" zooms the video
//    until they are gone.
// Off in fullscreen, on Shorts and while the tab is hidden; nothing is drawn
// while the video is paused.
(() => {
  const EDGE = 0.12; // each canvas is this much larger than the one above it
  const INNER = 2; // canvases smaller than the video (they brighten its edge)
  const FADE_START = 0.15; // the fade to the page colour starts this far out
  const FADE_POWER = 16 / (35 * 0.64); // and rises this steeply
  const CW = 128; // canvas width; the blur hides the low resolution

  let root = null; // #byl-ambient: the layer under the page
  let glow = null; // blurred and filtered: holds the canvases
  let fade = null; // the fade to the page colour, over the glow
  let shade = null; // the shadow around the video
  let source = null; // the frame, drawn once and copied to every level
  let sg = null;
  let levels = []; // [{ c, g }] largest first (smaller ones paint on top)
  let video = null;
  let frameCb = 0;
  let tick = 0;
  let last = 0;
  let fresh = true; // next frame replaces the canvas instead of blending in
  let drawn = false; // a frame is on the canvases (the light fades in after)
  let fadeKey = '';
  const listeners = [];
  // Black bars, as fractions of the frame (see bars()).
  let crop = { l: 0, t: 0, r: 1, b: 1 };
  let probe = null;
  let pg = null;
  let probed = 0;
  let readable = true;

  const S = () => BYL.settings.value;
  const num = (k, d, lo, hi) => Math.max(lo, Math.min(hi, Number(S()[k] ?? d) || 0));
  const on = () => S().enabled !== false && !!S().ambient && location.pathname === '/watch';
  const dark = () => document.documentElement.hasAttribute('dark');

  function build() {
    root = document.createElement('div');
    root.id = 'byl-ambient';
    root.setAttribute('aria-hidden', 'true');
    glow = document.createElement('div');
    glow.className = 'byl-amb-glow';
    fade = document.createElement('canvas');
    fade.className = 'byl-amb-fade';
    fade.width = fade.height = 256;
    shade = document.createElement('div');
    shade.className = 'byl-amb-shade';
    root.append(glow, fade, shade);
    source = document.createElement('canvas');
    source.width = CW;
    source.height = 72;
    sg = source.getContext('2d', { alpha: false });

    const css = document.createElement('style');
    css.id = 'byl-ambient-css';
    css.textContent = `
      #byl-ambient { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 0; overflow: clip;
        pointer-events: none; user-select: none; opacity: 0; transition: opacity 1.5s ease-out; }
      #byl-ambient.lit { opacity: 1; }
      #byl-ambient > * { position: absolute; }
      .byl-amb-glow canvas { position: absolute; inset: 0; width: 100%; height: 100%; transform-origin: center; }
      html.byl-amb #page-manager.ytd-app { position: relative; z-index: 1; }
      html.byl-amb ytd-app { background: #fff !important; }
      html.byl-amb[dark] ytd-app { background: #000 !important; }
      html.byl-amb #cinematics { display: none !important; }
      html.byl-amb #full-bleed-container, html.byl-amb #player-full-bleed-container, html.byl-amb #player,
      html.byl-amb #player-container, html.byl-amb #ytd-player, html.byl-amb .html5-video-player { background: none !important; }
      html.byl-amb.byl-amb-head #masthead-container ytd-masthead,
      html.byl-amb.byl-amb-head #masthead-container #background.ytd-masthead { background: none !important; }
      html.byl-amb.byl-amb-head.byl-amb-scrolled #masthead-container ytd-masthead { background: rgba(255,255,255,.55) !important; backdrop-filter: blur(30px); }
      html.byl-amb.byl-amb-head.byl-amb-scrolled[dark] #masthead-container ytd-masthead { background: rgba(0,0,0,.45) !important; }
      html.byl-amb.byl-amb-head #masthead-container #voice-search-button { background: transparent !important; }
      html.byl-amb.byl-amb-head #masthead-container.ytd-app::after { display: none; }
      /* White words keep their edges on bright light: a faint shadow (dark
         theme only; on the light theme a halo smears dark text). */
      html.byl-amb[dark] #page-manager.ytd-app { text-shadow: 0 0 2px rgba(0,0,0,.35); }
      html.byl-amb .html5-video-player { text-shadow: none; }`;
    document.head.append(css);
  }

  // Spread → how many canvases: one per EDGE step out, plus the inner ones.
  function relevel() {
    const want = Math.max(2, Math.round(num('ambientSpread', 50, 0, 400) / 100 / EDGE) + INNER + 1);
    if (levels.length === want) return;
    while (levels.length > want) levels.shift().c.remove();
    while (levels.length < want) {
      const c = document.createElement('canvas');
      levels.unshift({ c, g: c.getContext('2d', { alpha: false }) });
    }
    glow.replaceChildren(...levels.map((x) => x.c));
    fresh = true;
    fadeKey = '';
  }

  function place() {
    if (!on() || document.fullscreenElement || document.hidden) return hide();
    const player = BYL.playerEl();
    const v = player?.querySelector('video');
    const content = document.querySelector('ytd-app #content');
    if (!v || !content) return hide();
    if (v !== video) attach(v);
    if (root.parentElement !== content) content.prepend(root);
    zoom(v);
    // The picture: the video inside the player (zoomed, it overflows), and
    // within it the part without bars.
    const p = player.getBoundingClientRect();
    const vr = v.getBoundingClientRect();
    const cx = vr.left + vr.width / 2;
    const cy = vr.top + vr.height / 2;
    // Before the first play YouTube keeps the <video> out of sight above the
    // player and shows the thumbnail: no light until the picture is there.
    if (vr.width < 50 || !v.videoWidth || cx < p.left || cx > p.right || cy < p.top || cy > p.bottom) return hide();
    const pic = {
      left: Math.max(p.left, vr.left + crop.l * vr.width),
      top: Math.max(p.top, vr.top + crop.t * vr.height),
      right: Math.min(p.right, vr.left + crop.r * vr.width),
      bottom: Math.min(p.bottom, vr.top + crop.b * vr.height),
    };
    root.style.display = '';
    const o = root.getBoundingClientRect();
    const x = Math.round(pic.left - o.left);
    const y = Math.round(pic.top - o.top);
    const w = Math.round(pic.right - pic.left);
    const h = Math.round(pic.bottom - pic.top);
    if (w < 50 || h < 30) return hide();
    document.documentElement.classList.add('byl-amb');
    document.documentElement.classList.toggle('byl-amb-head', S().ambientHeader !== false);
    relevel();

    // Each level larger by the same number of pixels on every side.
    const steps = levels.length - INNER - 1;
    const step = (EDGE * Math.max(w, h)) / 2; // px added per side per level
    for (let i = 0; i < levels.length; i++) {
      const pos = levels.length - 1 - i - INNER; // largest first
      const sx = 1 + (2 * step * pos) / w;
      const sy = 1 + (2 * step * pos) / h;
      levels[i].c.style.transform = sx > 0 && sy > 0 ? `scale(${sx}, ${sy})` : 'scale(0)';
    }
    const reach = step * Math.max(0, steps); // how far past the picture the light goes
    const box = { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' };
    Object.assign(glow.style, box);
    const blur = Math.round(h * 0.0025 * num('ambientBlur', 30, 0, 100));
    const f = [`blur(${blur}px)`];
    for (const [k, name] of [['ambientBrightness', 'brightness'], ['ambientContrast', 'contrast'], ['ambientSaturation', 'saturate']]) {
      const val = num(k, 100, 0, 200);
      if (val !== 100) f.push(`${name}(${val}%)`);
    }
    glow.style.filter = f.join(' ');

    // The fade covers the light from just past the picture to its far edge
    // (and the blur past that).
    const pad = reach + blur * 2;
    Object.assign(fade.style, { left: x - pad + 'px', top: y - pad + 'px', width: w + 2 * pad + 'px', height: h + 2 * pad + 'px' });
    drawFade(w, h, pad, reach);

    const shadow = num('ambientShadow', 20, 0, 100);
    Object.assign(shade.style, box, {
      display: shadow ? '' : 'none',
      boxShadow: `0 0 ${Math.round((h * shadow) / 300)}px ${Math.round((h * shadow) / 1200)}px rgba(0,0,0,${dark() ? 0.6 : 0.35})`,
      borderRadius: getComputedStyle(player).borderRadius,
    });

    const ch = Math.max(8, Math.round((CW * (crop.b - crop.t) * v.videoHeight) / ((crop.r - crop.l) * v.videoWidth)));
    if (source.height !== ch) {
      source.height = ch;
      fresh = true;
    }
    for (const l of levels) if (l.c.width !== CW || l.c.height !== ch) [l.c.width, l.c.height] = [CW, ch];
    if (v.paused || v.ended || fresh) draw(v, true);
  }

  // The fade to the page colour: clear over the picture and just past it,
  // then rising to solid at the far edge, on all four sides.
  function drawFade(w, h, pad, reach) {
    const key = [w, h, pad, reach, dark()].join();
    if (key === fadeKey) return;
    fadeKey = key;
    const N = 256;
    const g = fade.getContext('2d');
    const img = g.createImageData(N, N);
    const W = w + 2 * pad;
    const H = h + 2 * pad;
    const alpha = (d) => {
      // d: px past the picture's edge
      if (d <= 0) return 0;
      if (reach <= 0) return 1;
      const t = Math.min(1, d / reach);
      return t <= FADE_START ? 0 : Math.pow((t - FADE_START) / (1 - FADE_START), FADE_POWER);
    };
    const ax = new Float32Array(N);
    const ay = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const px = ((i + 0.5) / N) * W;
      const py = ((i + 0.5) / N) * H;
      ax[i] = alpha(Math.max(pad - px, px - (pad + w)));
      ay[i] = alpha(Math.max(pad - py, py - (pad + h)));
    }
    const c = dark() ? 0 : 255;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = (j * N + i) * 4;
        img.data[k] = img.data[k + 1] = img.data[k + 2] = c;
        img.data[k + 3] = Math.round(255 * (1 - (1 - ax[i]) * (1 - ay[j])));
      }
    }
    g.putImageData(img, 0, 0);
  }

  function hide() {
    if (root) {
      root.style.display = 'none';
      root.classList.remove('lit');
    }
    drawn = false;
    unzoom();
    document.documentElement.classList.remove('byl-amb', 'byl-amb-head');
  }

  // "Phóng to để bỏ viền đen": the video grows until the bars leave the
  // player (the player cuts off what spills over).
  function zoom(v) {
    const z = S().ambientBars ? Math.min(1.5, 1 / Math.min(crop.r - crop.l, crop.b - crop.t)) : 1;
    const want = z > 1.01 ? `scale(${z.toFixed(3)})` : '';
    if (v.style.transform === want) return;
    v.style.transform = want;
    // Cut to its own box, so the bars don't spill over the light beside it
    // (theater mode's bands).
    v.style.clipPath = want ? `inset(${(((1 - 1 / z) / 2) * 100).toFixed(2)}%)` : '';
  }
  function unzoom() {
    if (video && /scale/.test(video.style.transform)) video.style.transform = video.style.clipPath = '';
  }

  // One frame onto every canvas. While playing, the new frame is laid over
  // the last at partial strength, so colours drift instead of flickering.
  function draw(v, full) {
    if (!sg || v.readyState < 2 || root.style.display === 'none') return;
    try {
      if (full || performance.now() - probed > 1500) bars(v);
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      sg.globalAlpha = full || fresh ? 1 : 0.4;
      sg.drawImage(v, crop.l * vw, crop.t * vh, (crop.r - crop.l) * vw, (crop.b - crop.t) * vh, 0, 0, source.width, source.height);
      for (const l of levels) l.g.drawImage(source, 0, 0);
      fresh = false;
      if (!drawn) {
        drawn = true;
        // Fade in once the first frame is on (a new video starts dark).
        requestAnimationFrame(() => root.classList.add('lit'));
      }
    } catch {
      // A frame not ready yet: the next one will do.
    }
  }

  // Black bars: the rows and columns at the frame's edges where no pixel is
  // brighter than near-black. A dark scene says nothing and keeps the last.
  function bars(v) {
    probed = performance.now();
    if (!readable) return;
    const PW = 256;
    const PH = 144;
    if (!probe) {
      probe = document.createElement('canvas');
      probe.width = PW;
      probe.height = PH;
      pg = probe.getContext('2d', { willReadFrequently: true });
    }
    let px;
    try {
      pg.drawImage(v, 0, 0, PW, PH);
      px = pg.getImageData(0, 0, PW, PH).data;
    } catch {
      readable = false; // the frame can't be read: no bar detection
      return;
    }
    const lit = (x, y) => {
      const i = (y * PW + x) * 4;
      return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11 > 30;
    };
    const col = (x) => {
      for (let y = 0; y < PH; y++) if (lit(x, y)) return true;
      return false;
    };
    const row = (y) => {
      for (let x = 0; x < PW; x++) if (lit(x, y)) return true;
      return false;
    };
    let l = 0;
    while (l < PW && !col(l)) l++;
    if (l === PW) return;
    let r = PW - 1;
    while (r > l && !col(r)) r--;
    let t = 0;
    while (t < PH && !row(t)) t++;
    let b = PH - 1;
    while (b > t && !row(b)) b--;
    // Thin bars count too (a 2% black edge would make the light grey); one
    // pixel is noise. Step past the soft edge.
    const cut = (n, size) => (n < 2 ? 0 : (n + 2) / size);
    const next = { l: cut(l, PW), t: cut(t, PH), r: 1 - cut(PW - 1 - r, PW), b: 1 - cut(PH - 1 - b, PH) };
    if (next.r - next.l < 0.3 || next.b - next.t < 0.3) return;
    if (Object.keys(next).some((k) => Math.abs(next[k] - crop[k]) > 0.01)) {
      crop = next;
      fresh = true;
      fadeKey = '';
    }
  }

  // At most ~30 frames a second, and only when the video has a new one.
  function loop(v) {
    if (!v.requestVideoFrameCallback) return;
    const step = (now) => {
      if (v !== video) return;
      frameCb = v.requestVideoFrameCallback(step);
      if (now - last < 33) return;
      last = now;
      draw(v);
    };
    frameCb = v.requestVideoFrameCallback(step);
  }

  function attach(v) {
    detach();
    video = v;
    reset();
    const add = (type, fn) => (v.addEventListener(type, fn), listeners.push([type, fn]));
    add('seeked', () => ((fresh = true), draw(v, true)));
    add('loadeddata', () => (reset(), place()));
    add('play', () => place());
    loop(v);
  }

  function detach() {
    unzoom();
    if (video) {
      if (frameCb) video.cancelVideoFrameCallback?.(frameCb);
      for (const [type, fn] of listeners) video.removeEventListener(type, fn);
    }
    listeners.length = 0;
    frameCb = 0;
    video = null;
  }

  // A new video: new bars, and the light fades in again.
  function reset() {
    crop = { l: 0, t: 0, r: 1, b: 1 };
    fresh = true;
    fadeKey = '';
    if (drawn && root) {
      drawn = false;
      root.classList.remove('lit');
    }
  }

  // Like the reference (Appearance: Dark): on the watch page with the light on,
  // the page turns dark; back to light when the light goes or the page changes.
  let darkened = false;
  function theme(want) {
    const isDark = document.documentElement.hasAttribute('dark');
    if (want && !isDark) {
      darkened = true;
      darkTokens(true);
      BYL.yt.bridge('theme', { dark: true });
    } else if (!want && darkened) {
      darkened = false;
      darkTokens(false);
      if (isDark) BYL.yt.bridge('theme', { dark: false });
    }
  }
  // A page loaded in the light theme carries a ":root:root" block of colours
  // that outranks YouTube's own [dark] ones (the Subscribe button turned white
  // on white). While darkened, the same colours get their [dark] values back.
  function darkTokens(want) {
    let css = document.getElementById('byl-amb-dark');
    if (!want) return css?.remove();
    if (css) return;
    const light = new Set();
    const dark = new Map();
    const walk = (rules) => {
      for (const r of rules) {
        if (!r.selectorText) {
          if (r.cssRules) walk(r.cssRules);
          continue;
        }
        const sel = r.selectorText;
        if (sel !== ':root:root' && sel !== '[dark]' && sel !== 'html[dark]') continue;
        for (const k of r.style) {
          if (!k.startsWith('--')) continue;
          if (sel === ':root:root') light.add(k);
          else dark.set(k, r.style.getPropertyValue(k));
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {}
    }
    const decl = [...light].filter((k) => dark.has(k)).map((k) => `${k}:${dark.get(k)}`);
    css = document.createElement('style');
    css.id = 'byl-amb-dark';
    // Names drawn while the page was light keep a dark colour written inline.
    css.textContent =
      `html[dark]:root:root{${decl.join(';')}}` +
      'html[dark] ytd-watch-flexy #below :is([style*="color: rgb(19, 19, 19)"],[style*="color: rgb(15, 15, 15)"]){color:inherit!important}';
    document.head.append(css);
  }

  function start() {
    theme(S().ambientDark !== false);
    if (!root) build();
    place();
    if (!tick) tick = setInterval(place, 400);
  }

  function stop() {
    theme(false);
    clearInterval(tick);
    tick = 0;
    detach();
    root?.remove();
    drawn = false;
    document.documentElement.classList.remove('byl-amb', 'byl-amb-head', 'byl-amb-scrolled');
  }

  // Called when the page or a setting changes.
  function update() {
    if (on()) {
      fadeKey = '';
      start();
    } else stop();
  }

  const scrolled = () => document.documentElement.classList.toggle('byl-amb-scrolled', window.scrollY > 4);
  window.addEventListener('scroll', scrolled, { passive: true });
  window.addEventListener('resize', () => tick && place());
  document.addEventListener('fullscreenchange', () => tick && place());
  document.addEventListener('visibilitychange', () => tick && place());
  document.addEventListener('yt-navigate-finish', () => {
    reset();
    update();
  });

  // ---------- the button in YouTube's control bar and its settings ----------
  // Like the reference extension: a button next to ⚙ opens the settings over
  // the video. Dragging a slider shows the change at once; letting go saves.
  const ICON = 'M20 15.31 23.31 12 20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69zM12 18V6c3.31 0 6 2.69 6 6s-2.69 6-6 6z';
  const SLIDERS = [
    ['ambientBlur', 'Độ mờ', 0, 100, 1, 30],
    ['ambientSpread', 'Độ lan', 0, 400, 5, 50],
    ['ambientBrightness', 'Độ sáng', 0, 200, 5, 100],
    ['ambientContrast', 'Độ tương phản', 0, 200, 5, 100],
    ['ambientSaturation', 'Độ bão hoà', 0, 200, 5, 100],
    ['ambientShadow', 'Bóng quanh video', 0, 100, 5, 20],
  ];
  const SWITCHES = [
    ['ambientDark', 'Giao diện tối khi bật ánh sáng', true],
    ['ambientHeader', 'Thanh trên cùng trong suốt', true],
    ['ambientBars', 'Phóng to để bỏ viền đen', false],
  ];
  let btn = null;
  let menu = null;

  function btnCss() {
    if (document.getElementById('byl-amb-ui-css')) return;
    const css = document.createElement('style');
    css.id = 'byl-amb-ui-css';
    css.textContent = `
      .byl-amb-btn { position: relative; display: inline-flex !important; align-items: center; justify-content: center; }
      .byl-amb-btn svg { width: 55%; height: 55%; max-width: 26px; max-height: 26px; fill: #fff; opacity: .9; }
      .byl-amb-btn::after { content: ""; display: block !important; position: absolute; left: 28%; right: 28%; bottom: 18%; height: 3px;
        border-radius: 2px; background: #f00; transform: scaleX(0); transition: transform .15s; }
      .byl-amb-btn[aria-pressed=true]::after { transform: scaleX(1); }
      #byl-amb-menu { position: absolute; right: 12px; bottom: 60px; z-index: 80; width: 300px; max-height: calc(100% - 80px); overflow-y: auto;
        padding: 8px 0; border-radius: 12px; background: rgba(28,28,28,.9); backdrop-filter: blur(12px); color: #eee;
        font: 500 13px/1.3 "YouTube Sans", Roboto, Arial, sans-serif; text-shadow: none; scrollbar-width: thin; user-select: none; }
      #byl-amb-menu[hidden] { display: none; }
      #byl-amb-menu h3 { margin: 0; padding: 8px 16px 4px; font-size: 12px; font-weight: 500; color: #aaa; text-transform: uppercase; letter-spacing: .4px; }
      #byl-amb-menu label { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 16px; cursor: pointer; }
      #byl-amb-menu label:hover { background: rgba(255,255,255,.08); }
      #byl-amb-menu label.slider { flex-wrap: wrap; row-gap: 4px; }
      #byl-amb-menu label.slider input { flex: 1 0 100%; margin: 0; accent-color: #f00; cursor: pointer; }
      #byl-amb-menu output { color: #aaa; font-variant-numeric: tabular-nums; }
      #byl-amb-menu .sw { appearance: none; width: 34px; height: 14px; border-radius: 7px; background: rgba(255,255,255,.3); position: relative; margin: 0 4px 0 0; cursor: pointer; flex: none; }
      #byl-amb-menu .sw::after { content: ""; position: absolute; top: -3px; left: -4px; width: 20px; height: 20px; border-radius: 50%; background: #bbb;
        box-shadow: 0 1px 3px rgba(0,0,0,.5); transition: left .15s; }
      #byl-amb-menu .sw:checked { background: rgba(255,0,0,.5); }
      #byl-amb-menu .sw:checked::after { left: 18px; background: #f00; }
      #byl-amb-menu .sub { transition: opacity .15s; }
      #byl-amb-menu.off .sub { opacity: .45; }
      #byl-amb-menu .reset { display: block; margin: 6px 16px 4px auto; padding: 6px 12px; border: 0; border-radius: 16px; background: rgba(255,255,255,.1);
        color: #eee; font: inherit; cursor: pointer; }
      #byl-amb-menu .reset:hover { background: rgba(255,255,255,.2); }`;
    document.head.append(css);
  }

  // Puts the button back when YouTube rebuilds its bar; away off /watch.
  function ensureBtn() {
    const bar = S().enabled !== false && location.pathname === '/watch' && document.querySelector('#movie_player .ytp-right-controls');
    if (!bar) {
      btn?.remove();
      closeMenu();
      return;
    }
    if (!btn) {
      btnCss();
      btn = document.createElement('button');
      btn.className = 'ytp-button byl-amb-btn';
      btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON}"/></svg>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menu && !menu.hidden) closeMenu();
        else openMenu();
      });
    }
    if (btn.parentElement !== bar) bar.prepend(btn);
    btn.setAttribute('aria-pressed', String(!!S().ambient));
    btn.title = L('Ánh sáng nền');
    btn.setAttribute('aria-label', btn.title);
  }

  function buildMenu() {
    menu = document.createElement('div');
    menu.id = 'byl-amb-menu';
    menu.hidden = true;
    // Keep clicks and keys here: the player would pause, seek or change volume.
    for (const type of ['click', 'dblclick', 'mousedown', 'keydown', 'keyup', 'wheel']) menu.addEventListener(type, (e) => e.stopPropagation());
    menu.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
  }

  function fillMenu() {
    const s = S();
    const head = document.createElement('h3');
    head.textContent = L('Ánh sáng nền');
    const row = (cls, text, input, out) => {
      const l = document.createElement('label');
      l.className = cls;
      const span = document.createElement('span');
      span.textContent = L(text);
      l.append(span, ...(out ? [out] : []), input);
      return l;
    };
    const sw = (key, def) => {
      const i = document.createElement('input');
      i.type = 'checkbox';
      i.className = 'sw';
      i.checked = s[key] ?? def;
      i.addEventListener('change', () => {
        BYL.settings.set({ [key]: i.checked });
        if (key === 'ambient') menu.classList.toggle('off', !i.checked);
        update();
        ensureBtn();
      });
      return i;
    };
    const rows = [head, row('', 'Màu video toả ra xung quanh', sw('ambient', false))];
    for (const [key, text, min, max, stepv, def] of SLIDERS) {
      const i = document.createElement('input');
      Object.assign(i, { type: 'range', min, max, step: stepv, value: s[key] ?? def });
      const out = document.createElement('output');
      const show = () => (out.textContent = i.value + '%');
      show();
      // Live while dragging (no save: storage.sync limits writes), saved on release.
      i.addEventListener('input', () => {
        show();
        BYL.settings.value[key] = Number(i.value);
        if (tick) place();
      });
      i.addEventListener('change', () => BYL.settings.set({ [key]: Number(i.value) }));
      rows.push(row('slider sub', text, i, out));
    }
    for (const [key, text, def] of SWITCHES) rows.push(row('sub', text, sw(key, def)));
    const reset = document.createElement('button');
    reset.className = 'reset';
    reset.textContent = L('Đặt lại');
    reset.addEventListener('click', () => {
      const back = Object.fromEntries([...SLIDERS.map((x) => [x[0], x[5]]), ...SWITCHES.map((x) => [x[0], x[2]])]);
      BYL.settings.set(back).then(() => (update(), fillMenu()));
      Object.assign(BYL.settings.value, back);
    });
    rows.push(reset);
    menu.replaceChildren(...rows);
    menu.classList.toggle('off', !s.ambient);
  }

  function openMenu() {
    const player = BYL.playerEl();
    if (!player) return;
    if (!menu) buildMenu();
    fillMenu();
    if (menu.parentElement !== player) player.append(menu);
    menu.hidden = false;
    btn?.setAttribute('aria-expanded', 'true');
    setTimeout(() => document.addEventListener('click', outside, true));
  }
  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    btn?.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', outside, true);
  }
  const outside = (e) => !e.composedPath().includes(menu) && !e.composedPath().includes(btn) && closeMenu();

  setInterval(() => chrome.runtime?.id && ensureBtn(), 1000);

  BYL.ambient = { update, ensureBtn };
})();
