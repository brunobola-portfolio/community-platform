// Shared helpers for the capture scripts: a browser, the demo login, small waits.
import { chromium } from "playwright-core";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";

// The film shows the site under a neutral name: Chromium sends vilanova.example to the local dev server
export const BASE = process.env.CP_BASE ?? "http://vilanova.example";
const HOST_MAP = process.env.CP_HOST_MAP ?? "MAP vilanova.example:80 127.0.0.1:3007";
const EMAIL = process.env.CP_EMAIL ?? "direcao@acrvilanova.pt";
const PASSWORD = process.env.CP_PASSWORD;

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

export async function launch() {
  return chromium.launch({ executablePath: chromePath(), args: HOST_MAP ? [`--host-resolver-rules=${HOST_MAP}`] : [] });
}

export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Signs in through the site's own dialog, so the session is a real one. */
export async function login(page, { phone = false } = {}) {
  if (!PASSWORD) throw new Error("Set CP_PASSWORD to the demo admin's password.");
  // On a phone the button hides in the menu; the backoffice address asks for the same sign-in
  await page.goto(BASE + (phone ? "/admin" : "/"));
  if (!phone) await page.getByRole("button", { name: "Reservado", exact: true }).click();
  await page.locator('input[type="email"]').fill(EMAIL);
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('input[type="password"]').press("Enter");
  await page.waitForFunction(() => !document.querySelector('input[type="password"]'), null, { timeout: 15000 });
  await pause(800);
}

/** Compact list of what can be clicked or typed on screen, for writing selectors. */
export async function dump(page, label = "") {
  const items = await page.evaluate(() => [...document.querySelectorAll("button, a, input, select, textarea, [role=tab]")]
    .filter((e) => e.getBoundingClientRect().width > 0)
    .map((e) => `${e.tagName.toLowerCase()}${e.type ? ":" + e.type : ""} ${(e.getAttribute("aria-label") || e.innerText || e.placeholder || e.name || "").replace(/\s+/g, " ").trim().slice(0, 60)}`)
    .filter((s, i, a) => a.indexOf(s) === i));
  console.log(`== ${label} ${page.url()}\n` + items.join("\n"));
}

/**
 * Runs a Convex function on the demo deployment as the demo admin (dev deployments only),
 * from the checkout in CP_CONVEX_DIR. Used to reset the film's data and to add the bulk of it.
 * The server only answers to open sessions, so this signs in once and speaks as that session.
 */
import { execFileSync } from "node:child_process";
let adminIdentity;
export function convex(fn, args = {}) {
  const cwd = process.env.CP_CONVEX_DIR;
  if (!cwd) throw new Error("Set CP_CONVEX_DIR to a checkout whose .env.local points at the demo deployment.");
  // The CLI's own entry point, run by this Node: no shell, so the JSON arguments arrive intact
  const cli = (argv) => execFileSync(process.execPath, [join(cwd, "node_modules", "convex", "bin", "main.js"), ...argv], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (!adminIdentity) {
    if (!PASSWORD) throw new Error("Set CP_PASSWORD to the demo admin's password.");
    const params = { email: EMAIL, password: PASSWORD, flow: "signIn" };
    const { tokens } = JSON.parse(cli(["run", "auth:signIn", JSON.stringify({ provider: "password", params })]));
    const { sub } = JSON.parse(Buffer.from(tokens.token.split(".")[1], "base64url").toString("utf8"));
    adminIdentity = JSON.stringify({ subject: sub, issuer: "film", tokenIdentifier: "film" });
  }
  const out = cli(["run", "--identity", adminIdentity, fn, JSON.stringify(args)]).trim();
  return out ? JSON.parse(out) : null;
}
