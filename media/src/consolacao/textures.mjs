// Everything the 3D court is painted with, drawn from numbers: no photographs, no downloads.
import * as THREE from "three";

export function seeded(seed) {
  let s = seed * 2654435761 >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const sheet = (w, h, fill) => { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"); g.fillStyle = fill; g.fillRect(0, 0, w, h); return { c, g }; };
const texture = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };

/** The grooves of a competition boule, its scratches, and the grain of the wooden jack. */
export function boulePattern() {
  const W = 4096, H = 2048, rnd = seeded(3);
  const b = sheet(W, H, "#b4b4b4"), r = sheet(W, H, "#8c8c8c"), w = sheet(1024, 512, "#999");
  const ring = (y, dark) => { for (const [dy, a] of [[-8, .3], [-5, .8], [-2, 1], [2, 1], [5, .8], [8, .3]]) { b.g.fillStyle = `rgba(${dark},${a})`; b.g.fillRect(0, y + dy - 2, W, 4); } };
  for (const y of [.30, .335, .37, .5, .63, .665, .70]) { ring(y * H, "20,20,20"); r.g.fillStyle = "rgba(255,255,255,.55)"; r.g.fillRect(0, y * H - 6, W, 12); }
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W, y = rnd() * H, l = 10 + rnd() * 120, a = rnd() * 6.3;
    for (const [g, v] of [[b.g, `rgba(60,60,60,${.05 + rnd() * .2})`], [r.g, `rgba(255,255,255,${.05 + rnd() * .22})`]]) {
      g.strokeStyle = v; g.lineWidth = .8 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .5); g.stroke();
    }
  }
  // Dust that the ground leaves on the steel
  for (let i = 0; i < 2600; i++) { const s = 2 + rnd() * 26; r.g.fillStyle = `rgba(255,255,255,${rnd() * .10})`; r.g.beginPath(); r.g.ellipse(rnd() * W, rnd() * H, s, s * .6, rnd() * 3, 0, 7); r.g.fill(); }
  for (let y = 0; y < 512; y += 3) { w.g.fillStyle = `rgba(${rnd() > .5 ? "40,40,40" : "230,230,230"},${rnd() * .35})`; w.g.fillRect(0, y + rnd() * 2, 1024, 1 + rnd() * 2); }
  return { bump: texture(b.c), rough: texture(r.c), wood: texture(w.c) };
}

export function groundTextures() {
  const N = 2048, rnd = seeded(11), c = sheet(N, N, "#b48e66"), b = sheet(N, N, "#808080");
  const wrap = (x, y, s, draw) => { for (const ox of [0, x < s ? N : x > N - s ? -N : 0]) for (const oy of [0, y < s ? N : y > N - s ? -N : 0]) draw(x + ox, y + oy); };
  for (let i = 0; i < 420; i++) {
    const s = 60 + rnd() * 260, x = rnd() * N, y = rnd() * N, dark = rnd() > .5, a = .02 + rnd() * .05;
    wrap(x, y, s, (px, py) => { const q = c.g.createRadialGradient(px, py, 0, px, py, s); q.addColorStop(0, dark ? `rgba(92,62,38,${a})` : `rgba(236,206,164,${a})`); q.addColorStop(1, "rgba(0,0,0,0)"); c.g.fillStyle = q; c.g.fillRect(px - s, py - s, 2 * s, 2 * s); });
  }
  for (let i = 0; i < 90000; i++) {
    const s = 1 + 5.5 * rnd() ** 3, x = rnd() * N, y = rnd() * N, l = 32 + rnd() * 48, rot = rnd() * 3, v = Math.round(90 + rnd() * 150);
    wrap(x, y, s, (px, py) => {
      c.g.fillStyle = `hsla(${24 + rnd() * 14},${18 + rnd() * 22}%,${l}%,.75)`; c.g.beginPath(); c.g.ellipse(px, py, s, s * .75, rot, 0, 7); c.g.fill();
      b.g.fillStyle = `rgba(${v},${v},${v},.8)`; b.g.beginPath(); b.g.ellipse(px, py, s, s * .75, rot, 0, 7); b.g.fill();
    });
  }
  return { color: texture(c.c, true), bump: texture(b.c) };
}

export function softDisc(rgba, hard = 0) {
  const { c, g } = sheet(256, 256, "rgba(0,0,0,0)"); g.clearRect(0, 0, 256, 256);
  const q = g.createRadialGradient(128, 128, 128 * hard, 128, 128, 127);
  q.addColorStop(0, rgba + "1)"); if (!hard) q.addColorStop(.35, rgba + ".55)"); q.addColorStop(1, rgba + "0)");
  g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  return texture(c, true);
}
export function puff() {
  const { c, g } = sheet(256, 256, "rgba(0,0,0,0)"), rnd = seeded(9); g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.3, d = rnd() ** .8 * 70, s = 18 + rnd() * 40, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
    const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, "rgba(255,255,255,.16)"); q.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  }
  return texture(c, true);
}

/** Late afternoon: warm where the sun is, violet above. With ground, it is what the steel reflects. */
export function skyScene(sun, { ground = true } = {}) {
  const s = new THREE.Scene(), dir = sun.clone().normalize();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(300, 64, 40), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: dir }, earth: { value: ground ? 1 : 0 } },
    vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float earth;
      void main(){ vec3 n=normalize(d); float h=max(n.y,0.), m=max(dot(n,sun),0.);
        vec3 c=mix(vec3(.80,.34,.13),vec3(.10,.13,.27),pow(h,.40));
        c+=vec3(1.1,.45,.13)*pow(m,5.)*.75+vec3(2.6,1.4,.6)*pow(m,60.)+vec3(60.,44.,26.)*smoothstep(.9985,.9995,m);
        float trees=.10+.05*sin(atan(n.z,n.x)*9.)+.03*sin(atan(n.z,n.x)*23.);
        if(earth>.5){ c=mix(vec3(.05,.045,.03),c,smoothstep(trees-.03,trees+.03,n.y)); vec2 q=n.xz/max(-n.y,.02); float grain=.5+.5*sin(q.x*9.+sin(q.y*7.))*sin(q.y*11.+sin(q.x*5.));
          vec3 sand=vec3(.95,.50,.24)*(.42+.5*pow(max(dot(normalize(n.xz),normalize(sun.xz)),0.),2.)+.28*grain*smoothstep(-.1,-.5,n.y))*mix(1.,.28,smoothstep(-.55,-1.,n.y));
          c=mix(sand,c,smoothstep(-.03,.015,n.y)); }
        gl_FragColor=vec4(c,1.); }`,
  })));
  return s;
}
