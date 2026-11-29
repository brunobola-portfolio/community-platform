import { chromium } from "playwright-core";
import { chromePath } from "./lib.mjs";
const b = await chromium.launch({ executablePath: chromePath(), args: ["--host-resolver-rules=MAP vilanova.example:80 127.0.0.1:3007"] });
const p = await b.newPage();
const r = await p.goto("http://vilanova.example/").catch(e => e.message);
console.log(typeof r === "string" ? r : r.status(), await p.title().catch(()=>""), (await p.content()).slice(0,200));
await b.close();
