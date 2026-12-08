// Bounded, presentation-only smoke test. Full Phase 4 suite remains available
// for changes to navigation/search, rather than running it for every CSS edit.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, readdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const dist = resolve("dist");
const types = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".wasm":"application/wasm"};
const server = createServer(async (req,res) => {
  try {
    let p = resolve(dist, "." + decodeURIComponent(new URL(req.url,"http://localhost").pathname));
    if (p !== dist && !p.startsWith(dist+sep)) { res.writeHead(403).end(); return; }
    if ((await stat(p)).isDirectory()) p = resolve(p,"index.html");
    res.writeHead(200,{"Content-Type":types[extname(p)] || "application/octet-stream"}).end(await readFile(p));
  } catch { res.writeHead(404).end(); }
});
const deadline = setTimeout(()=>{console.error("Phase 5 smoke test exceeded 55 seconds");process.exit(1);},55000);
let browser;
try {
  await new Promise((ok,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",ok);});
  const origin = "http://127.0.0.1:" + server.address().port;
  // Select a real built document containing both paired diagrams and syntax tokens.
  const candidates = (await readdir(dist,{recursive:true})).filter(p=>p.endsWith("index.html")).sort();
  let route;
  for (const candidate of candidates) {
    const html = await readFile(resolve(dist,candidate),"utf8");
    if (html.includes('data-theme-image="dark"') && html.includes('data-theme-image="light"') && html.includes("--shiki-dark:") && html.includes("--shiki-light:")) {
      route = "/"+candidate.replace(/index\.html$/,""); break;
    }
  }
  assert.ok(route,"No built document with diagrams and dual code palettes");
  console.log("Smoke: loading",route);
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:["--no-sandbox"],timeout:10000});
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:"dark",reducedMotion:"reduce"});
  page.setDefaultTimeout(8000);
  page.setDefaultNavigationTimeout(10000);
  await page.goto(origin+route,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("[data-theme-controls]")?.hasAttribute("data-ready"));
  const state=()=>page.evaluate(()=>{
    const dark=document.querySelector('.doc-body [data-theme-image="dark"]');
    const light=document.querySelector('.doc-body [data-theme-image="light"]');
    // A document can begin with a plain-text block. Select an actual dual-palette token.
    const token=[...document.querySelectorAll('.doc-body pre.astro-code [style*="--shiki-dark:"][style*="--shiki-light:"]')].find(el=>{
      const d=el.style.getPropertyValue("--shiki-dark").trim(), l=el.style.getPropertyValue("--shiki-light").trim();
      return d && l && d!==l;
    });
    const code=token?.closest("pre");
    const shown=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).display!=="none";
    return {theme:document.documentElement.dataset.theme,dark:shown(dark),light:shown(light),text:code?.textContent,ink:token?getComputedStyle(token).color:null,bg:code?getComputedStyle(code).backgroundColor:null};
  });
  const imageReady=()=>page.waitForFunction(()=>{
    const figure=document.querySelector('.doc-body [data-theme-image="'+document.documentElement.dataset.theme+'"]');
    const img=figure?.matches("img")?figure:figure?.querySelector("img");
    return !!img&&img.complete&&img.naturalWidth>0;
  },null,{timeout:8000});
  const dark=await state();
  assert.equal(dark.theme,"dark");assert.equal(dark.dark,true);assert.equal(dark.light,false);assert.ok(dark.text&&dark.ink&&dark.bg);
  await imageReady();
  console.log("Smoke: dark diagram and code rendered");
  await page.locator("[data-theme-toggle]").click();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==="light");
  const light=await state();
  assert.equal(light.dark,false);assert.equal(light.light,true);
  assert.equal(light.text,dark.text,"Code changed during theme switch");
  assert.notEqual(light.ink,dark.ink,"Syntax token did not switch");
  assert.notEqual(light.bg,dark.bg,"Code background did not switch");
  await imageReady();
  console.log("Smoke: light diagram and syntax rendered, code unchanged");
  await page.locator("[data-theme-toggle]").click();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==="dark");
  const restored=await state();
  assert.deepEqual(restored,dark);
  console.log("Phase 5 targeted browser smoke passed");
} finally {
  try {if(browser)await browser.close();} finally {
    server.closeAllConnections();
    await new Promise(r=>server.close(r));
    clearTimeout(deadline);
  }
}
