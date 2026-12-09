'use strict';

// Ánh sáng nền: every setting, in the groups of the reference extension
// ("Ambient light for YouTube", MIT). The popup (options.js) and the ☀ menu
// over the video (content/ambient.js) are both drawn from this list, and the
// defaults come from it too (BYL.DEFAULTS, options.js DEFAULTS).
//   switch: [key, label, 'switch', default, tip?]
//   range:  [key, label, 'range', default, min, max, step, unit, tip?]
//   select: [key, label, 'select', default, [[value, label], ...], tip?]
var BYL = (globalThis.BYL = globalThis.BYL || {});

BYL.AMBIENT = [
  {
    title: 'Ánh sáng nền',
    open: true,
    items: [
      ['ambient', 'Màu video toả ra xung quanh', 'switch', false, 'Màu của video toả ra khắp trang, như đèn hắt sau màn hình. Không chạy trên Shorts'],
      ['ambientBlur', 'Độ mờ', 'range', 30, 0, 100, 1, '%'],
      ['ambientSpread', 'Độ lan', 'range', 400, 0, 400, 5, '%'],
    ],
  },
  {
    title: 'Màu sắc',
    open: true,
    items: [
      ['ambientBrightness', 'Độ sáng', 'range', 100, 0, 200, 5, '%'],
      ['ambientContrast', 'Độ tương phản', 'range', 100, 0, 200, 5, '%'],
      ['ambientSaturation', 'Độ bão hoà', 'range', 100, 0, 200, 5, '%'],
    ],
  },
  {
    title: 'Trang',
    items: [
      ['ambientTheme', 'Giao diện khi bật ánh sáng', 'select', 'dark', [['dark', 'Tối'], ['auto', 'Như YouTube'], ['light', 'Sáng']]],
      ['ambientHeader', 'Thanh trên cùng trong suốt', 'switch', true],
      ['ambientPanel', 'Độ đậm panel lời', 'range', 55, 0, 100, 5, '%'],
      ['ambientTextShadow', 'Bóng chữ', 'range', 35, 0, 100, 5, '%'],
      ['ambientHideScrollbar', 'Ẩn thanh cuộn', 'switch', false],
    ],
  },
  {
    title: 'Video',
    items: [
      ['ambientVideoScale', 'Cỡ video', 'range', 100, 50, 100, 1, '%', 'Thu nhỏ video trong khung để ánh sáng lấp chỗ trống quanh nó'],
      ['ambientShadow', 'Bóng quanh video', 'range', 20, 0, 100, 5, '%'],
      ['ambientShadowOpacity', 'Độ đậm bóng', 'range', 50, 0, 100, 5, '%'],
    ],
  },
  {
    title: 'Viền đen',
    items: [
      ['ambientBarsDetect', 'Bỏ viền đen trên, dưới khỏi ánh sáng', 'switch', true],
      ['ambientSideBarsDetect', 'Bỏ viền đen hai bên khỏi ánh sáng', 'switch', true],
      ['ambientBars', 'Phóng to để bỏ viền đen', 'switch', false, 'Video có viền đen in sẵn trong hình: phóng to cho hình lấp đầy khung (cắt bớt mép)'],
    ],
  },
  {
    title: 'Hướng ánh sáng',
    items: [
      ['ambientTop', 'Trên', 'switch', true],
      ['ambientRight', 'Phải', 'switch', true],
      ['ambientBottom', 'Dưới', 'switch', true],
      ['ambientLeft', 'Trái', 'switch', true],
    ],
  },
  {
    title: 'Nâng cao',
    items: [
      ['ambientEdge', 'Cỡ viền', 'range', 12, 2, 30, 1, '%', 'Phần mép video được kéo ra ở mỗi bậc của ánh sáng'],
      ['ambientFadeStart', 'Điểm bắt đầu nhạt dần', 'range', 15, 0, 100, 1, '%'],
      ['ambientFadeCurve', 'Độ cong nhạt dần', 'range', 35, 1, 100, 1, '%'],
      ['ambientFadeIn', 'Thời gian hiện dần', 'range', 1.5, 0, 5, 0.1, 's'],
      ['ambientSmooth', 'Chuyển động mượt', 'range', 60, 0, 100, 5, '%', 'Hoà mỗi khung hình vào khung trước để màu đổi từ từ, không nháy'],
      ['ambientNoise', 'Chống sọc màu', 'range', 0, 0, 100, 5, '%', 'Thêm chút nhiễu để các dải màu chuyển mượt hơn'],
      ['ambientFixed', 'Đứng yên khi cuộn trang', 'switch', false],
    ],
  },
  {
    title: 'Chất lượng',
    items: [
      ['ambientFps', 'Giới hạn khung hình', 'select', 30, [[15, '15 fps'], [30, '30 fps'], [60, '60 fps']]],
      ['ambientRes', 'Độ phân giải', 'range', 100, 25, 200, 25, '%'],
    ],
  },
  {
    title: 'Bật ở',
    items: [
      ['ambientInNormal', 'Chế độ thường', 'switch', true],
      ['ambientInTheater', 'Chế độ rạp', 'switch', true],
      ['ambientInFullscreen', 'Toàn màn hình', 'switch', true],
    ],
  },
];

BYL.ambientDefaults = () => Object.fromEntries(BYL.AMBIENT.flatMap((s) => s.items.map((it) => [it[0], it[3]])));
BYL.ambientTip = (it) => (it[2] === 'switch' ? it[4] : it[2] === 'range' ? it[8] : it[5]);

// One control for a setting, the same in the popup and the ☀ menu: a label
// row holding the text, the value and the input. get(key) reads, set(key,
// value, done) is called while dragging (done false) and when let go.
BYL.ambientControl = (it, get, set) => {
  const [key, label, kind] = it;
  const L = BYL.L || ((s) => s);
  const row = document.createElement('label');
  row.dataset.amb = key;
  const tip = BYL.ambientTip(it);
  if (tip) row.title = L(tip);
  const text = document.createElement('span');
  text.textContent = L(label);
  row.append(text);
  if (kind === 'switch') {
    const i = document.createElement('input');
    i.type = 'checkbox';
    i.className = 'sw';
    i.checked = !!get(key);
    i.addEventListener('change', () => set(key, i.checked, true));
    row.append(i);
  } else if (kind === 'select') {
    const i = document.createElement('select');
    for (const [v, t] of it[4]) i.append(new Option(L(t), v));
    i.value = String(get(key));
    const num = typeof it[3] === 'number';
    i.addEventListener('change', () => set(key, num ? Number(i.value) : i.value, true));
    row.append(i);
  } else {
    const [, , , , min, max, step, unit] = it;
    row.className = 'range';
    const i = document.createElement('input');
    Object.assign(i, { type: 'range', min, max, step });
    i.value = get(key);
    const out = document.createElement('output');
    const show = () => (out.textContent = (step < 1 ? Number(i.value).toFixed(1) : i.value) + unit);
    show();
    i.addEventListener('input', () => (show(), set(key, Number(i.value), false)));
    i.addEventListener('change', () => set(key, Number(i.value), true));
    const wrap = document.createElement('span');
    wrap.className = 'rng';
    wrap.append(i, out);
    row.append(wrap);
  }
  return row;
};
