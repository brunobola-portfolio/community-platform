// Cuts the square social clips from the finished films: a few moments joined with short fades,
// framed by the branded bands of square.html, over a stretch of the first film's music.
//
//   node square.mjs           -> ../community-platform-square.mp4 (1080x1080, ~36 s, H.264 + AAC)
//   node square.mjs petanca   -> ../community-platform-petanca-square.mp4 (from two films, ~36 s)
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromePath } from "./film.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const MEDIA = join(HERE, "..");
const FADE = 0.4;
const VIDEO_TOP = 236; // (1080 - 608) / 2: the 16:9 film sits between the two bands

// Moments are [film, start, length] in seconds; the music comes from the first film, from `music` on
const CLIPS = {
  torneios: {
    films: ["community-platform-film.mp4"], video: "community-platform-square.mp4", music: 60,
    title: "Um torneio, do evento ao pódio", line: "Inscrições, pagamentos, sorteio e resultados ao vivo no televisor.",
    // intro, phone sign-up, payments, results, venue TV, podium, outro
    moments: [[0, 1, 3.5], [0, 22.5, 7], [0, 49.5, 4.5], [0, 71, 5.5], [0, 79, 6.5], [0, 97.5, 5.5], [0, 108.5, 5.5]],
  },
  petanca: {
    films: ["community-platform-consolacao.mp4", "community-platform-petanca.mp4"], video: "community-platform-petanca-square.mp4", music: 29.4,
    title: "O clube de petanca num só sítio", line: "Inscrições, pistas, televisor e consolação para quem perde.",
    // the throw, club page, phone sign-up, results at the courts, the three brackets, venue TV, podium, outro
    moments: [[0, 1, 4], [1, 5, 4], [1, 29, 4.2], [1, 39.4, 5.2], [0, 20.2, 7.2], [0, 47.6, 4.6], [1, 52.8, 4.4], [0, 65, 6]],
  },
};
const name = process.argv[2] ?? "torneios";
if (!Object.hasOwn(CLIPS, name)) throw new Error(`Unknown clip "${name}". Use one of: ${Object.keys(CLIPS).join(", ")}`);
const { films, video, music, title, line, moments: MOMENTS } = CLIPS[name];
const OUT = join(HERE, "out", "square", name);

async function renderOverlay() {
  const browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  await page.goto(pathToFileURL(join(HERE, "square.html")).href, { waitUntil: "networkidle" });
  await page.evaluate(([heading, text]) => {
    document.querySelector("h1").textContent = heading;
    document.querySelector(".bot p").textContent = text;
    return document.fonts.ready;
  }, [title, line]);
  await page.screenshot({ path: join(OUT, "overlay.png"), omitBackground: true });
  await browser.close();
}

function filterGraph() {
  const parts = MOMENTS.map(([film, start, length], i) =>
    `[${film}:v]trim=start=${start}:duration=${length},setpts=PTS-STARTPTS,scale=1080:608,fps=30,format=yuv420p[v${i}]`);
  let previous = "v0";
  let offset = MOMENTS[0][2] - FADE;
  for (let i = 1; i < MOMENTS.length; i++) {
    parts.push(`[${previous}][v${i}]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(2)}[x${i}]`);
    previous = `x${i}`;
    offset += MOMENTS[i][2] - FADE;
  }
  const total = (offset + FADE).toFixed(2);
  parts.push(`color=c=0x0B1220:s=1080x1080:r=30:d=${total}[bg]`);
  parts.push(`[bg][${previous}]overlay=0:${VIDEO_TOP}:shortest=1[framed]`);
  parts.push(`[framed][${films.length}:v]overlay=0:0,format=yuv420p[vout]`);
  parts.push(`[0:a]atrim=start=${music}:duration=${total},asetpts=PTS-STARTPTS,afade=t=in:d=0.6,afade=t=out:st=${(total - 2.2).toFixed(2)}:d=2.2[aout]`);
  return parts.join(";\n");
}

mkdirSync(OUT, { recursive: true });
await renderOverlay();
const graph = join(OUT, "filter.txt");
writeFileSync(graph, filterGraph());
const result = spawnSync("ffmpeg", [
  "-v", "error", "-y",
  ...films.flatMap((film) => ["-i", join(MEDIA, film)]),
  "-loop", "1", "-i", join(OUT, "overlay.png"),
  "-/filter_complex", graph,
  "-map", "[vout]", "-map", "[aout]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20",
  "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest",
  join(MEDIA, video),
], { stdio: "inherit" });
process.exit(result.status ?? 1);
