// Drives the demo association (fictitious "ACR Vila Nova") through a whole tournament and saves
// the stills and frame sequences the film is made of: out/stills/*.png and out/seq/<name>/0000.png.
//
//   node capture.mjs            -> every stage, in order (resets the film's event first)
//   node capture.mjs draw tv    -> only these stages (they expect the earlier ones to have run)
//   node capture.mjs petanca …  -> the same for another film of films.mjs (saved in out/petanca/)
//
// Env: CP_BASE (demo site), CP_PASSWORD (demo admin), CP_CONVEX_DIR (checkout whose .env.local points
// at the demo deployment, used for the reset and the bulk data), CP_FORBIDDEN (comma-separated words
// that must never appear on screen: a real client's name, for example).
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { launch, login, BASE, pause } from "./lib.mjs";
import { pickFilm } from "./films.mjs";

const { film, args: wanted } = pickFilm(process.argv.slice(2));
const { STAGES } = await film.stages();
const OUT = film.out;
const FORBIDDEN = (process.env.CP_FORBIDDEN ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

async function guard(page) {
  if (!FORBIDDEN.length) return;
  const text = (await page.evaluate(() => document.title + " " + document.body.innerText)).toLowerCase();
  const hit = FORBIDDEN.find((w) => text.includes(w));
  if (hit) throw new Error(`"${hit}" is on screen at ${page.url()}: refusing to save a frame.`);
}

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const DESK = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 };

/** A fresh page for a stage. `screen` adjusts the browser: a zoomed desktop, another time zone. */
async function open({ phone, admin, screen }) {
  const context = await browser.newContext({ ...(phone ? PHONE : DESK), ...screen });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.error("  page error:", e.message));
  if (admin) await login(page, { phone });
  return page;
}

function kit(page) {
  return {
    page, BASE, pause, OUT,
    /** A second screen in the same stage, such as the TV that answers to the phone. */
    also: async (spec) => kit(await open(spec)),
    async still(name, opts = {}) {
      await guard(page);
      mkdirSync(join(OUT, "stills"), { recursive: true });
      await page.screenshot({ path: join(OUT, "stills", `${name}.png`), ...opts });
      console.log("  still", name);
    },
    /** Types text one character per frame: a frame sequence of someone writing. */
    async typeSeq(locator, text, name, every = 1) {
      await guard(page);
      const dir = join(OUT, "seq", name);
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      await locator.click();
      let f = 0;
      for (let i = 0; i < text.length; i++) {
        await locator.pressSequentially(text[i]);
        if (i % every === 0 || i === text.length - 1) await page.screenshot({ path: join(dir, `${String(f++).padStart(4, "0")}.png`) });
      }
      console.log("  seq", name, f);
    },
    /** Frames of whatever is happening on screen for `seconds`, at `fps`. */
    async record(name, seconds, fps = 10, during) {
      const dir = join(OUT, "seq", name);
      rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
      const work = during ? during() : Promise.resolve();
      const n = Math.round(seconds * fps);
      for (let f = 0; f < n; f++) {
        const t0 = Date.now();
        await page.screenshot({ path: join(dir, `${String(f).padStart(4, "0")}.png`) });
        await pause(Math.max(0, 1000 / fps - (Date.now() - t0)));
      }
      await work;
      console.log("  seq", name, n);
    },
  };
}

const order = Object.keys(STAGES).filter((s) => !wanted.length || wanted.includes(s));
const browser = await launch();
try {
  for (const stage of order) {
    console.log(`stage ${stage}`);
    const spec = STAGES[stage];
    const page = await open(spec);
    try { await spec.run(kit(page)); } catch (e) { await page.screenshot({ path: join(OUT, `error-${stage}.png`) }).catch(() => {}); throw e; }
    for (const context of browser.contexts()) await context.close();
  }
} finally {
  await browser.close();
}
