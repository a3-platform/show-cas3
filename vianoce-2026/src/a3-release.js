// A3 login animation: one change passes the five A3 release stages and settles as a layer in the A3 prism.
// Pure function of time, so the same code drives the live canvas and the frame-by-frame video render.
// Logical canvas 1920 x 1080, loop length LOOP seconds, render(ctx, t) draws one frame.

export const W = 1920;
export const H = 1080;
export const LOOP = 24;
export const POSTER_T = 23.8;

const C = {
  ink: '#17121D',
  paper: '#F6F0EA',
  stone: '#E7E3DF',
  plumLight: '#C8358C',
  plumSide: '#8F1F5E',
  plumTop: '#D45AA0',
  magenta: '#D90073',
};
const FONT = '"IBM Plex Mono", ui-monospace, monospace';

// Axonometric projection: z runs back and up to the right.
const GROUND = 720;
const DX = 0.55;
const DY = -0.38;
const P = (x, y, z) => [x + z * DX, GROUND - y + z * DY];

const TRACK_X0 = 200;
const TRACK_DEPTH = 80;
const STAGES = ['PREPARE', 'PACKAGE', 'PROPAGATE', 'PUBLISH', 'PROBE'];
const GATES = [410, 625, 840, 1055, 1270];
const GATE_H = 230;

const PRISM = { x: 1500, w: 168, hL: 288, hR: 384, z0: 0, z1: TRACK_DEPTH };
const SLAB = 128;

const BLOCK = 44;
const SPAWNS = [0, 5, 10];
const MOVE = 1.2;
const DWELL = 0.7;
const FIRST_MOVE = 1.8;
const EXIT_X = 1400;
const EXIT_MOVE = 0.8;
const FLY = 1.4;

const SIGN_START = 22.5;
const SIGN_END = 23.7;
const DISSOLVE = 3;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const mod = (t) => ((t % LOOP) + LOOP) % LOOP;

function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function mixHex(a, b, k) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, k));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

// Timeline of one change, u = seconds since its spawn.
const SCHEDULE = (() => {
  const s = [];
  let time = FIRST_MOVE;
  let from = TRACK_X0 - 80;
  s.push({ kind: 'move', t0: 0, t1: time, x0: from, x1: GATES[0] });
  GATES.forEach((g, i) => {
    s.push({ kind: 'dwell', gate: i, t0: time, t1: time + DWELL, x0: g, x1: g });
    time += DWELL;
    const next = i < GATES.length - 1 ? GATES[i + 1] : EXIT_X;
    const dur = i < GATES.length - 1 ? MOVE : EXIT_MOVE;
    s.push({ kind: 'move', t0: time, t1: time + dur, x0: g, x1: next, after: i });
    time += dur;
  });
  s.push({ kind: 'fly', t0: time, t1: time + FLY });
  return s;
})();
const LAND = SCHEDULE[SCHEDULE.length - 1].t1;

function changeState(u) {
  if (u < 0 || u >= LAND) return null;
  const step = SCHEDULE.find((s) => u >= s.t0 && u < s.t1);
  const k = seg(u, step.t0, step.t1);
  let passed = 0;
  let gateK = 0;
  for (const s of SCHEDULE) {
    if (s.kind === 'dwell' && u >= s.t0) {
      const local = seg(u, s.t0 + DWELL * 0.35, s.t0 + DWELL * 0.75);
      if (local >= 1) passed = s.gate + 1;
      else if (local > 0) { passed = s.gate; gateK = local; }
    }
  }
  if (step.kind === 'fly') return { fly: true, k, passed: 5 };
  const x = step.kind === 'move' ? lerp(step.x0, step.x1, easeInOut(k)) : step.x0;
  return { x, passed, gateK, moving: step.kind === 'move', dwellGate: step.kind === 'dwell' ? step.gate : -1, dwellK: k };
}

