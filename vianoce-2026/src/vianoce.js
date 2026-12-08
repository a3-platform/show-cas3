// A3 Christmas cut: the login animation with gifts instead of changes, snow, and a greeting over the finished prism.
// Pure function of time like a3-release.js, so render.mjs can capture it frame by frame.
import { W, H, render as base, C, P, PRISM, GATES, GATE_H, TRACK_DEPTH } from './a3-release.js';

export { W, H };
export const LOOP = 32;
export const POSTER_T = 29;

const HOLD = 23.7; // a3-release.js finishes the prism here, then would dissolve it
const SORA = '"Sora"', SANS = '"IBM Plex Sans"', MONO = '"IBM Plex Mono"';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const paper = (a) => `rgba(246,240,234,${a})`;

// Deterministic flakes, so every render of a frame is identical.
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const FLAKES = Array.from({ length: 280 }, (_, i) => ({
  x: rnd(i) * (W + 200) - 100,
  y: rnd(i + 1000) * (H + 40),
  v: 35 + rnd(i + 2000) * 75,
  r: 1 + rnd(i + 3000) * 2.4,
  sway: 8 + rnd(i + 4000) * 26,
  f: 0.3 + rnd(i + 5000) * 0.7,
  ph: rnd(i + 6000) * 6.28,
  a: 0.25 + rnd(i + 7000) * 0.55,
}));

function snow(ctx, t) {
  const k = seg(t, 0, 2.5);
  for (const s of FLAKES) {
    const y = ((s.y + s.v * t) % (H + 40)) - 20;
    const x = s.x + Math.sin(t * s.f + s.ph) * s.sway + t * 6;
    ctx.fillStyle = paper(s.a * k);
    ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
  }
}

function caps(ctx, t) {
  // Snow settles on the gate beams and the prism top over the first cycle.
  const k = easeOut(seg(t, 2, 24));
  if (k <= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = paper(0.92);
  ctx.lineWidth = 1.5 + 3.5 * k;
  for (const x of GATES) {
    const a = P(x, GATE_H, 4), b = P(x, GATE_H, TRACK_DEPTH - 4);
    ctx.beginPath(); ctx.moveTo(a[0], a[1] - 2 * k); ctx.lineTo(b[0], b[1] - 2 * k); ctx.stroke();
  }
  const { x, w, hL, hR, z0, z1 } = PRISM;
  const lift = 9 * k;
  const q = [P(x, hL, z0), P(x + w, hR, z0), P(x + w, hR, z1), P(x, hL, z1)];
  ctx.fillStyle = paper(0.95);
  ctx.beginPath();
  ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]);
  ctx.lineTo(q[2][0], q[2][1] - lift); ctx.lineTo(q[3][0], q[3][1] - lift);
  ctx.lineTo(q[3][0], q[3][1] - lift); ctx.lineTo(q[0][0], q[0][1] - lift);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function star(ctx, t) {
  const k = seg(t, 24.3, 25.3);
  if (k <= 0) return;
  const { x, w, hL, hR, z0, z1 } = PRISM;
  const [cx, cy] = P(x + w / 2, (hL + hR) / 2 + 110, (z0 + z1) / 2);
  const R = 46, r = 19;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  ctx.save();
  ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath();
  ctx.strokeStyle = C.magenta; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.setLineDash([400]); ctx.lineDashOffset = 400 * (1 - easeOut(seg(k, 0, 0.6)));
  ctx.stroke(); ctx.setLineDash([]);
  const fill = seg(t, 25.0, 25.8);
  if (fill > 0) {
    ctx.shadowColor = C.magenta; ctx.shadowBlur = 30 + 10 * Math.sin(t * 2.4);
    ctx.fillStyle = `rgba(217,0,115,${fill})`; ctx.fill();
  }
  // A thin hanger from the star down to the prism top.
  const [, ty] = P(x + w / 2, (hL + hR) / 2 + 10, (z0 + z1) / 2);
  ctx.shadowBlur = 0; ctx.strokeStyle = paper(0.35 * k); ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, cy + r + 4); ctx.lineTo(cx, ty); ctx.stroke();
  ctx.restore();
}

function greeting(ctx, t) {
  const line = (text, font, col, y, t0) => {
    const k = easeOut(seg(t, t0, t0 + 0.9));
    if (k <= 0) return;
    ctx.font = font; ctx.fillStyle = col(k); ctx.fillText(text, 200, y + 18 * (1 - k));
  };
  ctx.save();
  ctx.textAlign = 'left';
  ctx.letterSpacing = '-0.5px';
  line('Pokojné Vianoce.', `700 76px ${SORA}`, paper, 250, 25.4);
  ctx.letterSpacing = '0px';
  line('A v roku 2027 veľa pokojných vydaní.', `400 34px ${SANS}`, (k) => paper(0.72 * k), 316, 26.2);
  ctx.letterSpacing = '3px';
  line('TÍM A3 · 2026', `500 20px ${MONO}`, (k) => `rgba(217,0,115,${k})`, 374, 27.0);
  ctx.restore();
}

export function render(ctx, t) {
  if (t < HOLD) base(ctx, t, { noWrap: true });
  else {
    base(ctx, HOLD, { noWrap: true, hold: true });
    // Swap the process caption for the greeting.
    ctx.fillStyle = `rgba(23,18,29,${seg(t, HOLD, HOLD + 0.8)})`;
    ctx.fillRect(180, 860, 1000, 60);
  }
  caps(ctx, t);
  star(ctx, t);
  greeting(ctx, t);
  snow(ctx, t);
  const fade = Math.max(seg(t, LOOP - 0.8, LOOP), 1 - seg(t, 0, 0.6));
  if (fade > 0) { ctx.fillStyle = `rgba(23,18,29,${fade})`; ctx.fillRect(0, 0, W, H); }
}
