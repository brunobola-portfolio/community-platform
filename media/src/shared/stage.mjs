// Steps the filmed stories share: the window, the backoffice menu, scrolling, printed sheets.
import { join } from "node:path";

// A smaller window at a higher density: the interface reads well once it is framed in the film
export const ZOOM = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 };

export async function nav(k, tab) {
  const button = k.page.locator("aside button", { hasText: new RegExp("^" + tab) }).first();
  const box = await button.boundingBox().catch(() => null);
  if (!box || box.x < 0) { await k.page.getByRole("button", { name: "Abrir menu" }).click(); await k.pause(500); }
  await button.click(); await k.pause(1500);
}
/** Opens Torneios on the tournament with this title. */
export async function openTournament(k, title) {
  await nav(k, "Torneios");
  const pick = k.page.locator("main select").first();
  const value = await pick.evaluate((el, t) => [...el.options].find((o) => o.text.includes(t))?.value, title);
  await pick.selectOption(value); await k.pause(1500);
}
/** Puts an element near the top of the screen, `gap` pixels down. */
export const lift = async (k, locator, gap = 90) => {
  await locator.evaluate((el, gap) => {
    let box = el.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    (box ?? window).scrollBy({ top: el.getBoundingClientRect().top - (box ? Math.max(0, box.getBoundingClientRect().top) : 0) - gap, behavior: "instant" });
  }, gap);
  await k.pause(500);
};
/** Prints open in a window of their own: keep the print dialog away and photograph the sheet. */
export async function sheet(k, click, name, size) {
  await k.page.evaluate(() => { const open = window.open.bind(window); window.open = (...a) => { const w = open(...a); if (w) w.print = () => {}; return w; }; });
  const [page] = await Promise.all([k.page.context().waitForEvent("page"), click()]);
  await page.setViewportSize(size); await k.pause(1500);
  await page.screenshot({ path: join(k.OUT, "stills", `${name}.png`) });
  console.log("  still", name);
}
