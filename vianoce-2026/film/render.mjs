// Renders film/film.js frame by frame in headless Chromium -> work/obraz.mp4 (or stills: --stills 1,5,20).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.jpg': 'image/jpeg' };
const base = join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
const dir = readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
const exe = join(base, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
if (!existsSync(exe)) throw new Error(`headless shell not found: ${exe}`);

const server = createServer(async (req, res) => {
  const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(0, ok));
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
page.on('pageerror', (e) => console.error('page:', e.message));
await page.goto(`http://localhost:${server.address().port}/film/index.html`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
const S = JSON.parse(await readFile(join(ROOT, 'work', 'strih.json'), 'utf-8'));
const frame = async (t) => Buffer.from((await page.evaluate((x) => window.filmFrame(x), t)).split(',')[1], 'base64');

const si = process.argv.indexOf('--stills');
if (si > 0) {
  await mkdir(join(ROOT, 'work', 'stills'), { recursive: true });
  for (const t of process.argv[si + 1].split(',').map(Number)) await writeFile(join(ROOT, 'work', 'stills', `t${t.toFixed(2)}.jpg`), await frame(t));
} else {
  const total = Math.round(S.dur * S.fps);
  await new Promise((ok, fail) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(S.fps), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', join(ROOT, 'work', 'obraz.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('close', (c) => (c === 0 ? ok() : fail(new Error('ffmpeg ' + c))));
    (async () => {
      for (let i = 0; i < total; i++) {
        if (!p.stdin.write(await frame(i / S.fps))) await new Promise((r) => p.stdin.once('drain', r));
        if (i % 90 === 0) process.stdout.write(`\rframe ${i}/${total}`);
      }
      p.stdin.end();
    })();
  });
  console.log('\nwork/obraz.mp4');
}
await browser.close();
server.close();
