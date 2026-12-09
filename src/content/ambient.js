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
// The settings and their defaults: src/ambient-config.js. Off on Shorts and
// while the tab is hidden; nothing is drawn while the video is paused.
(() => {
  const INNER = 2; // canvases smaller than the video (they brighten its edge)

  let root = null; // #byl-ambient: the layer under the page
  let glow = null; // blurred and filtered: holds the canvases
  let fade = null; // the fade to the page colour, over the glow
  let shade = null; // the shadow around the video
  let noise = null; // "Chống sọc màu": a little grain over the fade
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
  const DEF = BYL.ambientDefaults();
  const num = (k, lo, hi) => Math.max(lo, Math.min(hi, Number(S()[k] ?? DEF[k]) || 0));
  const flag = (k) => (S()[k] ?? DEF[k]) !== false;
  const on = () => S().enabled !== false && !!S().ambient && location.pathname === '/watch';
  const dark = () => document.documentElement.hasAttribute('dark');
  const html = document.documentElement;
  // Each canvas is this much larger than the one above it ("Cỡ viền").
  const edge = () => num('ambientEdge', 2, 30) / 100;
  // Canvas width; the blur hides the low resolution.
  const cw = () => Math.max(32, Math.round((128 * num('ambientRes', 25, 200)) / 100));
  const view = () =>
    document.fullscreenElement ? 'ambientInFullscreen' : document.querySelector('ytd-watch-flexy[theater]') ? 'ambientInTheater' : 'ambientInNormal';

  function build() {
    root = document.createElement('div');
    root.id = 'byl-ambient';
    root.setAttribute('aria-hidden', 'true');
    glow = document.createElement('div');
    glow.className = 'byl-amb-glow';
    fade = document.createElement('canvas');
    fade.className = 'byl-amb-fade';
    fade.width = fade.height = 256;
    noise = document.createElement('div');
    noise.className = 'byl-amb-noise';
    shade = document.createElement('div');
    shade.className = 'byl-amb-shade';
    root.append(glow, fade, noise, shade);
    source = document.createElement('canvas');
    source.width = cw();
    source.height = 72;
    sg = source.getContext('2d', { alpha: false });

    const css = document.createElement('style');
    css.id = 'byl-ambient-css';
    css.textContent = `
      #byl-ambient { position: absolute; top: 0; left: 0; width: 100%; height: 100%; z-index: 0; overflow: clip;
        pointer-events: none; user-select: none; opacity: 0; transition: opacity var(--byl-amb-fadein, 1.5s) ease-out; }
      #byl-ambient.fixed { position: fixed; height: 100vh; }
      #byl-ambient.lit { opacity: 1; }
      #byl-ambient > * { position: absolute; }
      .byl-amb-noise { mix-blend-mode: soft-light; background-size: 128px; }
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
      html.byl-amb[dark] #page-manager.ytd-app { text-shadow: 0 0 2px rgba(0,0,0,var(--byl-amb-text,.35)); }
      html.byl-amb:not([dark]) #page-manager.ytd-app { text-shadow: 0 0 2px rgba(255,255,255,var(--byl-amb-text,.35)); }
      html.byl-amb .html5-video-player { text-shadow: none; }
      /* YouTube's own tints would fight the light: the Like button's
         animation backdrop is the page colour (a dark pill among see-through
         ones), and the description on hover turns a solid colour picked
         from the video (cream on a bright one). Keep both see-through. */
      html.byl-amb .ytSmartImationsContent { background: transparent !important; }
      html.byl-amb[dark] :is(ytd-watch-flexy, ytd-watch-metadata) { --yt-saturated-raised-background: rgba(255,255,255,.2) !important; --yt-saturated-base-background: rgba(255,255,255,.1) !important;
        --yt-saturated-additive-background: rgba(255,255,255,.1) !important; --yt-saturated-text-primary: #f1f1f1 !important; --yt-saturated-text-secondary: #aaa !important; }
      html.byl-amb:not([dark]) :is(ytd-watch-flexy, ytd-watch-metadata) { --yt-saturated-raised-background: rgba(0,0,0,.1) !important; --yt-saturated-base-background: rgba(0,0,0,.05) !important;
        --yt-saturated-additive-background: rgba(0,0,0,.05) !important; --yt-saturated-text-primary: #0f0f0f !important; --yt-saturated-text-secondary: #606060 !important; }
      html.byl-amb.byl-amb-noscroll { scrollbar-width: none; }
      html.byl-amb.byl-amb-noscroll::-webkit-scrollbar { display: none; }`;
    document.head.append(css);
  }

  // Spread → how many canvases: one per EDGE step out, plus the inner ones.
  function relevel() {
    const want = Math.max(2, Math.round(num('ambientSpread', 0, 400) / 100 / edge()) + INNER + 1);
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
    if (!on() || document.hidden || !flag(view())) return hide();
    const player = BYL.playerEl();
    const v = player?.querySelector('video');
    const content = document.querySelector('ytd-app #content');
    if (!v || !content) return hide();
    if (v !== video) attach(v);
    if (root.parentElement !== content) content.prepend(root);
    const radius = parseFloat(getComputedStyle(BYL.isShorts() ? player : document.getElementById('ytd-player') || player).borderRadius) || 0;
    const inset = zoom(v, radius);
    // The picture: the video inside the player (zoomed, it overflows), and
    // within it the part without bars.
    const p = player.getBoundingClientRect();
    const vr = v.getBoundingClientRect();
    const cx = vr.left + vr.width / 2;
    const cy = vr.top + vr.height / 2;
    // Before the first play YouTube keeps the <video> out of sight above the
    // player and shows the thumbnail: no light until the picture is there.
    if (vr.width < 50 || !v.videoWidth || cx < p.left || cx > p.right || cy < p.top || cy > p.bottom) return hide();
    // The part shown: inside the player, inside the zoom's clip, without bars.
    const pic = {
      left: Math.max(p.left, vr.left + Math.max(crop.l, inset) * vr.width),
      top: Math.max(p.top, vr.top + Math.max(crop.t, inset) * vr.height),
      right: Math.min(p.right, vr.left + Math.min(crop.r, 1 - inset) * vr.width),
      bottom: Math.min(p.bottom, vr.top + Math.min(crop.b, 1 - inset) * vr.height),
    };
    root.style.display = '';
    // "Đứng yên khi cuộn trang": the layer stays on the screen, the light where
    // it would be with the page at the top.
    const fixed = S().ambientFixed === true;
    root.classList.toggle('fixed', fixed);
    const o = root.getBoundingClientRect();
    const x = Math.round(pic.left - o.left);
    const y = Math.round(pic.top - (fixed ? -window.scrollY : o.top));
    const w = Math.round(pic.right - pic.left);
    const h = Math.round(pic.bottom - pic.top);
    if (w < 50 || h < 30) return hide();
    html.classList.add('byl-amb');
    html.classList.toggle('byl-amb-head', flag('ambientHeader'));
    html.classList.toggle('byl-amb-noscroll', S().ambientHideScrollbar === true);
    html.style.setProperty('--byl-amb-text', (num('ambientTextShadow', 0, 100) / 100).toFixed(2));
    html.style.setProperty('--byl-amb-panel', (num('ambientPanel', 0, 100) / 100).toFixed(2));
    root.style.setProperty('--byl-amb-fadein', num('ambientFadeIn', 0, 5) + 's');
    relevel();

    // Each level larger by the same number of pixels on every side.
    const steps = levels.length - INNER - 1;
    const step = (edge() * Math.max(w, h)) / 2; // px added per side per level
    for (let i = 0; i < levels.length; i++) {
      const pos = levels.length - 1 - i - INNER; // largest first
      const sx = 1 + (2 * step * pos) / w;
      const sy = 1 + (2 * step * pos) / h;
      levels[i].c.style.transform = sx > 0 && sy > 0 ? `scale(${sx}, ${sy})` : 'scale(0)';
    }
    const reach = step * Math.max(0, steps); // how far past the picture the light goes
    const box = { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' };
    Object.assign(glow.style, box);
    const blur = Math.round(h * 0.0025 * num('ambientBlur', 0, 100));
    const f = [`blur(${blur}px)`];
    for (const [k, name] of [['ambientBrightness', 'brightness'], ['ambientContrast', 'contrast'], ['ambientSaturation', 'saturate']]) {
      const val = num(k, 0, 200);
      if (val !== 100) f.push(`${name}(${val}%)`);
    }
    glow.style.filter = f.join(' ');
    // "Hướng ánh sáng": a side turned off is cut at the picture's edge (the
    // video hides the cut).
    const side = (k) => (flag(k) ? '-100000px' : '0');
    const cut = ['ambientTop', 'ambientRight', 'ambientBottom', 'ambientLeft'].map(side);
    glow.style.clipPath = cut.every((c) => c !== '0') ? '' : `inset(${cut.join(' ')})`;

    // The fade covers the light from just past the picture to its far edge
    // (and the blur past that).
    const pad = reach + blur * 2;
    Object.assign(fade.style, { left: x - pad + 'px', top: y - pad + 'px', width: w + 2 * pad + 'px', height: h + 2 * pad + 'px' });
    drawFade(w, h, pad, reach);
    const grain = num('ambientNoise', 0, 100);
    if (grain) {
      if (!noise.style.backgroundImage) noise.style.backgroundImage = `url(${grainUrl()})`;
      for (const k of ['left', 'top', 'width', 'height']) noise.style[k] = fade.style[k];
    }
    noise.style.display = grain ? '' : 'none';
    noise.style.opacity = ((grain / 100) * 0.6).toFixed(2);

    const shadow = num('ambientShadow', 0, 100);
    const shadowA = num('ambientShadowOpacity', 0, 100) / 100;
    Object.assign(shade.style, box, {
      display: shadow && shadowA ? '' : 'none',
      boxShadow: `0 0 ${Math.round((h * shadow) / 300)}px ${Math.round((h * shadow) / 1200)}px rgba(0,0,0,${(shadowA * (dark() ? 1 : 0.6)).toFixed(2)})`,
      borderRadius: radius + 'px',
    });

    const W = cw();
    const ch = Math.max(8, Math.round((W * (crop.b - crop.t) * v.videoHeight) / ((crop.r - crop.l) * v.videoWidth)));
    if (source.width !== W || source.height !== ch) {
      [source.width, source.height] = [W, ch];
      fresh = true;
    }
    for (const l of levels) if (l.c.width !== W || l.c.height !== ch) [l.c.width, l.c.height] = [W, ch];
    if (v.paused || v.ended || fresh) draw(v, true);
  }

  // The fade to the page colour: clear over the picture and just past it,
  // then rising to solid at the far edge, on all four sides.
  function drawFade(w, h, pad, reach) {
    const FADE_START = num('ambientFadeStart', 0, 100) / 100; // the fade starts this far out
    const FADE_POWER = 16 / (num('ambientFadeCurve', 1, 100) * 0.64); // and rises this steeply
    const key = [w, h, pad, reach, dark(), FADE_START, FADE_POWER].join();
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
      return t <= FADE_START ? 0 : FADE_START >= 1 ? 1 : Math.pow((t - FADE_START) / (1 - FADE_START), FADE_POWER);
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

  // Grey grain, made once: soft-light over the fade breaks up its bands.
  let grain = '';
  function grainUrl() {
    if (grain) return grain;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.random() * 255;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return (grain = c.toDataURL());
  }

  function hide() {
    if (root) {
      root.style.display = 'none';
      root.classList.remove('lit');
    }
    drawn = false;
    unzoom();
    html.classList.remove('byl-amb', 'byl-amb-head', 'byl-amb-noscroll');
  }

  // "Phóng to để bỏ viền đen": the video grows until the bars leave the
  // player; "Cỡ video" shrinks it inside the player, the light around it.
  // Scaled, Chrome no longer rounds it with the player's corners, so the clip
  // rounds it (in the video's own pixels: divided by the scale).
  function zoom(v, radius) {
    const z = S().ambientBars ? Math.min(1.5, 1 / Math.min(crop.r - crop.l, crop.b - crop.t)) : 1;
    const s = z * (num('ambientVideoScale', 50, 100) / 100);
    const scaled = Math.abs(s - 1) > 0.005;
    const want = scaled ? `scale(${s.toFixed(3)})` : '';
    // Cut to its own box, so the bars don't spill over the light beside it.
    const inset = z > 1.01 ? (1 - 1 / z) / 2 : 0;
    const clip = scaled ? `inset(${(inset * 100).toFixed(2)}% round ${(radius / s).toFixed(1)}px)` : '';
    if (v.style.transform !== want) v.style.transform = want;
    if (v.style.clipPath !== clip) v.style.clipPath = clip;
    return inset; // of the video's box on each side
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
      // "Chuyển động mượt": how much of the last frame stays.
      sg.globalAlpha = full || fresh ? 1 : 1 - (num('ambientSmooth', 0, 100) / 100) * 0.9;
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
    if (!flag('ambientBarsDetect')) [next.t, next.b] = [0, 1];
    if (!flag('ambientSideBarsDetect')) [next.l, next.r] = [0, 1];
    if (next.r - next.l < 0.3 || next.b - next.t < 0.3) return;
    if (Object.keys(next).some((k) => Math.abs(next[k] - crop[k]) > 0.01)) {
      crop = next;
      fresh = true;
      fadeKey = '';
    }
  }

  // At most "Giới hạn khung hình" frames a second, and only when the video
  // has a new one.
  function loop(v) {
    if (!v.requestVideoFrameCallback) return;
    const step = (now) => {
      if (v !== video) return;
      frameCb = v.requestVideoFrameCallback(step);
      if (now - last < 1000 / num('ambientFps', 15, 60) - 4) return;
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

  // "Giao diện khi bật ánh sáng", like the reference's Appearance (theme):
  // on the watch page with the light on, the page turns dark (or light); back
  // to YouTube's own theme when the light goes or the page changes.
  let themed = null; // YouTube's theme before we changed it (true = dark)
  function theme(want) {
    const isDark = html.hasAttribute('dark');
    const to = want === 'dark' ? true : want === 'light' ? false : themed;
    if (to === null || to === isDark) {
      if (want !== 'dark' && want !== 'light') themed = null;
      return;
    }
    if (themed === null) themed = isDark;
    const back = to === themed;
    tokens(back ? null : to);
    if (back) themed = null;
    BYL.yt.bridge('theme', { dark: to });
  }
  // A page loaded in one theme carries a ":root:root" block of colours that
  // outranks YouTube's own [dark] / [light] ones (the Subscribe button turned
  // white on white). While switched, the same colours get the other values.
  function tokens(toDark) {
    document.getElementById('byl-amb-theme')?.remove();
    if (toDark === null) return;
    const keys = new Set();
    const to = new Map();
    const from = toDark ? ['[dark]', 'html[dark]'] : [':root', '[light]', 'html[light]'];
    const walk = (rules) => {
      for (const r of rules) {
        if (!r.selectorText) {
          if (r.cssRules) walk(r.cssRules);
          continue;
        }
        const sel = r.selectorText;
        if (sel !== ':root:root' && !from.includes(sel)) continue;
        for (const k of r.style) {
          if (!k.startsWith('--')) continue;
          if (sel === ':root:root') keys.add(k);
          else if (r.style.getPropertyValue(k).trim() !== 'initial') to.set(k, r.style.getPropertyValue(k));
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch {}
    }
    const decl = [...keys].filter((k) => to.has(k)).map((k) => `${k}:${to.get(k)}`);
    const css = document.createElement('style');
    css.id = 'byl-amb-theme';
    // Names drawn in the old theme keep its colour written inline.
    const inline = toDark ? ['rgb(19, 19, 19)', 'rgb(15, 15, 15)'] : ['rgb(241, 241, 241)', 'rgb(255, 255, 255)'];
    const sel = toDark ? 'html[dark]' : 'html:not([dark])';
    css.textContent =
      `${sel}:root:root{${decl.join(';')}}` +
      `${sel} ytd-watch-flexy #below :is(${inline.map((c) => `[style*="color: ${c}"]`).join(',')}){color:inherit!important}`;
    document.head.append(css);
  }

  function start() {
    theme(S().ambientTheme ?? DEF.ambientTheme);
    if (!root) build();
    place();
    if (!tick) tick = setInterval(place, 400);
  }

  function stop() {
    theme('');
    clearInterval(tick);
    tick = 0;
    detach();
    root?.remove();
    drawn = false;
    html.classList.remove('byl-amb', 'byl-amb-head', 'byl-amb-scrolled', 'byl-amb-noscroll');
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
  const folded = new Set(BYL.AMBIENT.filter((sec) => !sec.open).map((sec) => sec.title));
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
      #byl-amb-menu h3 { display: flex; align-items: center; justify-content: space-between; margin: 0; padding: 10px 16px 6px; font-size: 12px; font-weight: 500;
        color: #aaa; text-transform: uppercase; letter-spacing: .4px; cursor: pointer; }
      #byl-amb-menu h3:first-child { cursor: default; }
      #byl-amb-menu h3 + .sec { padding-bottom: 4px; }
      #byl-amb-menu h3:not(:first-child) { border-top: 1px solid rgba(255,255,255,.1); }
      #byl-amb-menu h3:not(:first-child)::after { content: "▾"; font-size: 14px; transition: transform .15s; }
      #byl-amb-menu h3.fold::after { transform: rotate(-90deg); }
      #byl-amb-menu h3.fold + .sec { display: none; }
      #byl-amb-menu label { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 16px; cursor: pointer; }
      #byl-amb-menu label:hover { background: rgba(255,255,255,.08); }
      #byl-amb-menu label.range { flex-wrap: wrap; row-gap: 4px; }
      #byl-amb-menu .rng { display: contents; }
      #byl-amb-menu .rng input { order: 3; flex: 1 0 100%; margin: 0; accent-color: #f00; cursor: pointer; }
      #byl-amb-menu output { color: #aaa; font-variant-numeric: tabular-nums; }
      #byl-amb-menu select { font: inherit; color: #eee; background: rgba(255,255,255,.1); border: 0; border-radius: 6px; padding: 4px 6px; cursor: pointer; }
      #byl-amb-menu select option { background: #222; }
      #byl-amb-menu .sw { appearance: none; width: 34px; height: 14px; border-radius: 7px; background: rgba(255,255,255,.3); position: relative; margin: 0 4px 0 0; cursor: pointer; flex: none; }
      #byl-amb-menu .sw::after { content: ""; position: absolute; top: -3px; left: -4px; width: 20px; height: 20px; border-radius: 50%; background: #bbb;
        box-shadow: 0 1px 3px rgba(0,0,0,.5); transition: left .15s; }
      #byl-amb-menu .sw:checked { background: rgba(255,0,0,.5); }
      #byl-amb-menu .sw:checked::after { left: 18px; background: #f00; }
      #byl-amb-menu label, #byl-amb-menu h3 { transition: opacity .15s; }
      #byl-amb-menu.off label:not([data-amb=ambient]), #byl-amb-menu.off h3:not(:first-child) { opacity: .45; }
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

  // The groups of src/ambient-config.js; all but the first two folded, as
  // left last time. Dragging shows the change at once (no save: storage.sync
  // limits writes), letting go saves.
  function fillMenu() {
    const get = (k) => S()[k] ?? DEF[k];
    const set = (k, v, done) => {
      BYL.settings.value[k] = v;
      if (k === 'ambient') {
        menu.classList.toggle('off', !v);
        ensureBtn();
      }
      if (done) {
        BYL.settings.set({ [k]: v });
        if (k === 'ambient' || k === 'ambientTheme' || k.startsWith('ambientIn')) return update();
      }
      fadeKey = '';
      if (tick) place();
    };
    const rows = [];
    for (const sec of BYL.AMBIENT) {
      const head = document.createElement('h3');
      head.textContent = L(sec.title);
      const box = document.createElement('div');
      box.className = 'sec';
      box.append(...sec.items.map((it) => BYL.ambientControl(it, get, set)));
      if (rows.length) {
        head.classList.toggle('fold', folded.has(sec.title));
        head.addEventListener('click', () => {
          head.classList.toggle('fold');
          if (head.classList.contains('fold')) folded.add(sec.title);
          else folded.delete(sec.title);
        });
      }
      rows.push(head, box);
    }
    const reset = document.createElement('button');
    reset.className = 'reset';
    reset.textContent = L('Đặt lại');
    reset.addEventListener('click', () => {
      const back = { ...DEF };
      delete back.ambient;
      Object.assign(BYL.settings.value, back);
      BYL.settings.set(back).then(() => (update(), fillMenu()));
    });
    rows.push(reset);
    menu.replaceChildren(...rows);
    menu.classList.toggle('off', !S().ambient);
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
