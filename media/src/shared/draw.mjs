// Drawing helpers shared by the films: background, framed shots, phone, TV, titles and labels.
// Every page that imports this has a <canvas id="c"> and the elements named in section() and label().
const c = document.getElementById("c");
export const g = c.getContext("2d");
export const $ = (id) => document.getElementById(id);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const span = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (x) => (x = clamp(x), x * x * (3 - 2 * x));
// Scenes ease out a little faster than they ease in, so the gap between two scenes stays short.
export const win = (t, a, b, d = .45) => Math.min(smooth(span(t, a, a + d)), 1 - smooth(span(t, b - d * .7, b)));

// Where this film's captures live, and how many numbered scenes it has: each page sets its own.
let captures = "/out/", total = 12;
export function setup(o) { captures = o.captures; total = o.total; }

// ---- images (frame sequences are big; keep a small window in memory)
const cache = new Map();
export function img(path) {
  if (cache.has(path)) return cache.get(path);
  const p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(path)); i.src = captures + path; })
    .then((i) => i.decode().then(() => i));
  cache.set(path, p);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return p;
}
export const still = (n) => img(`stills/${n}.png`);
export const seq = (dir, i) => img(`seq/${dir}/${String(i).padStart(4, "0")}.png`);
export const seqAt = (dir, n, t, [a, b]) => seq(dir, Math.round(clamp((t - a) / (b - a)) * (n - 1)));

// ---- drawing
export function bg(t) {
  g.fillStyle = "#0B1220"; g.fillRect(0, 0, 1920, 1080);
  const x = 960 + Math.sin(t * .23) * 380, y = 540 + Math.cos(t * .17) * 160;
  const r = g.createRadialGradient(x, y, 0, x, y, 1100);
  r.addColorStop(0, "rgba(127,197,40,.16)"); r.addColorStop(.45, "rgba(127,197,40,.04)"); r.addColorStop(1, "rgba(127,197,40,0)");
  g.fillStyle = r; g.fillRect(0, 0, 1920, 1080);
  const r2 = g.createRadialGradient(1920 - x * .6, 1080 - y * .4, 0, 1920 - x * .6, 1080 - y * .4, 800);
  r2.addColorStop(0, "rgba(56,189,248,.05)"); r2.addColorStop(1, "rgba(56,189,248,0)");
  g.fillStyle = r2; g.fillRect(0, 0, 1920, 1080);
  g.fillStyle = "rgba(148,163,184,.06)";
  for (let gx = 30; gx < 1920; gx += 40) for (let gy = 30; gy < 1080; gy += 40) g.fillRect(gx, gy, 2, 2);
}
export function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function shot(im, s, d, { radius = 20, alpha = 1, shadow = true, border = true } = {}) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha;
  if (shadow) { g.save(); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = 70; g.shadowOffsetY = 26; rr(d.x, d.y, d.w, d.h, radius); g.fillStyle = "#000"; g.fill(); g.restore(); }
  rr(d.x, d.y, d.w, d.h, radius); g.clip();
  g.drawImage(im, s.x, s.y, s.w, s.h, d.x, d.y, d.w, d.h);
  g.restore();
  if (border) { g.save(); g.globalAlpha = alpha * .9; rr(d.x + .5, d.y + .5, d.w - 1, d.h - 1, radius); g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 1.5; g.stroke(); g.restore(); }
}
export const FULL = { x: 0, y: 0, w: 1920, h: 1080 };
export const PHONE = { x: 0, y: 0, w: 1170, h: 2532 };
export const fitW = (s, cx, cy, w) => ({ x: cx - w / 2, y: cy - (w * s.h / s.w) / 2, w, h: w * s.h / s.w });
export const fitH = (s, cx, cy, h) => ({ x: cx - (h * s.w / s.h) / 2, y: cy - h / 2, w: h * s.w / s.h, h });
export const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

/** A shot that changes picture at the given times, cross-fading each change. */
export async function steps(list, t) {
  let k = 0;
  for (let i = 0; i < list.length; i++) if (t >= list[i][0]) k = i;
  const cur = await list[k][1]();
  const x = k > 0 ? ease(span(t, list[k][0], list[k][0] + .45)) : 1;
  const prev = k > 0 && x < 1 ? await list[k - 1][1]() : null;
  return { cur, prev, x, k };
}
export function drawSteps(st, s, d, opts = {}) {
  if (st.prev) { shot(st.prev, s, d, opts); shot(st.cur, s, d, { ...opts, alpha: (opts.alpha ?? 1) * st.x, shadow: false }); }
  else shot(st.cur, s, d, opts);
}

