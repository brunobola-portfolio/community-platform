// Writes the README poster (../poster.png, 1920x1080) and GitHub's social preview
// (../social-preview.png, 1280x640) in the film's look.
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { openFilm } from "./film.mjs";

const MEDIA = join(dirname(fileURLToPath(import.meta.url)), "..");
const { page, close } = await openFilm();
await page.evaluate(() => window.poster());
await page.screenshot({ path: join(MEDIA, "poster.png") });
await page.setViewportSize({ width: 1920, height: 960 });
await page.screenshot({ path: join(MEDIA, "social-preview-full.png"), clip: { x: 0, y: 60, width: 1920, height: 960 } });
await close();
console.log("poster.png, social-preview-full.png");
