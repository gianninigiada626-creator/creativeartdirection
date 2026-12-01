// Frame-accurate renderer: drives src/index.html in headless Chromium and pipes PNG frames into ffmpeg.
// usage:
//   node render.js --stills 0.6,1.05,3,6 [--scale 0.5] [--outdir out/stills]
//   node render.js --video out/BOLLE_story.mp4 [--fps 30] [--from 0] [--to 15]
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const scale = parseFloat(arg('scale', '1'));
const fps = parseFloat(arg('fps', '30'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const W = Math.round(1080 * scale), H = Math.round(1920 * scale);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text()); });
  page.on('pageerror', e => { console.log('[pageerror]', e.message); process.exit(2); });
  await page.goto(`http://127.0.0.1:${port}/src/index.html?scale=${scale}&bolle=${arg('variant', 'bordeaux')}&bg=${arg('bg', '')}&fo=${arg('fo', '')}`);
  await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);

  const grab = t => page.evaluate(t => { window.renderAt(t); return document.querySelector('canvas').toDataURL('image/png'); }, t)
    .then(u => Buffer.from(u.split(',')[1], 'base64'));

  const stills = arg('stills');
  if (stills) {
    const outdir = path.join(ROOT, arg('outdir', 'out/stills'));
    fs.mkdirSync(outdir, { recursive: true });
    for (const s of stills.split(',')) {
      const t0 = Date.now();
      const buf = await grab(parseFloat(s));
      fs.writeFileSync(path.join(outdir, `t${parseFloat(s).toFixed(2)}.png`), buf);
      console.log(`still t=${s} ${Date.now() - t0}ms`);
    }
  }

  const video = arg('video');
  if (video) {
    const dur = await page.evaluate(() => window.DURATION);
    const from = parseFloat(arg('from', '0')), to = parseFloat(arg('to', String(dur)));
    const n = Math.round((to - from) * fps);
    const out = path.join(ROOT, video);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
      '-map', '0:v', '-map', '1:a', '-shortest',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '13', '-profile:v', 'high', '-level', '4.2',
      '-x264-params', 'aq-mode=3:deblock=-1,-1', '-g', String(fps),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const buf = await grab(from + i / fps);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 15 === 0) {
        const el = (Date.now() - t0) / 1000, eta = el / (i + 1) * (n - i - 1);
        console.log(`frame ${i + 1}/${n}  ${(el / (i + 1)).toFixed(2)}s/f  eta ${Math.round(eta)}s`);
      }
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    console.log('wrote', out, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
