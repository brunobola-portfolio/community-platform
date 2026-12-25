// Writes the README poster (../poster.png, 1920x1080) and GitHub's social preview
// (../social-preview-full.png) in the film's look. `node stills.mjs petanca` writes that film's poster only.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openFilm } from "./film.mjs";
import { pickFilm } from "./films.mjs";

const MEDIA = join(dirname(fileURLToPath(import.meta.url)), "..");
const { film } = pickFilm(process.argv.slice(2));
const { page, close } = await openFilm(film);
await page.evaluate(() => window.poster());
await page.screenshot({ path: film.poster });
if (film.name === "torneios") {
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.screenshot({ path: join(MEDIA, "social-preview-full.png"), clip: { x: 0, y: 60, width: 1920, height: 960 } });
}
await close();
console.log(`${film.poster} written`);
