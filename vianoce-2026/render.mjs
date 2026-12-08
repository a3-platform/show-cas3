// Renders the canvas animation frame by frame in headless Chromium and encodes MP4 and WebM with ffmpeg.
// Usage: node render.mjs            full loop to dist/
//        node render.mjs --stills 2.0,9.8,23.1   single PNG frames to dist/stills/
//        node render.mjs --clip 23.7 video/a3-klip.mp4   one cycle from an empty prism, for the presentation edit
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const FPS = 30;
const LOOP = 32;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf' };

function chromePath() {
  const base = join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  const dir = readdirSync(base).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
  const exe = join(base, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
  if (!existsSync(exe)) throw new Error(`headless shell not found: ${exe}`);
  return exe;
}

function serve() {
  const server = createServer(async (req, res) => {
    const path = join(SRC, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    try {
      const body = await readFile(path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path);
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
  return new Promise((ok) => server.listen(0, () => ok(server)));
}

function ffmpeg(args, input) {
  return new Promise((ok, fail) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg exit ${code}`))));
    if (input) input(p.stdin); else p.stdin.end();
  });
}

const server = await serve();
const browser = await chromium.launch({ executablePath: chromePath() });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => m.type() === 'error' && console.error('page:', m.text()));
const clipArg = process.argv.indexOf('--clip');
await page.goto(`http://localhost:${server.address().port}/index.html?capture${clipArg > 0 ? '&nowrap' : ''}`);
await page.waitForFunction(() => window.a3Ready === true);

const frame = async (t) => Buffer.from((await page.evaluate((x) => window.a3Frame(x), t)).split(',')[1], 'base64');

const stillsArg = process.argv.indexOf('--stills');
if (clipArg > 0) {
  const seconds = Number(process.argv[clipArg + 1]);
  const out = join(ROOT, process.argv[clipArg + 2]);
  await ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', '-an', out], async (stdin) => {
    for (let i = 0; i < Math.round(seconds * FPS); i++) {
      if (!stdin.write(await frame(i / FPS))) await new Promise((r) => stdin.once('drain', r));
    }
    stdin.end();
  });
} else if (stillsArg > 0) {
  await mkdir(join(DIST, 'stills'), { recursive: true });
  for (const t of process.argv[stillsArg + 1].split(',').map(Number)) {
    await writeFile(join(DIST, 'stills', `t${t.toFixed(2)}.png`), await frame(t));
  }
} else {
  await mkdir(DIST, { recursive: true });
  const total = FPS * LOOP;
  const raw = join(DIST, 'master.mkv');
  await ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'ffv1', raw], async (stdin) => {
    for (let i = 0; i < total; i++) {
      if (!stdin.write(await frame(i / FPS))) await new Promise((r) => stdin.once('drain', r));
      if (i % 60 === 0) process.stdout.write(`\rframe ${i}/${total}`);
    }
    stdin.end();
  });
  console.log('\nencoding');
  const poster = join(DIST, 'poster.png');
  await writeFile(poster, await frame(29));
  await ffmpeg(['-i', raw, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', join(DIST, 'show-cas3.mp4')]);
  await ffmpeg(['-i', raw, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-pix_fmt', 'yuv420p', '-an', join(DIST, 'show-cas3.webm')]);
  await ffmpeg(['-i', poster, '-quality', '86', join(DIST, 'show-cas3-poster.webp')]);
  await rm(raw);
  await rm(poster);
}

await browser.close();
server.close();
