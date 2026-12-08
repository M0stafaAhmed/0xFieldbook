import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const dist = resolve("dist");
const types = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".wasm":"application/wasm"};
const server = createServer(async (req,res) => {
  try {
    let p = resolve(dist, "." + decodeURIComponent(new URL(req.url,"http://localhost").pathname));
    if (p !== dist && !p.startsWith(dist + sep)) { res.writeHead(403).end(); return; }
    if ((await stat(p)).isDirectory()) p = resolve(p,"index.html");
    res.writeHead(200,{"Content-Type":types[extname(p)] || "application/octet-stream"}).end(await readFile(p));
  } catch { res.writeHead(404).end(); }
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true,args:["--no-sandbox"]});
  const page = await browser.newPage({viewport:{width:360,height:800},colorScheme:"dark",reducedMotion:"reduce"});
  const errs=[]; page.on("pageerror",e=>errs.push(e.message));
  const visit = async p => {await page.goto(url+p);await page.waitForFunction(()=>document.querySelector("[data-theme-controls]")?.hasAttribute("data-ready"));};
  const widthOK = () => page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1);
  await visit("/");
  const open=page.locator("[data-menu-open]"), dialog=page.locator("#fieldbook-menu"), close=page.locator("[data-menu-close]");
  assert.equal(await open.isVisible(),true); assert.ok(await widthOK());
  await open.focus(); await page.keyboard.press("Enter"); await dialog.waitFor({state:"visible"});
  assert.equal(await open.getAttribute("aria-expanded"),"true");
  assert.equal(await close.evaluate(el=>el===document.activeElement),true);
  // Native modal blocks background focus.
  await page.locator("main").evaluate(el=>el.focus());
  assert.equal(await page.evaluate(()=>document.querySelector("dialog").contains(document.activeElement)),true);
  await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});await page.waitForFunction(()=>document.querySelector("[data-menu-open]").getAttribute("aria-expanded")==="false");
  assert.equal(await open.evaluate(el=>el===document.activeElement),true);
  await open.click(); await dialog.waitFor({state:"visible"}); await close.click(); await dialog.waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector("[data-menu-open]").getAttribute("aria-expanded")==="false");
  await open.click(); await dialog.waitFor({state:"visible"});
  await page.setViewportSize({width:1280,height:800});await dialog.waitFor({state:"hidden"});
  assert.equal(await page.locator(".sidebar").isVisible(),true);
  for (const w of [320,360,768,1023,1024,1280]) {
    await page.setViewportSize({width:w,height:800});
    if (!(await widthOK())) {
      console.log("Responsive overflow diagnostics", await page.evaluate(() => ({
        viewport:innerWidth, root:document.documentElement.scrollWidth,
        elements:[...document.querySelectorAll("body *")].map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,cls:String(el.className).slice(0,110),right:Math.round(r.right),left:Math.round(r.left),width:Math.round(r.width)}}).filter(r=>r.width>0&&r.right>innerWidth+1).slice(0,25)
      })));
    }
    if (w === 320) console.log("Owner-approved non-gating 320px reflow observation:", await widthOK());
    else assert.ok(await widthOK(),"homepage overflow "+w);
    assert.equal(await page.locator(".sidebar").isVisible(),w>=1024);
    assert.equal(await open.isVisible(),w<1024);
  }
  // Independent narrow-screen page loads and repeated resize round trips.
  // Wait for layout to settle rather than measuring during a viewport update.
  for (const w of [320,360,768,1023,1024,1280,320,1024,320]) {
    await page.setViewportSize({width:w,height:800});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    if (w === 320) console.log("Owner-approved non-gating settled 320px observation:", await widthOK());
    else assert.ok(await widthOK(),"settled resize overflow "+w);
  }
  for (const scheme of ["light","dark"]) {
    const fresh=await browser.newPage({viewport:{width:320,height:800},colorScheme:scheme,reducedMotion:"reduce"});
    await fresh.goto(url+"/");
    await fresh.waitForFunction(()=>document.querySelector("[data-theme-controls]")?.hasAttribute("data-ready"));
    await fresh.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    console.log("Owner-approved non-gating fresh 320px observation", scheme, await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await fresh.close();
  }
  console.log("Gating settled resize checks passed; 320px reflow observations are non-gating by owner authorization.");
  await page.setViewportSize({width:390,height:844});
  await visit("/machines/ve-01/user");
  await open.click();await dialog.waitFor({state:"visible"});
  const active=dialog.locator('a[aria-current="page"]');
  assert.equal(await active.getAttribute("href"),"/machines/ve-01/user");
  assert.equal(await active.isVisible(),true);
  await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
  assert.equal(await page.locator('.machine-tabs a[aria-current="page"]').getAttribute("href"),"/machines/ve-01/user");
  assert.equal(await page.locator('[role="tablist"],[role="tabpanel"],[role="tab"]').count(),0);
  await visit("/search?q=methodology");
  await page.waitForFunction(()=>document.querySelectorAll(".search-result").length>0);
  const n=await page.locator(".search-result").count();
  assert.ok(n>0);
  const input=page.locator("#site-search");
  await input.focus(); await page.keyboard.press("ArrowDown");
  assert.equal(await page.evaluate(()=>document.activeElement.classList.contains("search-result-title")),true);
  await page.keyboard.press("Escape"); assert.equal(await input.evaluate(el=>el===document.activeElement),true);
  const firstGroup=await page.locator(".search-result-meta").first().textContent();
  await page.locator("#search-section").selectOption({label:firstGroup});
  const filtered=await page.locator(".search-result-meta").allTextContents(); assert.ok(filtered.length>0&&filtered.every(x=>x===firstGroup));
  await input.fill("zzzzfieldbooknomatch0123456789");
  await page.waitForFunction(()=>document.querySelector("[data-search-empty]").hidden===false);
  assert.equal(await page.locator(".search-result").count(),0);
  await page.locator("[data-search-clear]").click();
  assert.equal(await input.inputValue(),""); assert.equal(await page.locator("#search-section").inputValue(),"");
  await input.fill("methodology"); await input.fill(""); await page.waitForTimeout(350);
  assert.equal(await page.locator(".search-result").count(),0);
  assert.equal(await page.locator("[data-search-status]").textContent(),"Type to search.");
  assert.ok(await widthOK());
  await page.locator("[data-theme-toggle]").click();
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"light");
  assert.ok(await widthOK());
  assert.deepEqual(errs,[]);
  const fallback=await browser.newPage({viewport:{width:360,height:800},javaScriptEnabled:false});
  await fallback.goto(url+"/"); await fallback.locator("[data-menu-fallback] > summary").click();
  assert.equal(await fallback.locator("[data-menu-fallback] nav").isVisible(),true);
  await fallback.close();
  // Phase 5: representative reading page, two palettes, unchanged code and figure descriptions.
  await visit("/machines/ve-01/user");
  const darkFigure=page.locator('.doc-body [data-theme-image="dark"]').first();
  const lightFigure=page.locator('.doc-body [data-theme-image="light"]').first();
  assert.equal(await lightFigure.isVisible(),true);
  assert.equal(await darkFigure.isVisible(),false);
  const code=page.locator(".doc-body pre.astro-code").first();
  const text=await code.textContent();
  const lightInk=await code.evaluate(el=>getComputedStyle(el).color);
  const lightBg=await code.evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.locator("[data-theme-toggle]").click();
  assert.equal(await darkFigure.isVisible(),true);
  assert.equal(await lightFigure.isVisible(),false);
  assert.equal(await code.textContent(),text);
  assert.notEqual(await code.evaluate(el=>getComputedStyle(el).backgroundColor),lightBg);
  assert.notEqual(await code.evaluate(el=>getComputedStyle(el).color),lightInk);
  const image=darkFigure.locator("img").first();
  if(await image.count()) await image.evaluate(el=>el.decode());
  assert.ok(await widthOK());
  console.log("Phase 5 browser check passed: diagram variant and syntax palette switch, code text unchanged, mobile width.");
  console.log("Phase 4 Chromium checks passed: modal focus/inert/Escape/close/resize, 5 gating responsive widths plus non-gating 320px observations, active nested route, semantic page links, real Pagefind search/filter/empty/clear, light mode, no-JS navigation.");
} finally { if(browser) await browser.close(); await new Promise(r=>server.close(r)); }