function drawGrid(ctx, t) {
  // The grid drifts one major cell per loop against the flow, so the loop seam stays invisible.
  const off = -(mod(t) / LOOP) * 200;
  ctx.lineWidth = 1;
  for (let x = -80 + (((off % 40) + 40) % 40); x < W; x += 40) {
    const major = Math.round(x - off) % 200 === 0;
    ctx.strokeStyle = rgba(C.paper, major ? 0.055 : 0.028);
    line(ctx, [x + 0.5, 0], [x + 0.5, H]);
  }
  for (let y = 0; y < H; y += 40) {
    ctx.strokeStyle = rgba(C.paper, y % 200 === 0 ? 0.055 : 0.028);
    line(ctx, [0, y + 0.5], [W, y + 0.5]);
  }
  // Fade the grid out towards the frame edges, so a letterboxed video blends into a plain ink panel.
  const fade = (x0, y0, x1, y1, rect) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgba(C.ink, 1));
    g.addColorStop(1, rgba(C.ink, 0));
    ctx.fillStyle = g;
    ctx.fillRect(...rect);
  };
  fade(0, 0, 0, 220, [0, 0, W, 220]);
  fade(0, H, 0, H - 220, [0, H - 220, W, 220]);
  fade(0, 0, 220, 0, [0, 0, 220, H]);
  fade(W, 0, W - 220, 0, [W - 220, 0, 220, H]);
}

function drawTrack(ctx) {
  const xEnd = PRISM.x + PRISM.w + 40;
  const grad = ctx.createLinearGradient(TRACK_X0 - 100, 0, TRACK_X0 + 60, 0);
  grad.addColorStop(0, rgba(C.paper, 0));
  grad.addColorStop(1, rgba(C.paper, 0.85));
  ctx.lineWidth = 2;
  ctx.strokeStyle = grad;
  line(ctx, P(TRACK_X0 - 100, 0, 0), P(xEnd, 0, 0));
  const gradBack = ctx.createLinearGradient(TRACK_X0 - 60, 0, TRACK_X0 + 100, 0);
  gradBack.addColorStop(0, rgba(C.paper, 0));
  gradBack.addColorStop(1, rgba(C.paper, 0.22));
  ctx.lineWidth = 1;
  ctx.strokeStyle = gradBack;
  line(ctx, P(TRACK_X0 - 100, 0, TRACK_DEPTH), P(xEnd, 0, TRACK_DEPTH));
  ctx.strokeStyle = rgba(C.paper, 0.12);
  for (let x = TRACK_X0; x <= PRISM.x - 40; x += 43) {
    line(ctx, P(x, 0, 0), P(x, 0, 10));
  }
  // The process line thickens into the plinth that carries the A3 prism.
  const a = P(PRISM.x - 36, 0, 0);
  ctx.fillStyle = C.paper;
  ctx.beginPath();
  ctx.roundRect(a[0], a[1] + 2, PRISM.w + 72, 10, 5);
  ctx.fill();
}

function gateGlow(t) {
  // For each gate, how strongly it lights (1 at the moment a change passes it).
  const glow = GATES.map(() => 0);
  for (const s of SPAWNS) {
    for (const shift of [0, -LOOP]) {
      const u = mod(t) - s - shift;
      for (const st of SCHEDULE) {
        if (st.kind !== 'dwell') continue;
        const hit = st.t0 + DWELL * 0.5;
        const d = u - hit;
        if (d > -0.15 && d < 1.4) {
          const v = d < 0 ? 1 + d / 0.15 : 1 - easeOut(d / 1.4);
          glow[st.gate] = Math.max(glow[st.gate], clamp(v));
        }
      }
    }
  }
  return glow;
}

function drawGates(ctx, t, back) {
  const glow = gateGlow(t);
  GATES.forEach((x, i) => {
    const g = glow[i];
    const col = g > 0.01 ? mixHex(C.paper, C.magenta, g) : C.paper;
    const alpha = lerp(0.34, 1, g);
    ctx.strokeStyle = g > 0.01 ? col : rgba(C.paper, alpha);
    ctx.globalAlpha = g > 0.01 ? alpha : 1;
    if (back) {
      ctx.lineWidth = 1;
      line(ctx, P(x, 0, TRACK_DEPTH), P(x, GATE_H, TRACK_DEPTH));
      line(ctx, P(x, GATE_H, 0), P(x, GATE_H, TRACK_DEPTH));
    } else {
      ctx.lineWidth = 2;
      line(ctx, P(x, 0, 0), P(x, GATE_H, 0));
      ctx.lineWidth = 1;
      line(ctx, P(x - 10, GATE_H, 0), P(x + 10, GATE_H, 0));
    }
    ctx.globalAlpha = 1;
    if (!back) {
      const [lx, ly] = P(x, 0, 0);
      ctx.textAlign = 'center';
      ctx.font = `18px ${FONT}`;
      ctx.fillStyle = rgba(C.paper, lerp(0.32, 0.6, g));
      ctx.fillText(String(i + 1).padStart(2, '0'), lx, ly + 44);
      ctx.font = `500 22px ${FONT}`;
      ctx.letterSpacing = '2px';
      ctx.fillStyle = g > 0.01 ? mixHex('#8E8892', C.paper, g) : rgba(C.paper, 0.56);
      ctx.fillText(STAGES[i], lx, ly + 76);
      ctx.letterSpacing = '0px';
    }
  });
}

