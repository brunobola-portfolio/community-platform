// The five shots of the court, each a function of its own clock: where the boules are and where the lens is.
import { THREE, R, boule, jack, cord, burst, camera, photograph } from "./world.mjs";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (x) => (x = clamp(x), x * x * (3 - 2 * x));
const outCubic = (x) => 1 - (1 - clamp(x)) ** 3;

const boules = Array.from({ length: 16 }, (_, i) => boule(["#d4d6da", "#c8c4bd", "#b9bcc4", "#d8d2c6"][i % 4], 0.2 + (i % 3) * 0.05, i * 1.3));
const jacks = ["#e9b469", "#f2c230", "#5fb8f0", "#8fd43a"].map((c) => jack(c));
const cords = { side: cord(7.2, -9, 7.2, 9), a: cord(-6, -1.45, 6, -1.45), b: cord(-6, 1.45, 6, 1.45) };
const dust = [burst(1), burst(2, 60, 60), burst(3, 26, 16)];
const AXIS = V(0, 0, -1), turn = (angle, axis = AXIS) => new THREE.Quaternion().setFromAxisAngle(axis, angle);

function clear() {
  boules.forEach((b) => b.hide()); jacks.forEach((j) => j.hide());
  Object.values(cords).forEach((c) => (c.visible = false));
  dust.forEach((d) => d(0, 0, -1));
}
function look(from, to, fov, focus, aperture) {
  camera.position.copy(from); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(to); camera.updateProjectionMatrix();
  return { focus, aperture };
}
/** A boule in the air lands at x0, hops, then rolls to x1 and dies there. */
function lob(age, { x0, x1, z, height = 3.4, reach = 5 }) {
  if (age < 0) return { x: x0 + reach * age * 1.4, y: height * (1 - (1 + age * 1.55) ** 2) * (age > -1.3 ? 1 : 1) + 0.0, roll: age * 5 };
  const k = 1 - Math.exp(-age * 1.9), hop = age < 0.34 ? 0.24 * Math.sin((age / 0.34) * Math.PI) : age < 0.52 ? 0.05 * Math.sin(((age - 0.34) / 0.18) * Math.PI) : 0;
  const x = lerp(x0, x1, k / (1 - Math.exp(-1.9 * 3)));
  return { x: Math.min(x, x1), y: hop, roll: (Math.min(x, x1) - x0) / R, z };
}

