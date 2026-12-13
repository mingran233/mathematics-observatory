import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import {PerspectiveCamera,Vector3} from "three";
import {fieldCenters,nodePosition} from "../src/layout.ts";
const base =
  process.env.MATH_TEST_URL ||
  pathToFileURL(path.resolve("dist/index.html")).href;
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const issues = [],
  externals = [];
page.on("pageerror", (e) => issues.push(e.message));
page.on("request", (req) => {
  if (/^https?:/.test(req.url()) && !req.url().startsWith(new URL(base).origin))
    externals.push(req.url());
});
const go = async (hash) => {
  await page.goto(base + hash);
  await page.waitForTimeout(190);
};
fs.mkdirSync(".qa", { recursive: true });
try {
  await go("#/");
  assert.equal(await page.locator("h1").textContent(), "领域大盘");
  assert.ok((await page.locator(".tile").count()) > 8);
  assert.ok(
    !(await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .some((r) => r.name.endsWith("/graph.js")),
    )),
  );
  await page.screenshot({ path: ".qa/desktop.png" });
  {
    await page
      .locator(".tile>a:first-child")
      .filter({ hasText: /^数论$/ })
      .click();
  }
  await page
    .locator(".tile>a:first-child")
    .filter({ hasText: /^丢番图逼近$/ })
    .click();
  await page.waitForSelector(".problemrow");
  await go("#/");
  await page.locator(".tilecount").first().click();
  await page.waitForSelector(".problemrow");
  await go("#/");
  await page.getByRole("link", { name: "表格", exact: true }).click();
  await page.locator("#sort").selectOption("ratio");
  assert.ok((await page.locator("tbody tr").count()) === 15);
  for (const q of [
    "挂谷",
    "Kakeya",
    "S6",
    "S⁶",
    "NS",
    "RH",
    "VP vs VNP",
    "矩阵乘法",
    "有效 Mordell",
  ]) {
    await page.locator("#search-open").click();
    await page.locator("#search-input").fill(q);
    assert.ok(
      (await page.locator("#search-results .problemrow").count()) > 0,
      q,
    );
    await page.keyboard.press("Escape");
  }
  await go("#/problem/hopf-s6?d=2026-08-23");
  assert.equal(await page.locator(".detailtitle .pill").textContent(), "开放");
  assert.equal(await page.locator(".seal-open strong").textContent(), "OPEN");
  assert.ok(await page.locator(".detailtitle .tier").isVisible());
  await page.locator('[aria-label="快照日期（UTC）"]').fill("2026-08-27");
  await page.locator('[aria-label="快照日期（UTC）"]').press("Tab");
  await page.waitForSelector(".detailtitle .solved");
  assert.equal(await page.locator(".seal-ai strong").textContent(), "PROVEN");
  await page.locator(".crumb a").first().click();
  assert.match(page.url(), /2026-08-27/);
  await go("#/problem/fermat");
  assert.equal(await page.locator(".seal-human small").textContent(), "HUMAN");
  await go("#/problem/unit-distance");
  assert.equal(await page.locator(".seal-ai strong").textContent(), "REFUTED");
  await go("#/list");
  const counterexample = page.locator("#list-body a[href*='euler-powers'] .pill");
  const proof = page.locator("#list-body .solved").first();
  assert.equal(await counterexample.innerText(), "已证伪");
  assert.equal(await proof.innerText(), "已证明");
  const badgeColors = el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor, getComputedStyle(el).borderColor];
  assert.deepEqual(await counterexample.evaluate(badgeColors), await proof.evaluate(badgeColors));
  assert.equal(await page.locator("#list-body .tier").count(), await page.locator("#list-body .problemrow").count());
  await page.locator('[data-key="rarity"]').selectOption("gold");
  await page.waitForFunction(()=>document.querySelector("#list-body")?.textContent?.includes("金级") &&
    !document.querySelector("#list-body")?.textContent?.includes("银级"));
  for (const t of await page.locator("#list-body .problemrow small:first-child").allTextContents())
    assert.match(t,/金级/);
  await go("#/problem/hadwiger-minor");
  await page.screenshot({path:".qa/problem-seal.png"});
  await go("#/problem/omega");
  assert.ok((await page.locator(".katex").count()) > 0);
  assert.ok(await page.locator("#bounds-chart canvas").count());
  await go("#/timeline");
  await page.locator(".entry summary").filter({hasText:"超越数论、丢番图问题"}).click();
  await page.waitForSelector('.entry a[href*="/problem/schanuel"]');
  await go("#/archive/batches");
  const december = page.locator(".batch").filter({hasText:"MinimalFourTermException"});
  await december.locator("summary").click();
  assert.equal(await december.locator('details a[href*="archive/catalog/"]').count(), 12);
  await go("#/problem/schanuel");
  assert.match(await page.locator("body").innerText(), /e\+π/);
  await go("#/timeline");
  await page.locator("[data-key=major]").selectOption("all");
  assert.ok((await page.locator(".entry").count()) > 10);
  await go("#/archive/catalog");
  await page.waitForSelector("#catalog-q");
  await page.locator("#catalog-q").fill("Hodge");
  await page.locator(".manuscript summary").first().click();
  await page.waitForSelector(".manuscript[open] a");
  const target = page.locator(".manuscript[open] details.scope").first();
  await target.locator("summary").click();
  await target.getByRole("link",{name:"定理记录"}).click();
  await page.waitForURL(/archive\/catalog\/target\/thm-/);
  await page.waitForSelector('#catalog a[href*="#L"]');
  await go("#/archive/millennium");
  assert.equal(await page.locator(".collection article").count(), 7);
  await go("#/archive/hilbert");
  assert.equal(await page.locator(".collection article").count(), 23);
  await go("#/graph");
  await page.waitForSelector("#gquery");
  await page.waitForTimeout(600);
  assert.ok(await page.locator("#graph-view canvas").count(), "WebGL renderer");
  await page.locator("#graph-view").screenshot({path:".qa/star-map.png"});
  const canvas = page.locator("#graph-view canvas").first(),
    bb = await canvas.boundingBox();
  if (!bb) throw Error("canvas 缺失");
  const x = bb.x + bb.width * 0.5,
    y = bb.y + bb.height * 0.5;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 65, y + 15, { steps: 8 });
  await page.mouse.up();
  await page.mouse.wheel(0, -240);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(x + 20, y + 22, { steps: 4 });
  await page.mouse.up({ button: "right" });
  await page.locator("#gquery").fill("S6");
  await page.locator("#gquery").press("Enter");
  assert.ok(
    (await page.locator("#graph-side h2").textContent()).includes("球"),
  );
  assert.deepEqual(await page.locator("#gmodel option").allTextContents(), ["全部家族","Claude / Anthropic","GPT / OpenAI","Google DeepMind"]);
  await page.locator("#gmodel").selectOption({ label: "GPT / OpenAI" });
  await page.waitForSelector("#gquery");
  assert.ok((await page.locator(".graphitem").count()) > 0);
  await page.locator("#gmodel").selectOption("");
  await page.waitForSelector("#gperson");
  await page.locator("#gperson").fill("Alpöge");
  await page.locator("#gperson").press("Enter");
  await page.locator("#gperson").press("Tab");
  await page.waitForTimeout(250);
  assert.ok((await page.locator(".graphitem").count()) > 0);
  await go("#/graph?node=hopf-s6");
  await page.waitForTimeout(950);
  await page.screenshot({ path: ".qa/graph.png" });
  assert.ok(await page.locator("#graph-side .outline").count());
  await page.evaluate(()=>history.replaceState(null,"","#/graph"));
  await canvas.scrollIntoViewIfNeeded();
  const focusRect=await canvas.boundingBox();
  await page.mouse.move(focusRect.x+focusRect.width/2,focusRect.y+focusRect.height/2);
  await page.waitForSelector("#graph-view canvas.clickable");
  await page.mouse.down();await page.mouse.up();
  await page.waitForURL(/node=hopf-s6/);
  await page.locator("#gmodel").selectOption("Claude / Anthropic");
  await page.waitForFunction(()=>document.querySelector("#related-list")?.textContent?.includes("六阶矩"));
  await go("#/graph?node=hodge-cm");
  await page.waitForTimeout(900);
  await canvas.scrollIntoViewIfNeeded();
  const rect=await canvas.boundingBox();
  const geometry=fieldCenters(15)[3];
  const vec=id=>{const p=nodePosition(id,geometry);return new Vector3(p.fx,p.fy,p.fz)};
  const source=vec("hodge-cm"),other=vec("hodge");
  const camera=new PerspectiveCamera(50,rect.width/rect.height,.1,2000);
  camera.position.copy(source).add(new Vector3(42,35,76));camera.lookAt(source);camera.updateMatrixWorld();
  const mid=source.clone().lerp(other,.5).project(camera);
  await page.mouse.move(rect.x+(mid.x+1)*rect.width/2,rect.y+(1-mid.y)*rect.height/2);
  await page.waitForFunction(()=>document.querySelector("#graph-view")?.textContent?.includes("CM 特例"));
  await page.mouse.down();await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector("#graph-side h2")?.textContent==="数学关系");
  await page.setViewportSize({ width: 390, height: 844 });
  await go("#/problem/hadwiger-minor");
  const stampRect = await page.locator(".proof-seal").boundingBox();
  const headingRect = await page.locator(".detailtitle h1").boundingBox();
  assert.ok(stampRect.x >= headingRect.x+headingRect.width && stampRect.x+stampRect.width<=390);
  await page.screenshot({path:".qa/mobile-seal.png"});
  await go("#/");
  await page.screenshot({ path: ".qa/mobile.png", fullPage: true });
  for (const hash of [
    "#/",
    "#/list",
    "#/problem/omega",
    "#/graph",
    "#/archive/catalog",
    "#/timeline",
  ]) {
    await go(hash);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "横向溢出 " + hash,
    );
  }
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.includes("webgl")) return null;
      return original.call(this, type, ...args);
    };
  });
  await page.reload();
  await go("#/graph");
  await page.waitForSelector("#gquery");
  assert.match(await page.locator("#graph-view").innerText(), /无法显示 WebGL/);
  await page.locator("#gquery").fill("RH");
  assert.ok(await page.locator(".graphitem").count());
  assert.deepEqual(issues, []);
  assert.deepEqual(externals, []);
  console.log(
    "浏览器通过：离线打开、领域与分数、9 组别名、历史状态、公式、手稿、专题、三维控制与筛选、窄屏、WebGL 回退。",
  );
} finally {
  console.log("浏览器脚本错误", issues);
  await browser.close();
}