function boxFaces(b) {
  const { x0, x1, y0, y1, z0, z1 } = b;
  return {
    front: [P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0)],
    top: [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)],
    side: [P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)],
  };
}

function drawBox(ctx, b, look) {
  const f = boxFaces(b);
  if (look.fill) {
    ctx.fillStyle = look.side; poly(ctx, f.side); ctx.fill();
    ctx.fillStyle = look.top; poly(ctx, f.top); ctx.fill();
    ctx.fillStyle = look.front; poly(ctx, f.front); ctx.fill();
  }
  ctx.strokeStyle = look.edge;
  ctx.lineWidth = look.edgeW || 1.25;
  ctx.lineJoin = 'round';
  poly(ctx, f.side); ctx.stroke();
  poly(ctx, f.top); ctx.stroke();
  poly(ctx, f.front); ctx.stroke();
}

function blockLook(passed, gateK, alpha) {
  // Stage by stage the change becomes a release: outline, solid, packaged, propagated, published, probed.
  const solid = passed >= 1 ? 1 : passed === 0 ? gateK : 0;
  const plum = passed >= 4 ? 1 : passed === 3 ? gateK : 0;
  const front = mixHex(C.stone, C.plumLight, plum);
  const top = mixHex('#FBF8F4', C.plumTop, plum);
  const side = mixHex('#BDB5AE', C.plumSide, plum);
  return {
    fill: solid > 0,
    front: withAlpha(front, solid * alpha),
    top: withAlpha(top, solid * alpha),
    side: withAlpha(side, solid * alpha),
    edge: rgba(C.paper, lerp(0.75, 0.25, solid) * alpha),
  };
}

function withAlpha(rgb, a) {
  return rgb.replace('rgb(', 'rgba(').replace(')', `,${a})`);
}

function blockBox(x, lift = 0) {
  return { x0: x - BLOCK / 2, x1: x + BLOCK / 2, y0: lift, y1: lift + BLOCK, z0: 18, z1: 18 + BLOCK };
}

function slabBox(i) {
  return { x0: PRISM.x, x1: PRISM.x + PRISM.w, y0: i * SLAB, y1: (i + 1) * SLAB, z0: PRISM.z0, z1: PRISM.z1 };
}

