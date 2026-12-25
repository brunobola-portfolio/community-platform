// Renders film.html frame by frame and encodes the product film with the synthesized soundtrack.
//
//   node film.mjs                 -> ../community-platform-film.mp4 (1080p30, H.264 + AAC)
//   node film.mjs --stills 2,9,17 -> out/preview-<t>.png only (quick check of single moments)
//   node film.mjs petanca [...]   -> the same for another film of films.mjs
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, dirname, extname, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { pickFilm } from "./films.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TYPES = { ".html": "text/html", ".css": "text/css", ".mjs": "text/javascript", ".png": "image/png", ".js": "text/javascript" };

export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = join(os.homedir(), "AppData", "Local", "ms-playwright");
  const dirs = existsSync(root) ? readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) for (const sub of ["chrome-win64", "chrome-win", "chrome-linux"]) {
    const p = join(root, d, sub, process.platform === "win32" ? "chrome.exe" : "chrome");
    if (existsSync(p)) return p;
  }
  return undefined;
}

export async function openFilm(film = pickFilm([]).film) {
  const server = createServer(async (req, res) => {
    const path = resolve(HERE, "." + decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!path.startsWith(resolve(HERE) + sep) || !(extname(path) in TYPES)) { res.writeHead(403).end(); return; }
    let body;
    try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  // Headless Chromium draws WebGL on the processor unless it is told to use the graphics card
  const args = process.platform === "win32" ? ["--use-angle=d3d11", "--ignore-gpu-blocklist"] : ["--ignore-gpu-blocklist"];
  const browser = await chromium.launch({ executablePath: chromePath(), args });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/${film.page}`);
  await page.waitForFunction(() => window.ready);
  await page.evaluate(() => window.ready);
  return { page, close: async () => { await browser.close(); server.close(); } };
}

async function main() {
  const { film, args } = pickFilm(process.argv.slice(2));
  const { FPS, DURATION } = await film.timeline();
  const stillsArg = args.indexOf("--stills");
  const { page, close } = await openFilm(film);
  if (stillsArg >= 0) {
    for (const t of args[stillsArg + 1].split(",").map(Number)) {
      await page.evaluate((t) => window.render(t), t);
      await page.screenshot({ path: join(film.out, `preview-${t}.png`) });
    }
    await close();
    return;
  }
  await close();
  // More pieces than browsers: some scenes take five times longer, and nobody waits idle for them
  const frames = Math.round(DURATION * FPS), jobs = Number(process.env.JOBS ?? 3), pieces = jobs * 4, t0 = Date.now();
  const cut = Array.from({ length: pieces + 1 }, (_, i) => Math.round((frames * i) / pieces));
  const parts = cut.slice(1).map((_, i) => join(film.out, `part-${String(i).padStart(2, "0")}.mkv`)), queue = [...parts.keys()];
  await Promise.all(Array.from({ length: jobs }, async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      await segment(film, FPS, cut[i], cut[i + 1], parts[i]);
      console.log(`piece ${i + 1}/${pieces} done (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
  }));
  const list = join(film.out, "parts.txt");
  writeFileSync(list, parts.map((p) => `file '${p.replaceAll("\\", "/")}'`).join("\n"));
  await ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-i", join(film.out, "soundtrack.wav"),
    "-c:v", "libx264", "-preset", "slow", "-crf", String(film.crf), "-pix_fmt", "yuv420p",
    "-maxrate", `${film.maxrate}k`, "-bufsize", `${film.maxrate * 2}k`, "-g", "60",
    "-c:a", "aac", "-b:a", film.audio, "-shortest", "-movflags", "+faststart", film.video]);
  console.log(`${film.video}: ${(statSync(film.video).size / 1e6).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

const ffmpeg = (args, stdin = "inherit") => {
  const child = spawn("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: [stdin, "inherit", "inherit"] });
  const done = new Promise((ok, no) => child.on("close", (code) => (code ? no(new Error(`ffmpeg ended with ${code}`)) : ok())));
  return stdin === "pipe" ? { child, done } : done;
};

/** Frames [from, to) in a browser of their own, almost lossless: the final encode comes after joining them. */
async function segment(film, fps, from, to, path) {
  const { page, close } = await openFilm(film);
  const png = film.frames === "png";
  const { child, done } = ffmpeg(["-f", "image2pipe", "-framerate", String(fps), "-c:v", png ? "png" : "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p", path], "pipe");
  for (let f = from; f < to; f++) {
    await page.evaluate((t) => window.render(t), f / fps);
    const buf = await page.screenshot(png ? { type: "png" } : { type: "jpeg", quality: 96 });
    if (!child.stdin.write(buf)) await new Promise((r) => child.stdin.once("drain", r));
  }
  child.stdin.end();
  await done; await close();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
