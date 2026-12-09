'use strict';

// Overlay looks: the built-in styles, the 🎨 knobs and how a look is painted
// onto a renderer (the lyrics on the video and in the floating window).
BYL.look = (() => {
  // A look is a plain object of CSS knobs. The built-in styles are just looks;
  // the 🎨 editor changes the knobs and can save the result as a preset.
  // strokeW / tracking are in 1/100 em, dim / bgAlpha / nextScale / scale /
  // margin in percent.
  const KARAOKE_FONT = '"BYL Condensed", "Arial Narrow"';
  const BASE_LOOK = {
    font: '', // Roboto, like YouTube
    weight: 800,
    text: '#ffffff',
    textGrad: true, // white fading to silver, like karaoke discs
    dim: 100, // opacity of the words not sung yet (0: outline only)
    upper: false,
    tracking: 1,
    sung: '#e8212b',
    sung2: '',
    mark: '', // highlighter behind the sung words
    glow: false, // the sung words light up in their colours
    stroke: '#101010',
    sstroke: '#ffffff',
    strokeW: 20,
    shadow: true,
    shape: 'none',
    bg: '#000000',
    bgAlpha: 60,
    layout: 'stagger',
    nextScale: 100,
    scale: 115,
    margin: 10,
    wipe: 'word',
    edge: '', // a second outline outside the first, like anime karaoke
    halo: false, // quầng tối: a soft dark glow round the words, for bright videos
    wedge: 'soft', // mép chạy: the wipe's edge, hard, soft, or soft with a glint
    swap: 'none', // chuyển câu: how the lyrics change to the next line (SWAPS)
    soon: false, // sáng trước: the next word lights up a moment before it is sung
    hold: false, // rung khi ngân: a long held word trembles (per-word timing)
    beat: false, // nhấn từ đầu: the first word of a line big and heavy (文字PV)
    trStyle: 'same', // dòng dịch: like the lyrics, soft (thin, muted) or italic
    trPos: 'below', // dòng dịch above or below the line
    singers: true, // màu ca sĩ: lines marked (Jennie), [女], M: … take that singer's colour
    chorus: false, // chỉ ở điệp khúc: motions and particles only on the chorus
    autoContrast: true, // tự tương phản: a stronger halo when the video behind is bright
    motion: 'none', // chuyển động: how the letters move (MOTIONS)
    unit: 'char', // chuyển theo: letters, words or the whole line move
    particles: 'none', // hạt bay: what flies off the sung words (fx.js)
    fxAmount: 100, // how many of them, in percent
    fxDir: 'auto', // hướng bay: which way they go (fx.js DIR_NAMES)
    fxDist: 100, // độ bay xa, in percent
    fxSize: 100, // cỡ hạt, in percent
    fxSpread: 24, // độ toả: how wide they fan out, in degrees
    fxRandom: 50, // ngẫu nhiên: how much one differs from the next, percent
  };
  const FX_KEYS = BYL.particles?.KEYS || ['none'];
  // Chuyển động, after Japanese / Chinese lyric videos and anime karaoke.
  // The first group moves each letter as it is sung (fast attack, slower
  // settle), the second brings a new line in letter by letter.
  const MOTIONS = [
    ['Theo giọng hát', [['pop', 'Nhún'], ['bounce', 'Bật nảy'], ['wave', 'Sóng'], ['bloom', 'Toả sáng'], ['sparkle', 'Lấp lánh'], ['reveal', 'Hiện theo giọng'], ['type', 'Đánh máy']]],
    ['Khi dòng mới hiện ra', [['mist', 'Sương'], ['drop', 'Rơi'], ['flip', 'Lật'], ['stretch', 'Kéo giãn'], ['glitch', 'Nhiễu'], ['float', 'Mộng'],
      ['ink', 'Mực loang'], ['cover', 'Che lộ'], ['flash', 'Chớp sáng'], ['gather', 'Tụ lại']]],
  ];
  const MOTION_KEYS = ['none', ...MOTIONS.flatMap(([, list]) => list.map(([k]) => k))];
  // Japanese, Chinese and Korean lines get their own mincho / song / myeongjo
  // through :lang() (a line's lang is set from its script), so Chinese never
  // borrows Japanese glyph shapes.
  const SERIF_FONT = 'Georgia, "Hiragino Mincho ProN", "Yu Mincho", "Songti SC", SimSun, serif';
  const BRUSH_FONT = '"Kaiti SC", STKaiti, KaiTi, BiauKai, "Kaiti TC", serif';
  // Khi dòng mới hiện ra: these play when a line comes in (MOTIONS[1]).
  const ENTRY = new Set(['mist', 'drop', 'flip', 'stretch', 'glitch', 'float', 'ink', 'cover', 'flash', 'gather']);
  const MONO_FONT = 'ui-monospace, Menlo, Consolas, monospace';
  // The moving styles share a clean base: plain white words, a dark outline
  // and a soft dark halo, readable on bright videos too.
  const MOVING = { textGrad: false, stroke: '#14101c', sstroke: '#14101c', strokeW: 13, halo: true, soon: true, hold: true, layout: 'center2', nextScale: 70, scale: 110, margin: 12 };
  // Chuyển câu: the lines on screen change all at once (Tức thì, as karaoke
  // always has), or the old block leaves while the new one comes in, each
  // its own way so they never sit on top of each other.
  const SWAPS = [['none', 'Tức thì'], ['fade', 'Mờ dần'], ['up', 'Đẩy lên'], ['left', 'Trượt ngang'], ['zoom', 'Phóng to'], ['blur', 'Nhòe'], ['flip', 'Lật'],
    ['wipe', 'Quét đi'], ['dust', 'Tan thành bụi'], ['to-snow', 'Tan thành tuyết'], ['to-note', 'Hoá nốt nhạc'], ['to-petal', 'Rụng thành hoa'],
    ['to-heart', 'Hoá trái tim'], ['to-bubble', 'Vỡ thành bong bóng'], ['to-ember', 'Hoá đom đóm'], ['to-star', 'Vỡ thành sao'], ['to-confetti', 'Nổ pháo giấy'],
    ['to-feather', 'Hoá lông vũ'], ['to-firework', 'Nổ pháo hoa'], ['to-fx', '✨ Tan theo hạt bay đang chọn']];
  // Chữ thường trắng viền đen; chữ đã hát đổi màu và đổi viền sang trắng, bóng
  // đổ tối phía dưới giữ chữ đọc được trên mọi nền.
  BYL.LOOKS = {
    red: { get name() { return L('Karaoke đỏ'); }, look: {} },
    classic: { get name() { return L('Karaoke xanh dương'); }, look: { sung: '#3346f2' } },
    // KTV 卡拉OK: white words in black, filled blue with a white outline and
    // a glint on the edge; duets go blue / pink / green by singer.
    ktv: { get name() { return L('KTV'); }, look: { textGrad: false, stroke: '#000000', sstroke: '#ffffff', strokeW: 16, sung: '#1e6bff', wedge: 'shine', halo: true } },
    focus: {
      get name() { return L('Nổi bật'); },
      look: { textGrad: false, sung: '#ffe066', sung2: '#ff7aa2', strokeW: 0, layout: 'center2', nextScale: 50, scale: 100, margin: 13 },
    },
    box: {
      get name() { return L('Khung tối'); },
      look: { weight: 700, textGrad: false, sung: '#ffd23f', strokeW: 0, shadow: false, shape: 'box', bg: '#0a0a0e', bgAlpha: 62, layout: 'center2', nextScale: 55, scale: 100, margin: 13 },
    },
    captions: {
      get name() { return L('Phụ đề YouTube'); },
      look: { weight: 500, textGrad: false, sung: '#ffe14d', strokeW: 0, shadow: false, shape: 'lines', bg: '#080808', bgAlpha: 75, layout: 'center2', nextScale: 85, scale: 80, margin: 7 },
    },
    cinema: {
      get name() { return L('Dải điện ảnh'); },
      look: { weight: 600, textGrad: false, sung: '#7fd4ff', strokeW: 0, shape: 'band', bg: '#000000', bgAlpha: 50, layout: 'center2', nextScale: 60, scale: 90, margin: 6 },
    },
    fade: {
      get name() { return L('Sáng dần'); },
      look: { textGrad: false, dim: 45, sung: '#ffffff', strokeW: 0, shadow: false, shape: 'fade', bg: '#000000', bgAlpha: 60, layout: 'center2', nextScale: 75, scale: 115, margin: 12 },
    },
    big: {
      get name() { return L('Chữ lớn'); },
      look: { font: KARAOKE_FONT, weight: 900, textGrad: false, upper: true, stroke: '#000000', sstroke: '#000000', strokeW: 14, sung: '#ffe600', layout: 'single', scale: 175, margin: 36 },
    },
    mini: {
      get name() { return L('Gọn nhẹ'); },
      look: { weight: 600, textGrad: false, sung: '#ffd23f', strokeW: 0, shadow: false, shape: 'pill', layout: 'single', scale: 62, margin: 9 },
    },
    double: {
      get name() { return L('Viền đôi anime'); },
      look: { textGrad: false, stroke: '#1a1030', sstroke: '#401a00', strokeW: 9, edge: '#6b4dff', sung: '#fff27a', layout: 'center2', nextScale: 75, scale: 110, margin: 11 },
    },
    mincho: {
      get name() { return L('Thanh mảnh'); },
      look: { font: SERIF_FONT, weight: 600, textGrad: false, dim: 100, tracking: 4, sung: '#ff8fbd', strokeW: 0, halo: true, layout: 'center2', nextScale: 75, scale: 100, margin: 12 },
    },
    block: {
      get name() { return L('Khối màu'); },
      look: { weight: 900, text: '#111111', textGrad: false, sung: '#ff3d6e', strokeW: 0, shadow: false, shape: 'block', bg: '#ffffff', bgAlpha: 100, layout: 'center2', nextScale: 75, scale: 100, margin: 12 },
    },
    neon: {
      get name() { return L('Neon'); },
      look: { weight: 700, textGrad: false, dim: 80, stroke: '#ff78dc', sstroke: '#ffffff', strokeW: 5, sung: '#ff8ae2', glow: true, halo: true, layout: 'center2', nextScale: 75, scale: 110, margin: 12 },
    },
    // Động
    pop: { get name() { return L('Nhún'); }, look: { ...MOVING, sung: '#ffd23f', motion: 'pop' } },
    wave: { get name() { return L('Sóng'); }, look: { ...MOVING, sung: '#7fd4ff', motion: 'wave' } },
    bloom: { get name() { return L('Toả sáng'); }, look: { ...MOVING, sung: '#ff9ccf', sung2: '#ff5c9a', motion: 'bloom' } },
    sparkle: { get name() { return L('Lấp lánh'); }, look: { ...MOVING, sung: '#ffd84d', motion: 'sparkle' } },
    reveal: { get name() { return L('Hiện theo giọng'); }, look: { ...MOVING, sung: '#ffe066', nextScale: 65, motion: 'reveal' } },
    type: { get name() { return L('Đánh máy'); }, look: { ...MOVING, font: MONO_FONT, weight: 700, sung: '#7dffb0', motion: 'type', wedge: 'hard' } },
    mist: { get name() { return L('Sương'); }, look: { ...MOVING, dim: 92, sung: '#7cc8ff', motion: 'mist' } },
    drop: { get name() { return L('Rơi'); }, look: { ...MOVING, sung: '#ffe066', motion: 'drop' } },
    flip: { get name() { return L('Lật'); }, look: { ...MOVING, sung: '#ff9e5e', motion: 'flip' } },
    stretch: { get name() { return L('Kéo giãn'); }, look: { ...MOVING, sung: '#9effc6', motion: 'stretch' } },
    bounce: { get name() { return L('Douyin'); }, look: { ...MOVING, weight: 900, stroke: '#000000', sstroke: '#000000', strokeW: 18, sung: '#ffe600', motion: 'bounce', unit: 'word' } },
    glitch: { get name() { return L('Nhiễu'); }, look: { ...MOVING, weight: 900, sung: '#00f0ff', motion: 'glitch', wedge: 'hard' } },
    float: {
      get name() { return L('Mộng'); },
      look: { ...MOVING, font: SERIF_FONT, weight: 600, text: '#fff0d7', dim: 95, tracking: 4, sung: '#ffc44d', sung2: '#e9853a', stroke: '#2a1a08', sstroke: '#2a1a08', strokeW: 11, scale: 100, motion: 'float' },
    },
    // Hạt bay (fx.js)
    // 古风: brush letters, cinnabar ink, lines that spread in like ink.
    gufeng: { get name() { return L('Cổ phong'); }, look: { ...MOVING, font: BRUSH_FONT, weight: 400, text: '#f6ecd6', sung: '#ff5a45', stroke: '#2a1408', sstroke: '#2a1408', strokeW: 7, tracking: 6, scale: 120, motion: 'ink', } },
    cover: { get name() { return L('Che lộ'); }, look: { ...MOVING, weight: 900, sung: '#ff3d6e', motion: 'cover', beat: true } },
    flash: { get name() { return L('Chớp sáng'); }, look: { ...MOVING, weight: 900, sung: '#ffe14d', motion: 'flash' } },
    gather: { get name() { return L('Tụ lại'); }, look: { ...MOVING, sung: '#7dffe1', motion: 'gather' } },
    sakura: { get name() { return L('Hoa anh đào'); }, look: { ...MOVING, sung: '#ffb3cc', particles: 'petal', fxDir: 'downRight', fxDist: 170 } },
    feather: { get name() { return L('Lông vũ'); }, look: { ...MOVING, font: SERIF_FONT, weight: 700, tracking: 3, sung: '#9fc2ff', particles: 'feather', fxAmount: 80 } },
    hearts: { get name() { return L('Trái tim'); }, look: { ...MOVING, sung: '#ff5c8a', motion: 'pop', particles: 'heart' } },
    bubbles: { get name() { return L('Bong bóng'); }, look: { ...MOVING, sung: '#8fe3ff', motion: 'wave', particles: 'bubble' } },
    snow: { get name() { return L('Tuyết'); }, look: { ...MOVING, sung: '#8fd0ff', particles: 'snow', fxDir: 'downLeft', fxDist: 140 } },
    fireflies: { get name() { return L('Đom đóm'); }, look: { ...MOVING, sung: '#ffd36b', particles: 'ember' } },
    confetti: { get name() { return L('Pháo giấy'); }, look: { ...MOVING, weight: 900, sung: '#ffe14d', motion: 'pop', particles: 'confetti', fxAmount: 70 } },
    notes: { get name() { return L('Nốt nhạc'); }, look: { ...MOVING, sung: '#b69cff', motion: 'wave', particles: 'note' } },
    stardust: { get name() { return L('Sao rơi'); }, look: { ...MOVING, sung: '#ffd84d', particles: 'stardust' } },
    fireworks: { get name() { return L('Pháo hoa'); }, look: { ...MOVING, weight: 900, sung: '#ff6b6b', sung2: '#ffd93d', particles: 'firework' } },
    wind: { get name() { return L('Tan theo gió'); }, look: { ...MOVING, sung: '#7fe3ff', particles: 'dust' } },
  };
  // Padding inside the box / pill, in 1/100 em (top, right, bottom, left).
  // Left unset, each shape keeps its own default.
  const PAD_KEYS = ['padT', 'padR', 'padB', 'padL'];
  const SHAPE_PAD = { box: [35, 90, 45, 90], pill: [20, 80, 20, 80], band: [30, 0, 35, 0], lines: [6, 30, 10, 30], fade: [0, 0, 0, 0], block: [0, 12, 2, 12], none: [0, 0, 0, 0] };
  const padOf = (look, k) => look[k] ?? (SHAPE_PAD[look.shape] || SHAPE_PAD.none)[PAD_KEYS.indexOf(k)];
  // Labels go through L() where they're shown.
  const FONTS = [
    [KARAOKE_FONT, 'Chữ hẹp karaoke'],
    ['', 'Roboto (như YouTube)'],
    ['Arial, sans-serif', 'Arial'],
    ['Tahoma, sans-serif', 'Tahoma'],
    ['Verdana, sans-serif', 'Verdana'],
    ['"Trebuchet MS", sans-serif', 'Trebuchet'],
    ['Georgia, serif', 'Georgia (có chân)'],
    ['"Times New Roman", serif', 'Times New Roman'],
    ['"Comic Sans MS", cursive', 'Comic Sans'],
    [SERIF_FONT, 'Có chân thanh (hợp lời Nhật, Trung)'],
    [MONO_FONT, 'Máy đánh chữ'],
    [BRUSH_FONT, 'Thư pháp (Cổ phong)'],
  ];

  // Roboto Condensed (bundled, Vietnamese subset included) for the karaoke
  // looks. Loaded through FontFace from bytes so YouTube's CSP doesn't apply.
  const FONT_FILES = [
    ['rc-latin', 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'],
    ['rc-latin-ext', 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF'],
    ['rc-vietnamese', 'U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB'],
  ];
  let fontBytes = null;
  async function loadFont(win) {
    try {
      fontBytes ||= Promise.all(FONT_FILES.map(([f]) => fetch(chrome.runtime.getURL(`fonts/${f}.woff2`)).then((r) => r.arrayBuffer())));
      const bufs = await fontBytes;
      for (let i = 0; i < bufs.length; i++) {
        const face = new win.FontFace('BYL Condensed', bufs[i].slice(0), { weight: '700 900', unicodeRange: FONT_FILES[i][1] });
        win.document.fonts.add(await face.load());
      }
    } catch (err) {
      console.debug('[Better Karaoke] font', err);
    }
  }

  const presetLook = (key) => {
    if (key?.startsWith('u:')) {
      const p = (BYL.settings.value.overlayPresets || []).find((x) => 'u:' + x.name === key);
      if (p) return p.look;
    }
    return (BYL.LOOKS[key] || BYL.LOOKS.classic).look;
  };

  const rgba = (hex, alpha) => {
    const n = parseInt(String(hex).replace('#', ''), 16) || 0;
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha / 100})`;
  };

  const OVERLAY_CSS = `
    :host { all: initial; position: absolute; left: 0; right: 0; bottom: max(var(--my, 13%), var(--lift, 0px)); z-index: 59; pointer-events: none;
      display: flex; justify-content: center; font-family: var(--font, Roboto), Roboto, Arial, sans-serif; }
    :host([data-pos=top]) { bottom: auto; top: var(--my, 13%); }
    :host([data-pip]) { position: absolute; inset: 0; align-items: center; }
    .ov { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; max-width: 90%; text-align: center; }
    :host([data-pip]) .ov { max-width: 94%; }
    .ov:empty { display: none; }
    .l { line-height: 1.22; letter-spacing: var(--ls, .01em); font-weight: var(--wt, 800); color: var(--text, #fff);
      paint-order: stroke fill; -webkit-text-stroke: var(--sw, 0) var(--stroke, #000); filter: var(--shadow, none); }
    .w { position: relative; display: inline-block; white-space: pre; }
    /* Silver sheen sits on its own layer over the outlined text: on the text
       itself the transparent fill would let the stroke show through. */
    :host([data-tgrad]) .w::before { content: attr(data-t); position: absolute; left: 0; top: 0; -webkit-text-stroke: 0;
      background: linear-gradient(180deg, var(--text) 40%, #bfc3cc); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .w .f { position: absolute; left: 0; top: 0; color: var(--sung); -webkit-text-stroke-color: var(--sstroke); text-shadow: none;
      clip-path: inset(-20% calc(100% - var(--p, 0%)) -20% -20%); }
    /* The sung layer's outline pokes out past the word box, so an unsung word
       would show a sliver of it at its left edge: hide it until it starts. */
    .w:not(.s) .f { visibility: hidden; }
    /* Mép chạy mềm: a mask with a soft edge instead of the hard clip. The
       layer is padded so outlines and accents past the word box still show;
       --pf is how far the voice is through the word (0-1). */
    :host([data-wedge]) .w .f { clip-path: none; left: -.15em; top: -.25em; padding: .25em .15em;
      -webkit-mask-image: linear-gradient(90deg, #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em)));
      mask-image: linear-gradient(90deg, #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em))); }
    :host([data-wedge][data-grad]) .w .f::after { left: .15em; top: .25em; }
    :host([data-wedge][data-mark]) .w .f { background-clip: content-box; -webkit-background-clip: content-box; box-shadow: none; }
    /* Vệt sáng: a white glint rides the edge, like a KTV wipe. */
    :host([data-wedge=shine]) .w.s:not(.d) .f::before { content: attr(data-t); position: absolute; left: .15em; top: .25em; color: #fff; -webkit-text-stroke: 0;
      -webkit-mask-image: linear-gradient(90deg, transparent calc(var(--pf, 0) * (100% + .3em) - .6em), #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em) - .1em));
      mask-image: linear-gradient(90deg, transparent calc(var(--pf, 0) * (100% + .3em) - .6em), #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em) - .1em)); }
    /* Sáng trước: the next word lifts and brightens a moment before. */
    :host([data-soon]) .w { transition: transform .12s ease-out, filter .12s; }
    :host([data-soon]) .w.soon:not(.s) { transform: translateY(-.04em) scale(1.05); filter: brightness(1.3); }
    /* Rung khi ngân: a held word trembles and glows while it lasts. */
    :host([data-hold]) .hold { animation: byl-vib .14s linear infinite alternate; }
    :host([data-hold]) .hold .f { filter: drop-shadow(0 0 .12em var(--sung)); }
    @keyframes byl-vib { from { translate: 0 -.025em; } to { translate: 0 .025em; } }
    /* Chuyển câu: the block just shown (.ov.out, copied where it stood)
       leaves while the new one (.ov.sw) comes in, a beat later. */
    .ov.out { position: absolute; z-index: 1; margin: 0; max-width: none; pointer-events: none; }
    :host([data-swap=fade]) .ov.out { animation: byl-o-fade .18s ease-in both; }
    :host([data-swap=fade]) .ov.sw { animation: byl-i-fade .25s .1s ease-out both; }
    @keyframes byl-o-fade { to { opacity: 0; } }
    @keyframes byl-i-fade { from { opacity: 0; } }
    :host([data-swap=up]) .ov.out { animation: byl-o-up .28s cubic-bezier(.5,0,.75,0) both; }
    :host([data-swap=up]) .ov.sw { animation: byl-i-up .34s .06s cubic-bezier(.2,.7,.3,1) both; }
    @keyframes byl-o-up { to { opacity: 0; transform: translateY(-.8em); } }
    @keyframes byl-i-up { from { opacity: 0; transform: translateY(.8em); } }
    :host([data-swap=left]) .ov.out { animation: byl-o-left .28s cubic-bezier(.5,0,.75,0) both; }
    :host([data-swap=left]) .ov.sw { animation: byl-i-left .34s .06s cubic-bezier(.2,.7,.3,1) both; }
    @keyframes byl-o-left { to { opacity: 0; transform: translateX(-1.5em); } }
    @keyframes byl-i-left { from { opacity: 0; transform: translateX(1.5em); } }
    :host([data-swap=zoom]) .ov.out { animation: byl-o-zoom .25s ease-in both; }
    :host([data-swap=zoom]) .ov.sw { animation: byl-i-zoom .32s .15s cubic-bezier(.2,.8,.3,1.2) both; }
    @keyframes byl-o-zoom { to { opacity: 0; transform: scale(1.15); } }
    @keyframes byl-i-zoom { from { opacity: 0; transform: scale(.85); } }
    :host([data-swap=blur]) .ov.out { animation: byl-o-blur .25s ease-in both; }
    :host([data-swap=blur]) .ov.sw { animation: byl-i-blur .32s .1s ease-out both; }
    @keyframes byl-o-blur { to { opacity: 0; filter: blur(.2em); } }
    @keyframes byl-i-blur { from { opacity: 0; filter: blur(.2em); } }
    :host([data-swap=flip]) .ov.out { animation: byl-o-flip .22s ease-in both; transform-origin: 50% 0; }
    :host([data-swap=flip]) .ov.sw { animation: byl-i-flip .3s .14s cubic-bezier(.2,.8,.3,1) both; transform-origin: 50% 100%; }
    @keyframes byl-o-flip { to { opacity: 0; transform: perspective(12em) rotateX(80deg); } }
    @keyframes byl-i-flip { from { opacity: 0; transform: perspective(12em) rotateX(-80deg); } }
    :host([data-swap=wipe]) .ov.out { animation: byl-o-wipe .25s cubic-bezier(.7,0,.84,0) both; }
    :host([data-swap=wipe]) .ov.sw { animation: byl-i-wipe .3s .2s cubic-bezier(.16,1,.3,1) both; }
    @keyframes byl-o-wipe { from { clip-path: inset(-30% -10%); } to { clip-path: inset(-30% -10% -30% 105%); } }
    @keyframes byl-i-wipe { from { clip-path: inset(-30% 105% -30% -10%); } to { clip-path: inset(-30% -10%); } }
    /* Tan thành…: the sung line comes apart letter by letter (.dz, each with
       its own way out in --zx/--zy/--zr/--zs, its turn in --dl), each letter
       giving off particles as it goes; the other lines just fade. The new
       block comes in behind the wave. */
    .ov.out.dz .l:not(.cur):not(.tr) { animation: byl-o-fade .15s ease-in both; }
    .ov.out .wd, .ov.out .w > * { animation: none !important; }
    .ov.out.dz .w { display: inline-block; animation: byl-dz var(--zd, .4s) var(--dl, 0s) cubic-bezier(.45,0,.9,.6) both !important; }
    @keyframes byl-dz {
      30% { filter: blur(0) saturate(var(--zsat, 1)) brightness(var(--zl, 1)); }
      to { opacity: 0; transform: translate(var(--zx, 0), var(--zy, 0)) rotate(var(--zr, 0deg)) scale(var(--zs, 1)); filter: blur(var(--zb, 0)) saturate(var(--zsat, 1)) brightness(var(--zl, 1)); } }
    .ov.sw.dz { animation: byl-i-dz .28s .32s ease-out both; }
    @keyframes byl-i-dz { from { opacity: 0; transform: translateY(.15em); } }
    /* Chuyển màu: the gradient on its own layer over the sung word, like the
       silver sheen: on the word itself its outline would cover the colours. */
    :host([data-grad]) .w .f::after { content: attr(data-t); position: absolute; left: 0; top: 0; -webkit-text-stroke: 0;
      background: linear-gradient(90deg, var(--sung), var(--sung2)); -webkit-background-clip: text; background-clip: text; color: transparent; }
    :host([data-grad][data-mark]) .w .f::after { content: none; }
    .prev, .next { font-size: var(--next, .8em); }
    .prev { opacity: .6; margin-bottom: .15em; }
    .next { opacity: .8; margin-top: .2em; }
    .tr { font-size: var(--trs, .7em); margin-top: .1em; }
    /* Dòng dịch: soft (thin, muted, a lighter outline) or italic, so the
       lyrics, a translation and a romanization don't all shout at once. */
    :host([data-trstyle=soft]) .tr, :host([data-trstyle=italic]) .tr { font-weight: 500; color: rgba(255,255,255,.88); -webkit-text-stroke-width: calc(var(--sw, 0em) * .5); }
    :host([data-trstyle=italic]) .tr { font-style: italic; }
    :host([data-trpos=above]) .tr { order: -1; margin: 0 0 .1em; }
    :host([data-trpos=above][data-layout=stagger]) .ov.flip .tr { order: 2; }
    :host([data-trpos=above][data-layout=stagger]) .ov.flip .cur { order: 3; }
    /* The script's own fonts: mincho / song / myeongjo for the serif look. */
    :host([data-serif]) .l:lang(ja) { font-family: Georgia, "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "Noto Serif JP", serif; }
    :host([data-serif]) .l:lang(zh) { font-family: Georgia, "Songti SC", STSong, "Noto Serif SC", SimSun, serif; }
    :host([data-serif]) .l:lang(ko) { font-family: Georgia, AppleMyungjo, "Nanum Myeongjo", "Noto Serif KR", serif; }
    :host([data-serif]) .l:is(:lang(ja), :lang(zh)) { letter-spacing: calc(var(--ls) + .08em); }
    .hint { font-size: .45em; color: #fff; opacity: .85; -webkit-text-stroke: 0; filter: none; text-shadow: 0 1px 3px #000; font-weight: 500; font-family: Roboto, Arial, sans-serif; }

    :host([data-shape=box]) .ov { background: var(--bg); backdrop-filter: blur(6px); padding: var(--pad); border-radius: .45em; }
    /* Phủ mờ: a shade rising from the bottom of the video (from the top when
       the lyrics are on top), the words float on it without a box. */
    :host([data-shape=fade])::before { content: ''; position: absolute; left: -100vmax; right: -100vmax; top: -1.8em; bottom: -100vmax; z-index: -1;
      background: linear-gradient(transparent, var(--bg) 1.8em); }
    :host([data-shape=fade][data-pos=top])::before { top: -100vmax; bottom: -1.8em; background: linear-gradient(var(--bg) calc(100% - 1.8em), transparent); }
    :host([data-upper]) .l { text-transform: uppercase; }
    :host([data-glow]) .w .f { filter: drop-shadow(0 0 .05em #fff) drop-shadow(0 0 .14em var(--sung)) drop-shadow(0 0 .4em var(--sung2)); }
    /* Bút dạ quang: the sung part gets a marker behind it, swept with the words. */
    :host([data-mark]) .w .f { background: var(--mark); -webkit-background-clip: border-box; background-clip: border-box; color: var(--sung);
      border-radius: .08em; box-shadow: 0 0 0 .04em var(--mark); }
    :host([data-shape=pill]) .ov { background: var(--bg); padding: var(--pad); border-radius: 999px; }
    /* Dải ngang: a band across the whole video, like film subtitles. The
       shadow spreads sideways and the player clips it at its edges. */
    :host([data-shape=band]) .ov { background: var(--bg); padding: var(--pad); box-shadow: 0 0 0 100vmax var(--bg); clip-path: inset(0 -100vmax); }
    /* Từng dòng: each line on its own box, like YouTube captions. */
    :host([data-shape=lines]) .l { width: fit-content; max-width: 100%; background: var(--bg); padding: var(--pad); border-radius: .2em; }
    :host([data-shape=lines][data-layout=stagger]) .next, :host([data-shape=lines][data-layout=stagger]) .ov.flip .cur,
    :host([data-shape=lines][data-layout=stagger]) .ov.flip .tr { margin-left: auto; }

    /* So le: classic karaoke machine, two lines that take turns */
    :host([data-layout=stagger]) .ov { align-items: stretch; min-width: min(60%, 18em); }
    :host([data-layout=stagger]) .prev { display: none; }
    :host([data-layout=stagger]) .cur { text-align: left; }
    :host([data-layout=stagger]) .next { text-align: right; opacity: 1; margin-top: .15em; }
    :host([data-layout=stagger]) .ov.flip .cur { text-align: right; order: 2; margin-top: .15em; }
    :host([data-layout=stagger]) .ov.flip .next { text-align: left; order: 1; margin-top: 0; }
    :host([data-layout=stagger]) .tr { text-align: left; }
    :host([data-layout=stagger]) .ov.flip .tr { text-align: right; order: 3; }
    :host([data-layout=center2]) .prev { display: none; }
    :host([data-layout=single]) .prev, :host([data-layout=single]) .next { display: none; }
    /* Cuộn: three lines that slide up as the song moves on (CapCut / Douyin). */
    :host([data-layout=scroll]) .prev { opacity: .5; }
    :host([data-layout=scroll]) .next { opacity: .6; }
    .ov.slide { animation: byl-slide .35s cubic-bezier(.2,.7,.3,1); }
    @keyframes byl-slide { from { transform: translateY(var(--dy, 0)); } }
    /* Chữ dọc: Japanese / Chinese written top to bottom at the right edge;
       the wipe runs down. */
    :host([data-layout=vertical]) { left: auto; right: 3%; top: 7%; bottom: 7%; align-items: flex-start; }
    :host([data-layout=vertical]) .ov { writing-mode: vertical-rl; max-width: none; max-height: 100%; }
    :host([data-layout=vertical]) .prev { display: none; }
    :host([data-layout=vertical]) .l { margin: 0 .1em; }
    :host([data-layout=vertical]) .w .f { clip-path: inset(-20% -20% calc(100% - var(--p, 0%)) -20%); }
    :host([data-layout=vertical][data-wedge]) .w .f { left: -.25em; top: -.15em; padding: .15em .25em;
      -webkit-mask-image: linear-gradient(180deg, #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em)));
      mask-image: linear-gradient(180deg, #000 calc(var(--pf, 0) * (100% + .3em) - .3em), transparent calc(var(--pf, 0) * (100% + .3em))); }
    :host([data-layout=vertical][data-wedge][data-grad]) .w .f::after { left: .25em; top: .15em; }
    :host([data-layout=vertical][data-wedge=shine]) .w.s:not(.d) .f::before { display: none; }

    /* Khối từng từ: each word on its own block, its shadow in the sung colour. */
    :host([data-shape=block]) .wd { background: var(--bg); padding: var(--pad); margin: 0 .05em; box-shadow: .12em .12em 0 var(--sung); }
    :host([data-shape=block]) .l:not(.cur) .wd { box-shadow: none; margin: 0; }

    /* ----- Chuyển động. With a motion the sung line is split into letters
       (.wd > .w.c), each with its own wipe, --i its place in the line. ----- */
    .wd { display: inline-block; white-space: pre; }
    /* Cả dòng: the box round the line's words. */
    .lu { position: relative; display: inline-block; white-space: normal; }
    /* Theo giọng hát: a letter moves when the voice reaches it. Fast attack,
       slower settle, peak on the start of the letter. A word moves less than
       a letter, the whole line less again. */
    :host { --pk: 1.16; }
    :host([data-unit=word]) { --pk: 1.1; }
    :host([data-unit=line]) { --pk: 1.03; }
    :host([data-motion=pop]) .c.s { animation: byl-pop .3s both; transform-origin: 50% 100%; }
    @keyframes byl-pop { 0% { transform: none; } 15% { transform: translateY(-.06em) scale(var(--pk)); animation-timing-function: cubic-bezier(.3,.6,.4,1); } 100% { transform: none; } }
    /* Bật nảy (Douyin): words wait faint, each bounces in as it is sung. */
    :host([data-motion=bounce]) .cur .c:not(.s) { opacity: .55; }
    :host([data-motion=bounce]) .c.s { animation: byl-bounce .32s both; transform-origin: 50% 70%; }
    @keyframes byl-bounce { 0% { transform: scale(.3); } 60% { transform: scale(1.15); } 100% { transform: none; } }
    :host([data-motion=wave]) .c.s { animation: byl-wave .45s both; }
    @keyframes byl-wave { 0% { transform: none; } 18% { transform: translateY(-.16em); animation-timing-function: cubic-bezier(.3,.6,.4,1); } 100% { transform: none; } }
    :host([data-motion=bloom]) .c.s .f { animation: byl-bloom .8s ease-out both; }
    @keyframes byl-bloom { 0% { text-shadow: none; } 20% { text-shadow: 0 0 .3em var(--sung2), 0 0 .8em var(--sung2); } 100% { text-shadow: none; } }
    /* Lấp lánh: two little sparks fly off a letter as it is sung. */
    :host([data-motion=sparkle]) .c.s .b::before, :host([data-motion=sparkle]) .c.s .b::after { content: '✦'; position: absolute; left: 50%; top: 10%;
      font-size: .32em; color: var(--sung); -webkit-text-stroke: 0; text-shadow: 0 0 .4em var(--sung2); animation: byl-spark .8s ease-out both; }
    :host([data-motion=sparkle]) .c.s .b::after { animation: byl-spark2 .9s ease-out both; }
    @keyframes byl-spark { from { opacity: 1; transform: translate(-50%, 0) scale(.6); } to { opacity: 0; transform: translate(-160%, -180%) scale(1.2) rotate(90deg); } }
    @keyframes byl-spark2 { from { opacity: 1; transform: translate(-50%, 0) scale(.5); } to { opacity: 0; transform: translate(80%, -220%) scale(1) rotate(-120deg); } }
    /* Hiện theo giọng / Đánh máy: the letters not sung yet stay faint (never
       hidden: a singer reads ahead), each comes up as it is sung. */
    :host([data-motion=reveal]) .cur .c { opacity: .3; transform: translateY(.15em); transition: opacity .2s, transform .3s cubic-bezier(.2,.8,.2,1); }
    :host([data-motion=reveal]) .cur .c.s { opacity: 1; transform: none; }
    :host([data-motion=reveal]) .next { opacity: .5; }
    :host([data-motion=type]) .cur .c:not(.s) { opacity: .3; }
    :host([data-motion=type]) .cur .c.last::after { content: ''; position: absolute; right: -.08em; top: .15em; bottom: .15em; width: .07em; background: var(--sung); }
    /* Khi dòng mới hiện ra: a line's letters come in one by one when it gets
       becomes the one sung (.in), the whole line in at most ~.4s however
       long it is (--n letters). */
    .l.in .c { animation-delay: min(calc(var(--i) * 28ms), calc(var(--i) * 380ms / var(--n, 1))); }
    :host([data-motion=mist]) .l.in .c { animation-name: byl-mist; animation-duration: .45s; animation-timing-function: cubic-bezier(.2,.7,.2,1); animation-fill-mode: both; }
    @keyframes byl-mist { from { opacity: var(--o0, 0); filter: blur(.15em); transform: translateY(.12em); } }
    :host([data-motion=drop]) .l.in .c { animation-name: byl-drop; animation-duration: .45s; animation-timing-function: cubic-bezier(.16,1,.3,1); animation-fill-mode: both; }
    @keyframes byl-drop { from { opacity: var(--o0, 0); transform: translateY(-.6em); } }
    :host([data-motion=flip]) .l.in { perspective: 8em; }
    :host([data-motion=flip]) .l.in .c { animation-name: byl-flip; animation-duration: .4s; animation-timing-function: cubic-bezier(.2,.8,.2,1); animation-fill-mode: both;
      transform-origin: 50% 100%; backface-visibility: hidden; }
    @keyframes byl-flip { from { opacity: var(--o0, 0); transform: rotateX(-95deg); } }
    :host([data-motion=stretch]) .l.in .c { animation-name: byl-stretch; animation-duration: .45s; animation-timing-function: cubic-bezier(.2,.8,.2,1); animation-fill-mode: both; transform-origin: 0 50%; }
    @keyframes byl-stretch { from { opacity: var(--o0, 0); transform: translateX(-.6em) scaleX(1.6); } }
    /* Nhiễu: one short glitch as the line comes in, then it stays clean. */
    :host([data-motion=glitch]) .l.in { animation: byl-glitch .32s steps(1) both; }
    @keyframes byl-glitch { 0% { opacity: 0; }
      10% { opacity: 1; transform: translateX(-.08em) skewX(-12deg); text-shadow: .06em 0 #ff0050, -.06em 0 #00f0ff; clip-path: inset(10% 0 55% 0); }
      25% { transform: translateX(.1em); clip-path: inset(50% 0 10% 0); text-shadow: -.08em 0 #ff0050, .08em 0 #00f0ff; }
      40% { transform: none; clip-path: inset(0); text-shadow: .03em 0 #ff0050, -.03em 0 #00f0ff; }
      60%, 100% { transform: none; clip-path: none; text-shadow: none; } }
    :host([data-motion=glitch]) .c.s { animation: byl-glc .18s steps(1) both; }
    @keyframes byl-glc { 0% { transform: translate(.05em, -.04em); } 50% { transform: translate(-.04em, .03em); } 100% { transform: none; } }
    /* Mộng: the line rises out of a haze (blur only at the start). */
    :host([data-motion=float]) .l.in { animation: byl-float .7s cubic-bezier(.2,.7,.2,1) both; }
    @keyframes byl-float { from { opacity: var(--o0, 0); transform: translateY(.5em); } }
    :host([data-motion=float]) .l.in .c { animation: byl-haze .4s ease-out both; }
    @keyframes byl-haze { from { filter: blur(.15em); } }
    /* Chỉ ở điệp khúc: verses stay still, the chorus (.ch) moves. */
    :host([data-chorus]) .l:not(.ch):not(.next), :host([data-chorus]) .l:not(.ch):not(.next) .c, :host([data-chorus]) .l:not(.ch) .wd { animation: none !important; }
    :host([data-chorus]) .l.next:not(.ch) { opacity: .8; }
    :host([data-chorus]) .l.next:not(.ch) .c { animation: none !important; }
    /* Tự tương phản: the video behind the words is bright (sampled now and
       then): a wider dark halo and stronger side lines. */
    :host([data-bright]) .l { filter: var(--shadow, none) drop-shadow(0 0 .22em rgba(0,0,0,.7)); }
    :host([data-bright]) .next, :host([data-bright]) .prev { opacity: .95; }
    /* Máy chậm: particles and glows get lighter while frames drop. */
    :host([data-lite]) .pt svg, :host([data-lite]) .pt.shine svg { filter: none; }
    :host([data-lite]) .pt.glow, :host([data-lite]) .pt.dot { box-shadow: none; }
    :host([data-lite]) .hold .f { filter: none; }
    /* Mực loang: each letter spreads in like ink on paper. */
    :host([data-motion=ink]) .l.in .c { animation-name: byl-ink; animation-duration: .6s; animation-timing-function: cubic-bezier(.2,.7,.2,1); animation-fill-mode: both; }
    @keyframes byl-ink { from { opacity: var(--o0, 0); filter: blur(.15em); transform: scale(1.18); } }
    /* Che lộ (図形で隠して登場): a bar in the sung colour sweeps over the line
       and leaves the words behind it. */
    :host([data-motion=cover]) .l.in { position: relative; }
    :host([data-motion=cover]) .l.in::after { content: ''; position: absolute; inset: .12em -.1em; background: var(--sung); transform-origin: left;
      animation: byl-cover .5s cubic-bezier(.77,0,.18,1) both; }
    @keyframes byl-cover { 0% { transform: scaleX(0); transform-origin: left; } 50% { transform: scaleX(1); transform-origin: left; }
      50.01% { transform: scaleX(1); transform-origin: right; } 100% { transform: scaleX(0); transform-origin: right; } }
    :host([data-motion=cover]) .l.in .c { animation: byl-cover-in .5s steps(1) both; }
    @keyframes byl-cover-in { 0% { opacity: var(--o0, 0); } 50% { opacity: 1; } }
    /* Chớp sáng: one inverted flash as the line comes in. */
    :host([data-motion=flash]) .l.in { animation: byl-flash .2s steps(1) both; }
    @keyframes byl-flash { 0% { filter: invert(1); transform: scale(1.06); } 50% { filter: invert(1) brightness(1.6); transform: none; } 100% { filter: var(--shadow, none); } }
    /* Tụ lại: letters fly in from scattered places (--sx --sy --sr, set
       when the line is built). */
    :host([data-motion=gather]) .l.in .c { animation-name: byl-gather; animation-duration: .55s; animation-timing-function: cubic-bezier(.16,1,.3,1); animation-fill-mode: both; }
    @keyframes byl-gather { from { opacity: var(--o0, 0); transform: translate(var(--sx, 0), var(--sy, 0)) rotate(var(--sr, 0)); } }
    /* Nhấn từ đầu: the first word of a line set big and heavy, with a beat. */
    :host([data-beat]) .l:is(.cur, .next) > .wd:first-child, :host([data-beat]) .l:is(.cur, .next) > .lu > .wd:first-child { font-size: 1.3em; font-weight: 900; }
    :host([data-beat]) .cur > .wd:first-child, :host([data-beat]) .cur > .lu > .wd:first-child { animation: byl-beat .3s cubic-bezier(.2,1.6,.4,1) both; }
    @keyframes byl-beat { from { transform: scale(.6); } }
    @media (prefers-reduced-motion: reduce) { .c, .l, .w, .hold, .c .f, .c .b::before, .c .b::after { animation: none !important; transition: none !important; }
      .ov.out { display: none; } .ov.sw { animation: none !important; } }
  `;

  // Push a look onto a renderer host as CSS variables / attributes.
  function paintLook(host, look) {
    const s = host.style;
    s.setProperty('--font', look.font || 'Roboto');
    s.setProperty('--wt', look.weight);
    s.setProperty('--text', rgba(look.text, look.dim ?? 100));
    s.setProperty('--ls', (look.tracking ?? 1) / 100 + 'em');
    s.setProperty('--mark', look.mark || 'transparent');
    s.setProperty('--sung', look.sung);
    s.setProperty('--sung2', look.sung2 || look.sung);
    s.setProperty('--stroke', look.stroke);
    s.setProperty('--sstroke', look.strokeW ? look.sstroke : 'transparent');
    s.setProperty('--sw', look.strokeW / 100 + 'em');
    // drop-shadow (not text-shadow) so it stays behind gradient-filled text.
    // Viền ngoài: four hard shadows round the outline make a second outline.
    const e = look.edge;
    const edge = e ? `drop-shadow(.05em 0 0 ${e}) drop-shadow(-.05em 0 0 ${e}) drop-shadow(0 .05em 0 ${e}) drop-shadow(0 -.05em 0 ${e}) ` : '';
    const shade = look.shadow ? 'drop-shadow(.03em .06em .02em rgba(0,0,0,.6)) drop-shadow(0 0 .12em rgba(0,0,0,.35))' : '';
    // Quầng tối: a wider, softer dark glow, so pale words hold on bright video.
    const halo = look.halo ? ' drop-shadow(0 0 .2em rgba(0,0,0,.6))' : '';
    s.setProperty('--shadow', (edge + shade + halo).trim() || 'none');
    s.setProperty('--bg', rgba(look.bg, look.bgAlpha));
    s.setProperty('--next', look.nextScale / 100 + 'em');
    s.setProperty('--trs', (look.nextScale * 0.7) / 100 + 'em');
    s.setProperty('--pad', PAD_KEYS.map((k) => padOf(look, k) / 100 + 'em').join(' '));
    s.setProperty('--my', look.margin + '%');
    host.dataset.layout = look.layout;
    host.dataset.motion = MOTION_KEYS.includes(look.motion) ? look.motion : 'none';
    host.toggleAttribute('data-entry', ENTRY.has(look.motion));
    host.toggleAttribute('data-serif', look.font === SERIF_FONT);
    if (look.wedge === 'soft' || look.wedge === 'shine') host.dataset.wedge = look.wedge;
    else delete host.dataset.wedge;
    host.dataset.swap = SWAPS.some(([k]) => k === look.swap) ? look.swap : 'none';
    host.toggleAttribute('data-soon', !!look.soon);
    host.toggleAttribute('data-hold', !!look.hold);
    host.toggleAttribute('data-beat', !!look.beat);
    host.toggleAttribute('data-chorus', !!look.chorus);
    host.toggleAttribute('data-autoc', look.autoContrast !== false);
    if (look.autoContrast === false) host.removeAttribute('data-bright');
    host.dataset.trstyle = ['soft', 'italic'].includes(look.trStyle) ? look.trStyle : 'same';
    host.dataset.trpos = look.trPos === 'above' ? 'above' : 'below';
    host.dataset.unit = ['char', 'word', 'line'].includes(look.unit) ? look.unit : 'char';
    host.dataset.fx = FX_KEYS.includes(look.particles) ? look.particles : 'none';
    host.dataset.fxn = Math.max(0, Math.min(300, Number(look.fxAmount) || 100));
    host.dataset.fxdir = (BYL.particles?.DIR_KEYS || []).includes(look.fxDir) ? look.fxDir : 'auto';
    host.dataset.fxdist = Math.max(30, Math.min(400, Number(look.fxDist) || 100));
    host.dataset.fxsize = Math.max(30, Math.min(300, Number(look.fxSize) || 100));
    host.dataset.fxspread = Math.max(0, Math.min(360, Number(look.fxSpread ?? 24)));
    host.dataset.fxrand = Math.max(0, Math.min(100, Number(look.fxRandom ?? 50)));
    host.dataset.shape = look.shape;
    host.toggleAttribute('data-tgrad', !!look.textGrad);
    host.toggleAttribute('data-grad', !!look.sung2 && look.sung2 !== look.sung);
    host.toggleAttribute('data-upper', !!look.upper);
    host.toggleAttribute('data-glow', !!look.glow);
    host.toggleAttribute('data-mark', !!look.mark);
    host.dataset.pos = BYL.settings.value.overlayPosition === 'top' ? 'top' : 'bottom';
  }

  // A style key (built-in or 'u:<preset>') plus the user's edits on top.
  const compose = (style, tweaks) => ({ ...BASE_LOOK, ...presetLook(style), ...(tweaks || {}) });

  // A look from someone else's file (📥 Nhập file): only the knobs we know,
  // each with a value of its kind, so nothing but our own fonts and plain
  // colours ever reaches the page's styles.
  const COLOR_KEYS = ['text', 'sung', 'sung2', 'mark', 'stroke', 'sstroke', 'bg', 'edge'];
  const CHOICES = { shape: Object.keys(SHAPE_PAD), layout: ['stagger', 'center2', 'three', 'scroll', 'single', 'vertical'], trStyle: ['same', 'soft', 'italic'], trPos: ['below', 'above'], wipe: ['word', 'line'], motion: MOTION_KEYS, unit: ['char', 'word', 'line'], wedge: ['hard', 'soft', 'shine'], swap: SWAPS.map(([k]) => k), particles: FX_KEYS, fxDir: BYL.particles?.DIR_KEYS || ['auto'], font: FONTS.map(([f]) => f) };
  function cleanLook(look) {
    if (!look || typeof look !== 'object') return null;
    const out = {};
    for (const [k, base] of Object.entries(BASE_LOOK)) {
      const v = look[k];
      if (v === undefined) continue;
      if (typeof base === 'number' && Number.isFinite(Number(v))) out[k] = Math.max(-50, Math.min(400, Number(v)));
      else if (typeof base === 'boolean') out[k] = !!v;
      else if (COLOR_KEYS.includes(k) && (/^#[0-9a-f]{6}$/i.test(v) || (v === '' && (k === 'sung2' || k === 'mark' || k === 'edge')))) out[k] = v;
      else if (CHOICES[k]?.includes(v)) out[k] = v;
    }
    for (const k of PAD_KEYS) if (Number.isFinite(Number(look[k])) && look[k] !== null && look[k] !== '') out[k] = Math.max(0, Math.min(300, Number(look[k])));
    return Object.keys(out).length ? { ...BASE_LOOK, ...out } : null;
  }

  return { KARAOKE_FONT, BASE_LOOK, MOTIONS, MOTION_KEYS, ENTRY, SWAPS, PAD_KEYS, SHAPE_PAD, padOf, FONTS, loadFont, presetLook, compose, cleanLook, OVERLAY_CSS, paintLook };
})();