function drawChange(ctx, st, slot) {
  if (st.fly) {
    const e = easeInOut(st.k);
    const from = blockBox(EXIT_X);
    const to = slabBox(slot);
    to.y1 = Math.min(to.y1, PRISM.hR);
    const arc = Math.sin(Math.PI * e) * 110;
    const b = {};
    for (const key of Object.keys(from)) b[key] = lerp(from[key], to[key], e);
    b.y0 += arc; b.y1 += arc;
    const look = blockLook(5, 0, 1 - seg(st.k, 0.86, 1));
    drawBox(ctx, b, look);
    return;
  }
  const fadeIn = seg(st.x, TRACK_X0 - 80, TRACK_X0 + 40);
  const b = blockBox(st.x);
  // Propagate: while moving out of gate 3 the change leaves two echoes behind (copies in other environments).
  if (st.moving && st.passed === 3) {
    [36, 72].forEach((d, n) => {
      const e = blockBox(st.x - d);
      drawBox(ctx, e, { fill: false, edge: rgba(C.paper, n ? 0.12 : 0.24) });
    });
  }
  drawBox(ctx, b, blockLook(st.passed, st.gateK, fadeIn));
  // Package: a gift ribbon with a bow once the change has passed gate 2.
  if (st.passed >= 2 || (st.passed === 1 && st.gateK > 0)) {
    const k = st.passed >= 2 ? 1 : st.gateK;
    const col = st.passed >= 4 ? C.paper : C.magenta;
    const xm = (b.x0 + b.x1) / 2, ym = (b.y0 + b.y1) / 2, zm = (b.z0 + b.z1) / 2;
    ctx.strokeStyle = rgba(col, 0.95 * k);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const path = (pts) => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
    path([P(b.x0, ym, b.z0), P(b.x1, ym, b.z0), P(b.x1, ym, b.z1)]);
    path([P(xm, b.y0, b.z0), P(xm, b.y1, b.z0), P(xm, b.y1, b.z1)]);
    path([P(b.x0, b.y1, zm), P(b.x1, b.y1, zm), P(b.x1, b.y0, zm)]);
    const [bx, by] = P(xm, b.y1, zm);
    const s1 = 13 * k;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(bx - s1 * 0.8, by - s1 * 0.5, s1, s1 * 0.55, -0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(bx + s1 * 0.8, by - s1 * 0.5, s1, s1 * 0.55, 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.lineCap = 'butt';
  }
  // Probe: a scan line runs down through the block inside gate 5, then a notch marks it as verified.
  if (st.dwellGate === 4) {
    const y = lerp(BLOCK, 0, easeInOut(seg(st.dwellK, 0.1, 0.8)));
    ctx.strokeStyle = C.magenta;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const a = P(b.x0 - 6, y, b.z0), c = P(b.x1, y, b.z0), d = P(b.x1, y, b.z1 + 6);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
    ctx.stroke();
  }
  if (st.passed >= 5) {
    const a = P(b.x0 + 10, BLOCK, b.z0 + 22), c = P(b.x1 - 10, BLOCK, b.z0 + 22);
    ctx.strokeStyle = C.magenta;
    ctx.lineWidth = 3;
    line(ctx, a, c);
  }
}

function prismFront() {
  const { x, w, hL, hR, z0 } = PRISM;
  return [P(x, 0, z0), P(x, hL, z0), P(x + w, hR, z0), P(x + w, 0, z0)];
}

function prismSide(yTop = PRISM.hR, yBottom = 0) {
  const { x, w, z0, z1 } = PRISM;
  return [P(x + w, yBottom, z0), P(x + w, yBottom, z1), P(x + w, yTop, z1), P(x + w, yTop, z0)];
}

function prismTop() {
  const { x, w, hL, hR, z0, z1 } = PRISM;
  return [P(x, hL, z0), P(x + w, hR, z0), P(x + w, hR, z1), P(x, hL, z1)];
}

function topAt(xl) {
  return PRISM.hL + (PRISM.hR - PRISM.hL) * (xl / PRISM.w);
}

function drawSlabs(ctx, slabs, level) {
  const { x, w, z0, z1 } = PRISM;
  ctx.save();
  // Clip to the visible prism silhouette, above the plinth.
  ctx.beginPath();
  const front = prismFront();
  const side = prismSide();
  const top = prismTop();
  [front, side, top].forEach((pts) => {
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
  });
  ctx.clip('nonzero');
  ctx.beginPath();
  ctx.rect(0, 0, W, GROUND);
  ctx.clip();

  for (const s of slabs) {
    const y0 = s.i * SLAB - s.sink;
    const y1 = Math.min((s.i + 1) * SLAB, PRISM.hR) - s.sink;
    const a = s.alpha;
    if (a <= 0) continue;
    const bright = level > 0 ? 0.14 : 0;
    // front
    ctx.fillStyle = rgba(C.plumLight, a);
    poly(ctx, [P(x, y0, z0), P(x + w, y0, z0), P(x + w, y1, z0), P(x, y1, z0)]);
    ctx.fill();
    // side
    ctx.fillStyle = rgba(C.plumSide, a);
    poly(ctx, [P(x + w, y0, z0), P(x + w, y0, z1), P(x + w, y1, z1), P(x + w, y1, z0)]);
    ctx.fill();
    if (bright) {
      ctx.fillStyle = rgba(C.paper, bright * a * clamp(level));
      poly(ctx, [P(x, y0, z0), P(x + w, y0, z0), P(x + w, y1, z0), P(x, y1, z0)]);
      ctx.fill();
    }
    // top of the slab, or the slanted prism top for the highest slab
    const topY = (s.i + 1) * SLAB;
    if (topY >= PRISM.hL && s.sink === 0) {
      ctx.fillStyle = rgba(C.plumTop, a);
      poly(ctx, prismTop());
      ctx.fill();
    } else {
      ctx.fillStyle = rgba(C.plumTop, a);
      poly(ctx, [P(x, y1, z0), P(x + w, y1, z0), P(x + w, y1, z1), P(x, y1, z1)]);
      ctx.fill();
    }
    // release seam
    ctx.strokeStyle = rgba(C.ink, 0.5 * a);
    ctx.lineWidth = 1.5;
    line(ctx, P(x, y0, z0), P(x + w, y0, z0));
    line(ctx, P(x + w, y0, z0), P(x + w, y0, z1));
  }

  if (level > 0 && level < 1) {
    const yl = PRISM.hR * easeInOut(level);
    ctx.strokeStyle = C.magenta;
    ctx.lineWidth = 3;
    const yLeft = Math.min(yl, topAt(0));
    line(ctx, P(x, yLeft, z0), P(x + w, yl, z0));
    line(ctx, P(x + w, yl, z0), P(x + w, yl, z1));
  }
  ctx.restore();
}

function drawPrismOutline(ctx, emphasis) {
  ctx.strokeStyle = rgba(C.paper, lerp(0.38, 0.9, emphasis));
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  poly(ctx, prismFront()); ctx.stroke();
  poly(ctx, prismSide()); ctx.stroke();
  poly(ctx, prismTop()); ctx.stroke();
}

function drawLabel(ctx, k) {
  const [lx, ly] = P(PRISM.x + PRISM.w / 2, 0, 0);
  ctx.textAlign = 'center';
  ctx.font = `500 36px ${FONT}`;
  ctx.letterSpacing = '4px';
  ctx.fillStyle = rgba(C.paper, lerp(0.55, 1, k));
  ctx.fillText('A3', lx + 22, ly + 70);
  ctx.letterSpacing = '0px';
  if (k > 0) {
    ctx.fillStyle = rgba(C.magenta, k);
    ctx.fillRect(lx + 22 - 16, ly + 86, 32 * easeOut(k), 3);
  }
}

function drawCaption(ctx) {
  ctx.textAlign = 'left';
  ctx.font = `22px ${FONT}`;
  ctx.fillStyle = rgba(C.paper, 0.42);
  ctx.fillText('Aj darček prejde rovnakou cestou až do produkcie.', TRACK_X0, 900);
}

function stackState(t, noWrap, hold) {
  if (hold) return { slabs: [0, 1, 2].map((i) => ({ i, sink: 0, alpha: 1 })), level: 1, emphasis: 1 };
  const tl = mod(t);
  const lands = SPAWNS.map((s) => s + LAND);
  let slabs = [];
  let level = 0;
  let emphasis = 0;
  // Dissolve of the previous cycle wraps into the start of this one.
  const dissolveK = tl < SIGN_END + DISSOLVE - LOOP ? seg(tl + LOOP, SIGN_END, SIGN_END + DISSOLVE)
    : seg(tl, SIGN_END, SIGN_END + DISSOLVE);
  const inDissolve = tl >= SIGN_END || (!noWrap && tl < SIGN_END + DISSOLVE - LOOP);
  if (inDissolve) {
    const e = easeInOut(dissolveK);
    slabs = [0, 1, 2].map((i) => ({ i, sink: e * PRISM.hR, alpha: 1 - seg(dissolveK, 0.55, 1) }));
    emphasis = 1 - seg(dissolveK, 0, 0.6);
  } else {
    slabs = lands.map((l, i) => ({ i, sink: 0, alpha: tl >= l - FLY * 0.14 ? seg(tl, l - FLY * 0.14, l) : 0 }))
      .filter((s) => s.alpha > 0);
    if (tl >= SIGN_START) {
      level = seg(tl, SIGN_START, SIGN_END);
      emphasis = level;
    }
  }
  return { slabs, level, emphasis };
}

// opts.noWrap: the first cycle starts with an empty prism (for a one-off clip instead of a loop).
export function render(ctx, t, opts = {}) {
  ctx.save();
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, H);
  drawGrid(ctx, t);
  drawGates(ctx, t, true);
  drawTrack(ctx);

  const stack = stackState(t, opts.noWrap, opts.hold);
  drawSlabs(ctx, stack.slabs, stack.level);
  drawPrismOutline(ctx, stack.emphasis);
  drawLabel(ctx, stack.emphasis);

  const tl = mod(t);
  const changes = opts.hold ? [] : SPAWNS.map((s, slot) => ({ st: changeState(tl - s), slot }))
    .filter((c) => c.st)
    .sort((a, b) => (a.st.fly ? 1 : 0) - (b.st.fly ? 1 : 0) || (a.st.x || 0) - (b.st.x || 0));
  for (const c of changes) drawChange(ctx, c.st, c.slot);

  drawGates(ctx, t, false);
  drawCaption(ctx);
  ctx.restore();
}

export { C, P, PRISM, GATES, GATE_H, TRACK_DEPTH, GROUND };