const SHOTS = {
  // 1. The point: a boule comes from the far end and stops beside the jack
  point(t) {
    clear();
    const age = (t - 2.05) * 0.95, p = lob(age, { x0: -2.6, x1: -0.62 });
    jacks[0].at(0, 0, 0, turn(0.7));
    if (t > 0.9) boules[0].at(p.x, 0.05, Math.max(0, p.y), turn(p.roll));
    boules[3].at(1.75, -1.5); boules[5].at(-1.2, -2.6);
    dust[0](-2.6, 0.05, age, 0.7);
    const k = ease(t / 6);
    return look(V(lerp(2.5, 1.35, k), lerp(0.42, 0.5, k), lerp(3.5, 2.75, k)), V(lerp(-0.6, -0.32, k), lerp(0.62, 0.3, k), -0.3), lerp(33, 27, k), V(-0.1, 0.2, 0.05), 0.075);
  },
  // 2. The shot: another boule takes its place and sends it away. Time slows down at the touch.
  strike(t) {
    clear();
    const HIT = 1.55, slow = t < HIT ? t - HIT : (t - HIT) * 0.34 + 0.66 * Math.max(0, t - HIT - 1.5);
    const x = -0.62;
    jacks[0].at(0, 0.62, 0, turn(0.7));
    boules[3].at(1.75, -1.5); boules[5].at(-1.2, -2.6);
    if (slow < 0) {
      const a = -slow;
      boules[0].at(x, 0.05, 0, turn(5.35));
      if (a < 1) boules[1].at(x - 2 * R - a * 9, 0.05, Math.max(0, a * 3.1 - a * a * 1.2), turn(-a * 7));
    } else {
      const away = 6.6 * (1 - Math.exp(-slow * 1.25));
      boules[1].at(x - 2 * R + 0.1 + 0.32 * (1 - Math.exp(-slow * 3)), 0.05, 0.10 * Math.max(0, Math.sin(Math.min(slow * 7, Math.PI))), turn(slow < 1.2 ? -3 * slow : -3.6));
      boules[0].at(x + away, 0.05, 0.16 * Math.max(0, Math.sin(Math.min(slow * 5, Math.PI))), turn(5.35 + away / R));
    }
    dust[1](x - 0.35, 0.05, slow * 1.1, 1.1, 1.15);
    const k = ease(t / 5);
    return look(V(lerp(-0.5, 0.7, k), 0.52, lerp(4.1, 3.7, k)), V(lerp(-0.9, 0.35, k), lerp(0.5, 0.36, k), 0), 27, V(-0.5, 0.3, 0.05), 0.06);
  },
  // 3. It rolls on, over the string, into the court next door, where another jack is waiting
  onward(t) {
    clear();
    const k = 1 - Math.exp(-t * 0.62), end = 1 - Math.exp(-0.62 * 6.4), x = lerp(1.2, 9.75, Math.min(1, k / end));
    cords.side.visible = true;
    const over = Math.exp(-(((x - 7.2) / 0.3) ** 2)) * 0.09;
    boules[0].at(x, 0.05, over, turn(x / R));
    jacks[1].at(10.45, 0.3, 0, turn(1.4));
    boules[2].at(11.7, -0.9); boules[4].at(12.6, -2.6); boules[6].at(9.4, -2.2);
    dust[2](7.2, 0.05, t - 1.92, 0.4, 0.5);
    const c = ease(t / 6), cx = lerp(x + 0.7, 10.35, ease((t - 1.2) / 4));
    return look(V(cx + 1.0, lerp(0.42, 0.66, c), lerp(3.1, 3.9, c)), V(cx - 0.25, lerp(0.34, 0.3, c), 0), 28, V(x, 0.35, 0.2), 0.06);
  },
  // 4. Sixteen teams seen from above: they split into the three brackets
  lanes(t, times) {
    clear();
    cords.a.visible = cords.b.visible = t > times.split - 0.2;
    boules.forEach((b, i) => {
      const { x, z } = laneSpot(i, t, times);
      const from = laneSpot(i, t - 0.001, times), d = Math.hypot(x - from.x, z - from.z);
      b.dist = (d > 0 ? Math.hypot(x + 6, z) : b.dist ?? 0);
      b.at(x, z, 0, turn((x + z * 1.3 + i) / R, V(0.55, 0, -0.83)));
    });
    const k = ease(t / times.end);
    const side = 2.3 * ease((t - times.split) / 2);
    return look(V(side, lerp(11.2, 12.4, k), lerp(8.2, 7.2, k)), V(side, 0, lerp(0.35, 0.2, k)), 33, V(side, 0.3, 0.2), 0.11);
  },
  // 5. Three jacks, three boules beside them, the evening behind
  outro(t) {
    clear();
    [[-2.1, 0.35, 3], [0, 0, 1], [2.1, 0.35, 2]].forEach(([x, z, j], i) => {
      jacks[j].at(x + 0.32, z + 0.42, 0, turn(j)); boules[i * 2].at(x - 0.2, z - 0.05, 0, turn(1 + i));
    });
    boules[7].at(-4.6, -2.6); boules[9].at(4.4, -3);
    const k = t / 9;
    return look(V(lerp(-1.3, 0.9, k), lerp(0.62, 0.85, k), lerp(5.6, 6.3, k)), V(0, lerp(0.95, 1.2, k), 0), 34, V(0, 0.3, 0.2), 0.085);
  },
};

const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
/** Where team i stands: four by four, then two lanes of eight, then the last four one lane lower. */
export function laneSpot(i, t, times) {
  const col = i % 4, row = Math.floor(i / 4), start = { x: (col - 1.5) * 1.15, z: (row - 1.5) * 1.15 };
  const wins = row < 2, n = wins ? row * 4 + col : (row - 2) * 4 + col, lane = { x: -3.9 + n * 1.0, z: wins ? -2.75 : 0 };
  const a = outCubic((t - times.split - order[n] * 0.05) / 1.5), p = { x: lerp(start.x, lane.x, a), z: lerp(start.z, lane.z, a) };
  if (wins || n % 2 === 0) return p;
  const third = { x: -2.4 + ((n - 1) / 2) * 1.25, z: 2.75 }, b = outCubic((t - times.third - n * 0.05) / 1.4);
  return { x: lerp(p.x, third.x, b), z: lerp(p.z, third.z, b) };
}

/** The height, on the 1920x1080 picture of the last frame, of the middle of a lane. */
export const laneOnScreen = (i) => (1 - V(0, 0.3, [-2.75, 0, 2.75][i]).project(camera).y) * 540;
export function court(name, t, times, options) { return photograph((s) => SHOTS[name](s, times), t, options); }
