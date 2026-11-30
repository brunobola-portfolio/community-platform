// Cuts the square social clip from the finished film: seven moments joined with short fades,
// framed by the branded bands of square.html, over a stretch of the film's own music.
//
//   node square.mjs   -> ../community-platform-square.mp4 (1080x1080, ~36 s, H.264 + AAC)
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromePath } from "./film.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const MEDIA = join(HERE, "..");
const OUT = join(HERE, "out", "square");
const FADE = 0.4;
const VIDEO_TOP = 236; // (1080 - 608) / 2: the 16:9 film sits between the two bands
const MUSIC_FROM = 60; // seconds into the film: drums and arpeggio are both playing

// [start, length] in the film: intro, phone sign-up, payments, results, venue TV, podium, outro
const MOMENTS = [[1, 3.5], [22.5, 7], [49.5, 4.5], [71, 5.5], [79, 6.5], [97.5, 5.5], [108.5, 5.5]];

async function renderOverlay() {
  const browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  await page.goto(pathToFileURL(join(HERE, "square.html")).href, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(OUT, "overlay.png"), omitBackground: true });
  await browser.close();
}

function filterGraph() {
  const parts = MOMENTS.map(([start, length], i) =>
    `[0:v]trim=start=${start}:duration=${length},setpts=PTS-STARTPTS,scale=1080:608,fps=30,format=yuv420p[v${i}]`);
  let previous = "v0";
  let offset = MOMENTS[0][1] - FADE;
  for (let i = 1; i < MOMENTS.length; i++) {
    parts.push(`[${previous}][v${i}]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(2)}[x${i}]`);
    previous = `x${i}`;
    offset += MOMENTS[i][1] - FADE;
  }
  const total = (offset + FADE).toFixed(2);
  parts.push(`color=c=0x0B1220:s=1080x1080:r=30:d=${total}[bg]`);
  parts.push(`[bg][${previous}]overlay=0:${VIDEO_TOP}:shortest=1[framed]`);
  parts.push("[framed][1:v]overlay=0:0,format=yuv420p[vout]");
  parts.push(`[0:a]atrim=start=${MUSIC_FROM}:duration=${total},asetpts=PTS-STARTPTS,afade=t=in:d=0.6,afade=t=out:st=${(total - 2.2).toFixed(2)}:d=2.2[aout]`);
  return parts.join(";\n");
}

mkdirSync(OUT, { recursive: true });
await renderOverlay();
const graph = join(OUT, "filter.txt");
writeFileSync(graph, filterGraph());
const result = spawnSync("ffmpeg", [
  "-v", "error", "-y",
  "-i", join(MEDIA, "community-platform-film.mp4"),
  "-loop", "1", "-i", join(OUT, "overlay.png"),
  "-/filter_complex", graph,
  "-map", "[vout]", "-map", "[aout]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20",
  "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest",
  join(MEDIA, "community-platform-square.mp4"),
], { stdio: "inherit" });
process.exit(result.status ?? 1);
