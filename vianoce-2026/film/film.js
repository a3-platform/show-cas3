// A3 Christmas film, one frame as a function of time: graded winter archive with text, a SAGE operator,
// then his round scope shows the A3 Christmas animation, which opens up to fill the frame and ends on the greeting.
import { render as a3, W, H } from '/src/vianoce.js';

const SORA = '"Sora"', MONO = '"IBM Plex Mono"';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const paper = (a) => `rgba(246,240,234,${a})`;

let S, grain = [];
const layer = new OffscreenCanvas(1920, 1080);
const cache = new Map();
const img = (url) => {
  if (!cache.has(url)) {
    cache.set(url, new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error(url)); i.src = url; }));
    if (cache.size > 60) cache.delete(cache.keys().next().value);
  }
  return cache.get(url);
};

export async function init() {
  S = await (await fetch('/work/strih.json')).json();
  for (let n = 0; n < 6; n++) {
    const c = new OffscreenCanvas(480, 270), g = c.getContext('2d'), d = g.createImageData(480, 270);
    let s = 1234 + n * 977;
    for (let i = 0; i < d.data.length; i += 4) {
      s = (s * 16807) % 2147483647;
      const v = s % 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
    grain.push(c);
  }
}

// Archive frame (1920 x 1440 after grading) drawn to cover 1920 x 1080 with a slow push; returns the mapping.
function shotMap(sh, t) {
  const k = ease(seg(t, sh.start, sh.end));
  const z = lerp(sh.z0, sh.z1, k);
  const w = 1920 * z, h = 1440 * z;
  return { x: (W - w) / 2, y: (H - h) * sh.fy, s: z * 3 }; // s: pixels per source pixel (640 x 480 source)
}

async function drawShot(ctx, sh, t) {
  const i = clamp(Math.floor((t - sh.start) * S.fps), 0, sh.frames - 1);
  const im = await img(`/work/zabery/${sh.id}/${String(i + 1).padStart(4, '0')}.jpg`);
  const m = shotMap(sh, t);
  ctx.drawImage(im, m.x, m.y, 1920 * m.s / 3, 1440 * m.s / 3);
  return m;
}

function vignette(ctx, a = 0.75) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(23,18,29,0)');
  g.addColorStop(1, `rgba(23,18,29,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function filmGrain(ctx, t, a) {
  ctx.save();
  ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay';
  ctx.drawImage(grain[Math.floor(t * 24) % grain.length], 0, 0, W, H);
  ctx.restore();
}

function texts(ctx, t) {
  for (const x of S.texts) {
    const kin = easeOut(seg(t, x.start, x.start + 0.7)), kout = seg(t, x.end - 0.4, x.end);
    if (kin <= 0 || kout >= 1) continue;
    ctx.save();
    ctx.font = `700 66px ${SORA}`; ctx.letterSpacing = '-0.5px'; ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(23,18,29,0.6)'; ctx.shadowBlur = 24;
    ctx.fillStyle = paper(kin * (1 - kout));
    const lh = 66 * 1.12, base = 948 - (x.lines.length - 1) * lh;
    x.lines.forEach((l, n) => ctx.fillText(l, 120, base + n * lh + 22 * (1 - kin)));
    ctx.restore();
  }
}

function yearLabel(ctx, year, a) {
  ctx.save();
  ctx.font = `400 22px ${MONO}`; ctx.letterSpacing = '1px'; ctx.textAlign = 'left';
  ctx.fillStyle = paper(0.55 * a);
  ctx.fillText(`archív, ${year}`, 120, 96);
  ctx.restore();
}

// A3 animation drawn into the scope disc; open = 0 sits in the disc, open = 1 fills the frame.
function scopeA3(ctx, m, open, t, glow) {
  const sc = S.scope;
  const cx = m.x + sc.cx * m.s, cy = m.y + sc.cy * m.s;
  const e = ease(open);
  const rx = lerp(sc.rx * m.s, W * 0.8, e), ry = lerp(sc.ry * m.s, H * 1.1, e);
  const s = lerp((2 * sc.rx * m.s * 0.9) / 1600, 1, e);
  const ox = lerp(cx - (W / 2) * s, 0, e), oy = lerp(cy - (H / 2) * s, 0, e);
  // Compose ink + A3 off screen first, so fading the screen in never shows the A3 frame edge.
  const g = layer.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#17121D'; g.fillRect(0, 0, W, H);
  g.translate(ox, oy); g.scale(s, s);
  a3(g, S.a3At + (t - S.a3From));
  ctx.save();
  ctx.beginPath(); ctx.ellipse(lerp(cx, W / 2, e), lerp(cy, H / 2, e), rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = glow;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  if (e < 1) {
    // Phosphor: scanlines, a curved-glass falloff and a soft magenta bloom on the rim.
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = (1 - e) * glow;
    ctx.fillStyle = 'rgba(23,18,29,0.18)';
    for (let y = cy - ry; y < cy + ry; y += 4) ctx.fillRect(cx - rx, y, 2 * rx, 1.5);
    const g = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.55, cx, cy, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(23,18,29,0)'); g.addColorStop(1, 'rgba(23,18,29,0.85)');
    ctx.fillStyle = g; ctx.fillRect(cx - rx, cy - ry, 2 * rx, 2 * ry);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = (1 - e) * glow * 0.8;
    ctx.strokeStyle = 'rgba(217,0,115,0.55)'; ctx.lineWidth = 6; ctx.shadowColor = '#D90073'; ctx.shadowBlur = 40;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
}

export async function frame(ctx, t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#17121D'; ctx.fillRect(0, 0, W, H);
  const OPEN0 = 23.2, OPEN1 = 24.4;
  if (t >= OPEN1) { a3(ctx, S.a3At + (t - S.a3From)); return; }
  const sh = S.shots.find((s) => t >= s.start && t < s.end) || S.shots[S.shots.length - 1];
  const m = await drawShot(ctx, sh, t);
  // Short dip between shots, like v1's hard archive cuts but softer for the season.
  const cut = Math.min(seg(t, sh.start, sh.start + 0.12), 1 - seg(t, sh.end - 0.12, sh.end));
  if (sh.start > 0 && cut < 1) { ctx.fillStyle = `rgba(23,18,29,${0.5 * (1 - cut)})`; ctx.fillRect(0, 0, W, H); }
  const open = seg(t, OPEN0, OPEN1);
  if (sh.id === 's9') {
    vignette(ctx, 0.75 * (1 - open));
    scopeA3(ctx, m, open, t, seg(t, 20.2, 21.2));
  } else vignette(ctx);
  filmGrain(ctx, t, 0.07 * (1 - open));
  yearLabel(ctx, sh.year, (1 - open) * seg(t, sh.start + 0.2, sh.start + 0.6));
  texts(ctx, t);
  const fadeIn = 1 - seg(t, 0, 0.9);
  if (fadeIn > 0) { ctx.fillStyle = `rgba(23,18,29,${fadeIn})`; ctx.fillRect(0, 0, W, H); }
}