/** A phone: dark bezel, rounded screen, the island. h is the outer height. */
export function phone(st, cx, cy, h, alpha = 1, slide = false) {
  if (alpha <= 0) return;
  const w = h * .49, b = h * .018, R = h * .075;
  g.save(); g.globalAlpha = alpha;
  g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 80; g.shadowOffsetY = 30;
  rr(cx - w / 2, cy - h / 2, w, h, R); g.fillStyle = "#05080F"; g.fill(); g.restore();
  rr(cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2, R); g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2; g.stroke();
  const sx = cx - w / 2 + b, sy = cy - h / 2 + b, sw = w - 2 * b, sh = h - 2 * b;
  g.save(); rr(sx, sy, sw, sh, R - b); g.clip();
  const crop = { x: 0, y: 0, w: 1170, h: 1170 * sh / sw };
  if (st.prev && slide) {
    const off = sw * ease(st.x);
    g.drawImage(st.prev, crop.x, crop.y, crop.w, crop.h, sx - off, sy, sw, sh);
    g.drawImage(st.cur, crop.x, crop.y, crop.w, crop.h, sx + sw - off, sy, sw, sh);
  } else {
    if (st.prev) g.drawImage(st.prev, crop.x, crop.y, crop.w, crop.h, sx, sy, sw, sh);
    g.globalAlpha = alpha * (st.prev ? st.x : 1);
    g.drawImage(st.cur, crop.x, crop.y, crop.w, crop.h, sx, sy, sw, sh);
  }
  g.restore();
  g.fillStyle = "#05080F"; rr(cx - w * .14, sy + h * .012, w * .28, h * .028, h * .014); g.fill();
  g.restore();
}

/** A TV on a stand: thin bezel, the venue screen inside. */
export function tv(st, cx, cy, w, alpha = 1) {
  if (alpha <= 0) return;
  const h = w * 9 / 16, b = w * .012;
  g.save(); g.globalAlpha = alpha;
  g.fillStyle = "#1E293B"; g.fillRect(cx - w * .015, cy + h / 2, w * .03, h * .07);
  rr(cx - w * .14, cy + h / 2 + h * .065, w * .28, h * .018, 6); g.fill();
  g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 90; g.shadowOffsetY = 30;
  rr(cx - w / 2 - b, cy - h / 2 - b, w + 2 * b, h + 2 * b, 14); g.fillStyle = "#04060B"; g.fill(); g.restore();
  rr(cx - w / 2 - b + 1, cy - h / 2 - b + 1, w + 2 * b - 2, h + 2 * b - 2, 14); g.strokeStyle = "rgba(255,255,255,.14)"; g.lineWidth = 2; g.stroke();
  const d = { x: cx - w / 2, y: cy - h / 2, w, h };
  g.restore();
  drawSteps(st, FULL, d, { radius: 4, alpha, shadow: false, border: false });
}

/** A soft highlight ring that draws attention to part of a shot. */
export function ring(d, alpha, color = "#FBBF24") {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 4; g.shadowColor = color; g.shadowBlur = 24;
  rr(d.x - 6, d.y - 6, d.w + 12, d.h + 12, 14); g.stroke(); g.restore();
}
// a rect in capture pixels mapped into a destination drawn from source s
export const mapRect = (r, s, d) => ({ x: d.x + (r.x - s.x) * d.w / s.w, y: d.y + (r.y - s.y) * d.h / s.h, w: r.w * d.w / s.w, h: r.h * d.h / s.h });

export function show(id, o, dy = 0) { const e = $(id); e.style.opacity = o; e.style.transform = `translateY(${(1 - o) * 24 + dy}px)`; }
let secKey = "";
export function section(t, [a, b], n, eyebrow, h, p, chips = [], top = 300) {
  const key = n + eyebrow;
  if (secKey !== key) {
    secKey = key;
    $("secStep").textContent = n ? `${String(n).padStart(2, "0")} / ${String(total).padStart(2, "0")}` : "";
    $("secEyebrow").textContent = eyebrow; $("secH").innerHTML = h; $("secP").innerHTML = p;
    $("secChips").innerHTML = chips.map((c) => `<span class="chip"><i></i>${c}</span>`).join("");
  }
  $("sec").style.top = top + "px";
  show("sec", win(t, a + .15, b, .5));
}
export function label(id, text, x, y, o, style = "") {
  const e = $(id); e.textContent = text; e.style.left = x + "px"; e.style.top = y + "px"; e.style.cssText += style; show(id, o);
}
