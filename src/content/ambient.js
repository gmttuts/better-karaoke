'use strict';

// Ánh sáng nền (ambient light): the colours at the edge of the picture glow
// around the video. A small canvas copies the frame and the browser scales
// and blurs it. Placed where YouTube puts its own ambient mode, so it sits
// behind the player and behind the title and comments under it; in theater
// mode it fills the black bands beside the video. Black bars inside the
// picture get the glow too, from a second copy laid over the video and cut
// to the bars. Off in fullscreen, on
// Shorts and while the tab is hidden. On YouTube's light theme the glow
// tints the white page (multiply) instead of washing it out; theater mode's
// band is black in both themes.
(() => {
  const W = 64; // the frame is this wide on the canvas; the blur hides the rest
  let box = null; // the glow: <div id="byl-ambient"><canvas></div>
  let canvas = null;
  let g = null;
  let inner = null; // the same glow over the video, cut to its black bars
  let ig = null;
  let video = null;
  let frameCb = 0; // requestVideoFrameCallback handle
  let tick = 0; // placement timer
  let last = 0; // time of the last frame drawn
  let fresh = true; // next frame replaces the canvas (after a seek or a new video)
  const listeners = [];
  // Black bars inside the picture itself (a 4:3 clip in a 16:9 file, a film
  // letterboxed): the glow takes its colours from inside them. Fractions of
  // the frame; found by reading a small copy now and then (see bars()).
  let crop = { l: 0, t: 0, r: 1, b: 1 };
  let hole = crop; // where the picture really ends: the bars' glow stops here
  let probe = null;
  let pg = null;
  let probed = 0;
  let readable = true; // false once the frame can't be read (the bars stay as they are)

  const on = () => {
    const s = BYL.settings.value;
    return s.enabled !== false && !!s.ambient && location.pathname === '/watch';
  };

  // Where the glow lives: theater mode puts the player in a full-width black
  // band (the glow paints over the band, under the player); otherwise next to
  // the player, where YouTube keeps #cinematics.
  function home() {
    const bleed = document.getElementById('full-bleed-container');
    if (bleed?.contains(BYL.playerEl())) return bleed;
    return document.getElementById('cinematics-container');
  }

  function build() {
    box = document.createElement('div');
    box.id = 'byl-ambient';
    box.setAttribute('aria-hidden', 'true');
    canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = 36;
    box.append(canvas);
    g = canvas.getContext('2d', { alpha: false });
    inner = document.createElement('div');
    inner.id = 'byl-ambient-in';
    inner.setAttribute('aria-hidden', 'true');
    const ic = document.createElement('canvas');
    inner.append(ic);
    ig = ic.getContext('2d', { alpha: false });
    const css = document.createElement('style');
    css.id = 'byl-ambient-css';
    css.textContent = `
      #byl-ambient { position: absolute; pointer-events: none; z-index: auto; contain: strict; transition: opacity .6s; }
      #byl-ambient-in { position: absolute; pointer-events: none; contain: strict; }
      #byl-ambient canvas, #byl-ambient-in canvas { width: 100%; height: 100%; display: block; }
      html.byl-ambient-on #cinematics { display: none !important; }
      html.byl-ambient-on:not([dark]) #cinematics-container > #byl-ambient { mix-blend-mode: multiply; }`;
    document.head.append(css);
  }

  // Strength 0–100 → opacity; size 0–100 → how far past the picture the glow
  // reaches and how soft it is.
  function look() {
    const s = BYL.settings.value;
    const strength = Math.max(0, Math.min(100, s.ambientStrength ?? 70)) / 100;
    const size = Math.max(0, Math.min(100, s.ambientSize ?? 50)) / 100;
    return { opacity: strength, spread: 0.08 + size * 0.32, blur: 40 + size * 80 };
  }

  function place() {
    if (!on() || document.fullscreenElement || document.hidden) return hideBox();
    const v = BYL.playerEl()?.querySelector('video');
    const where = home();
    if (!v || !where) return hideBox();
    if (v !== video) attach(v);
    if (box.parentElement !== where) where.prepend(box);
    const r = v.getBoundingClientRect();
    if (r.width < 50 || r.height < 30 || !v.videoWidth) return hideBox();
    // Before the first play YouTube keeps the <video> above the player, out
    // of sight, and shows the thumbnail: no glow until the picture is there.
    const p = BYL.playerEl().getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    if (cx < p.left || cx > p.right || cy < p.top || cy > p.bottom) return hideBox();
    box.style.display = '';
    const o = (box.offsetParent || where).getBoundingClientRect();
    const { opacity, spread, blur } = look();
    // Whole pixels, so the two layers meet at the video's edge without a seam.
    const dx = Math.round(r.width * spread);
    const dy = Math.round(r.height * spread);
    Object.assign(box.style, {
      left: Math.round(r.left - o.left) - dx + 'px',
      top: Math.round(r.top - o.top) - dy + 'px',
      width: Math.round(r.width) + 2 * dx + 'px',
      height: Math.round(r.height) + 2 * dy + 'px',
      filter: `blur(${blur}px) saturate(1.4)`,
      opacity: String(opacity),
    });
    const h = Math.max(8, Math.round((W * (crop.b - crop.t) * v.videoHeight) / ((crop.r - crop.l) * v.videoWidth)));
    if (canvas.height !== h) {
      canvas.height = h;
      fresh = true;
    }
    placeInner(v, r, dx, dy, blur, opacity);
    document.documentElement.classList.add('byl-ambient-on');
    if (v.paused || v.ended) draw(v, true);
  }

  // Over the video, the same glow cut to the bars: blurred first, then
  // clipped, so it ends sharp at the edge of the picture.
  function placeInner(v, r, dx, dy, blur, opacity) {
    const parent = v.parentElement;
    const full = hole.l < 0.005 && hole.t < 0.005 && hole.r > 0.995 && hole.b > 0.995;
    if (full || !parent) return inner.remove();
    if (inner.parentElement !== parent || inner.previousElementSibling !== v) v.after(inner);
    const c = parent.getBoundingClientRect();
    const rw = Math.round(r.width);
    const rh = Math.round(r.height);
    const w = rw + 2 * dx;
    const h = rh + 2 * dy;
    // The picture inside the glow box, and the video around it: exactly the
    // video, since past it the glow behind shows and the two would add up.
    const [vl, vt, vr, vb] = [dx, dy, dx + rw, dy + rh];
    const [pl, pt, pr, pb] = [dx + Math.round(hole.l * rw), dy + Math.round(hole.t * rh), dx + Math.round(hole.r * rw), dy + Math.round(hole.b * rh)];
    Object.assign(inner.style, {
      left: Math.round(r.left - c.left) - dx + 'px',
      top: Math.round(r.top - c.top) - dy + 'px',
      width: w + 'px',
      height: h + 'px',
      filter: `blur(${blur}px) saturate(1.4)`,
      opacity: String(opacity),
      clipPath: `path(evenodd, 'M${vl} ${vt}H${vr}V${vb}H${vl}Z M${pl} ${pt}H${pr}V${pb}H${pl}Z')`,
    });
    const ic = ig.canvas;
    if (ic.width !== canvas.width || ic.height !== canvas.height) [ic.width, ic.height] = [canvas.width, canvas.height];
  }

  function hideBox() {
    inner?.remove();
    if (box) box.style.display = 'none';
    document.documentElement.classList.remove('byl-ambient-on');
  }

  // One frame onto the canvas. While playing, the new frame is laid over the
  // last at partial strength, so colours drift instead of flickering on cuts.
  function draw(v, full) {
    if (!g || v.readyState < 2) return;
    try {
      if (full || performance.now() - probed > 1500) bars(v);
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      g.globalAlpha = full || fresh ? 1 : 0.35;
      g.drawImage(v, crop.l * vw, crop.t * vh, (crop.r - crop.l) * vw, (crop.b - crop.t) * vh, 0, 0, canvas.width, canvas.height);
      if (inner.isConnected) ig.drawImage(canvas, 0, 0);
      fresh = false;
    } catch {
      // A frame not ready yet: try again on the next one.
    }
  }

  // Finds black bars in the frame: the rows and columns at its edges where no
  // pixel is brighter than near-black. A dark scene (a fade to black) says
  // nothing and keeps the bars found before.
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
      readable = false;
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
    if (l === PW) return; // all dark
    let r = PW - 1;
    while (r > l && !col(r)) r--;
    let t = 0;
    while (t < PH && !row(t)) t++;
    let b = PH - 1;
    while (b > t && !row(b)) b--;
    // Bars thinner than 3% are noise or a thin frame; keep the edge. The
    // colours come from a step further in, past the soft edge of the bar.
    const cut = (n, size, inset) => (n / size < 0.03 ? 0 : (n + inset) / size);
    const at = (inset) => ({ l: cut(l, PW, inset), t: cut(t, PH, inset), r: 1 - cut(PW - 1 - r, PW, inset), b: 1 - cut(PH - 1 - b, PH, inset) });
    const next = at(3);
    if (next.r - next.l < 0.3 || next.b - next.t < 0.3) return;
    if (Object.keys(next).some((k) => Math.abs(next[k] - crop[k]) > 0.01)) {
      crop = next;
      hole = at(0);
      fresh = true;
    }
  }

  // Draws at most ~30 times a second, and only when the video has a new frame
  // (nothing runs while it is paused).
  function loop(v) {
    if (!v.requestVideoFrameCallback) return;
    const step = (now) => {
      if (v !== video) return;
      frameCb = v.requestVideoFrameCallback(step);
      if (box.style.display === 'none' || now - last < 33) return;
      last = now;
      draw(v);
    };
    frameCb = v.requestVideoFrameCallback(step);
  }

  function attach(v) {
    detach();
    video = v;
    fresh = true;
    crop = hole = { l: 0, t: 0, r: 1, b: 1 };
    const add = (type, fn) => (v.addEventListener(type, fn), listeners.push([type, fn]));
    add('seeked', () => ((fresh = true), draw(v, true)));
    add('loadeddata', () => ((fresh = true), place()));
    add('play', () => place());
    loop(v);
  }

  function detach() {
    if (video) {
      if (frameCb) video.cancelVideoFrameCallback?.(frameCb);
      for (const [type, fn] of listeners) video.removeEventListener(type, fn);
    }
    listeners.length = 0;
    frameCb = 0;
    video = null;
  }

  function start() {
    if (!box) build();
    place();
    if (!tick) tick = setInterval(place, 400);
  }

  function stop() {
    clearInterval(tick);
    tick = 0;
    detach();
    box?.remove();
    inner?.remove();
    document.documentElement.classList.remove('byl-ambient-on');
  }

  // Called when the page or a setting changes.
  function update() {
    if (on()) start();
    else stop();
  }

  document.addEventListener('fullscreenchange', () => tick && place());
  document.addEventListener('visibilitychange', () => tick && place());
  document.addEventListener('yt-navigate-finish', () => {
    fresh = true;
    crop = hole = { l: 0, t: 0, r: 1, b: 1 };
    update();
  });

  BYL.ambient = { update };
})();
