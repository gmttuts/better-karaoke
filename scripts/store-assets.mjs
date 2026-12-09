// Renders the Chrome Web Store images in headless Chrome:
//   store/{vi,en}/1-hero.png … 5-sound.png (1280×800) from store/mockups.html,
//   around the real screenshots in store/shots/. (The promo tile and the
//   marquee come from store/design-kit.html, drawn there and saved here too.)
// Each page is drawn at twice the size from the 2× screenshots, kept in
// store/2x/, and brought down to the size the Store takes (it refuses any
// other) with Chrome's high-quality resampling, so small text stays sharp.
//   node scripts/store-assets.mjs
import { spawn } from 'child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = mkdtempSync(join(tmpdir(), 'byl-assets-'));
const chrome = spawn(CHROME, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-pipe', '--no-first-run', '--allow-file-access-from-files', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const [out, inp] = [chrome.stdio[3], chrome.stdio[4]];
let id = 0;
let buf = '';
const pending = new Map();
inp.on('data', (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\0')) >= 0) {
    const m = JSON.parse(buf.slice(0, i));
    buf = buf.slice(i + 1);
    if (m.id && pending.has(m.id)) pending.get(m.id)(m), pending.delete(m.id);
  }
});
const send = (method, params = {}, sessionId) =>
  new Promise((res) => {
    const n = ++id;
    pending.set(n, res);
    out.write(JSON.stringify({ id: n, method, params, sessionId }) + '\0');
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  const shots = [];
  for (const lang of ['vi', 'en'])
    for (const [i, scene] of ['hero', 'effects', 'ambient', 'karaoke', 'sound'].entries())
      shots.push(['mockups', `scene=${scene}&lang=${lang}`, 1280, 800, `${lang}/${i + 1}-${scene}`]);
  // The promo tile and the marquee are vector now: saved from store/design-kit.html.
  for (const dir of ['vi', 'en', '2x/vi', '2x/en']) mkdirSync(join(root, 'store', dir), { recursive: true });
  const shrink = async (png, w, h) => {
    const r = await send(
      'Runtime.evaluate',
      {
        expression: `(async () => {
          const img = new Image();
          img.src = 'data:image/png;base64,${png}';
          await img.decode();
          const c = document.createElement('canvas');
          c.width = ${w};
          c.height = ${h};
          const g = c.getContext('2d');
          g.imageSmoothingEnabled = true;
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, ${w}, ${h});
          return c.toDataURL('image/png').split(',')[1];
        })()`,
        awaitPromise: true,
        returnByValue: true,
      },
      sessionId
    );
    return r.result.result.value;
  };
  for (const [page, query, w, hgt, name] of shots) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: hgt, deviceScaleFactor: 2, mobile: false }, sessionId);
    await send('Page.navigate', { url: pathToFileURL(join(root, 'store', page + '.html')).href + '?' + query }, sessionId);
    await sleep(1500);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: hgt, scale: 1 } }, sessionId);
    writeFileSync(join(root, 'store', '2x', name + '.png'), Buffer.from(shot.result.data, 'base64'));
    writeFileSync(join(root, 'store', name + '.png'), Buffer.from(await shrink(shot.result.data, w, hgt), 'base64'));
    console.log(`✓ store/${name}.png (${w}×${hgt}) + store/2x/${name}.png`);
  }
  // The promo tile and the marquee, drawn by store/design-kit.html at 1× and 2×.
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  await send('Page.navigate', { url: pathToFileURL(join(root, 'store', 'design-kit.html')).href }, sessionId);
  await sleep(2500);
  const art = [['promo', 'en', 'promo-440x280'], ['promo', 'vi', 'vi/promo-440x280'], ['marquee', 'vi', 'vi/marquee-1400x560'], ['marquee', 'en', 'en/marquee-1400x560']];
  for (const [key, lang, name] of art)
    for (const [sc, dir] of [[1, ''], [2, '2x/']]) {
      const r = await send('Runtime.evaluate', {
        expression: `(async () => { const b = await window.__bk.png('${key}', '${lang}', ${sc}); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); })()`,
        awaitPromise: true,
        returnByValue: true,
      }, sessionId);
      writeFileSync(join(root, 'store', dir + name + '.png'), Buffer.from(r.result.result.value, 'base64'));
      console.log(`✓ store/${dir}${name}.png`);
    }
} finally {
  chrome.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
