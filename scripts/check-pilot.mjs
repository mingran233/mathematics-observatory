import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { compile } from "./import.mjs";
const db = compile({ write: false }),
  data = db.pilot;
const url = pathToFileURL("dist/index.html").href;
fs.mkdirSync(".qa", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
  headless: true,
});
try {
  for (const width of [1440, 375]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 375 ? 812 : 1000 },
      offline: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(4500);
    const go = async (hash, selector) => {
      await page.goto(url + "#/" + hash);
      await page.locator(selector).first().waitFor();
      await page.waitForTimeout(120);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        hash + " overflow " + width,
      );
    };
    const shot = async (name, selector) => {
      const el = page.locator(selector).first();
      await el.evaluate((e) => e.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: ".qa/" + name + "-" + width + ".png" });
    };
    const pilot = page.locator("section.pilot").first();
    await go("problem/abc-integer", "#research");
    await shot("integer", "#research");
    await page.locator('#research a[href*="archive/catalog"]').first().click();
    await page.locator("#catalog .pilot article").first().waitFor();
    const abc = await pilot.innerText();
    for (const name of [
      "ClassicalABC",
      "EffectiveABC",
      "SharpHigherABC",
      "MinimalFourTermException",
      "未找到对应核验",
    ])
      assert.ok(abc.includes(name), name);
    assert.equal(await pilot.locator("article").count(), 4);
    assert.equal(
      await pilot
        .locator("article")
        .filter({ hasText: "未找到对应核验" })
        .count(),
      2,
    );
    assert.ok(
      (await pilot.locator("article").first().innerText()).includes(
        "ClassicalABC",
      ),
    );
    assert.equal(await pilot.locator('a[href*="archive/catalog/"]').count(), 0);
    await shot("abc", "#catalog .pilot");
    for (const id of ["abc-rational", "abc-number-fields"]) {
      await pilot
        .locator('a[href*="problem/' + id + '"]')
        .first()
        .click();
      await page.locator("#research").waitFor();
      await page.goBack();
      await page.locator("#catalog .pilot").waitFor();
    }
    await go("archive/coverage?view=手稿关联", "section.pilot summary");
    const unlinked = data.cohort.launch.filter(
      (id) => !data.papers.find((x) => x.id === id).linked,
    );
    const list = pilot.locator("details").first();
    const summary = list.locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    assert.equal(await list.locator("li").count(), unlinked.length);
    await shot("launch", "section.pilot");
    await list.locator('a[href*="oai-2a3d3abc508c44d4"]').click();
    await page.locator("#catalog .pilot article").first().waitFor();
    assert.match(await pilot.innerText(), /仅目录/);
    await shot("directory", "#catalog");
    await page.goBack();
    await page.locator("section.pilot summary").first().waitFor();
    assert.equal(
      new URLSearchParams(page.url().split("?")[1]).get("view"),
      "手稿关联",
    );
    await go("archive/coverage?view=手稿关联&d=2026-10-05", "section.pilot h3");
    assert.match(await pilot.innerText(), /不适用/);
    await go("archive/catalog/oai-888d2655525a7ec6", "#catalog h2");
    assert.match(await page.locator("#catalog").innerText(), /关联情况待审/);
    await go("archive/coverage?view=审阅进度", "input[data-key=reviewDate]");
    await shot("reviews", "section.pilot");
    await go(
      "archive/coverage?view=审阅进度&reviewDate=2026-12-13",
      "input[data-key=reviewDate]",
    );
    assert.match(await pilot.innerText(), /手稿审结\s+0 \/ 30/);
    await go("archive/coverage", "section.pilot summary");
    assert.equal(
      await pilot.locator(":scope > details > .pilot-inset").count(),
      db.taxonomy.length,
    );
    assert.equal(
      await pilot.locator(":scope > details > .pilot-inset > details").count(),
      db.taxonomy.flatMap((f) => f.subs).length,
    );
    await go("problem/hodge?d=2026-10-06", "#research");
    assert.doesNotMatch(await pilot.innerText(), /存在撤回|符号错误/);
    await go("problem/hodge?d=2026-10-07", "#research");
    assert.match(await pilot.innerText(), /存在撤回/);
    await go("problem/bsd?d=2026-10-06", "#research");
    assert.doesNotMatch(await pilot.innerText(), /更新引用/);
    await go("problem/bsd?d=2026-10-07", "#research");
    assert.match(await pilot.innerText(), /更新引用/);
    await go("problem/abc-integer?d=2026-12-09", "#research");
    assert.doesNotMatch(await pilot.innerText(), /ClassicalABC/);
    await go("problem/omega?d=2026-10-06", "#bounds-chart canvas");
    assert.doesNotMatch(
      await page.locator("table").first().innerText(),
      /2026-11-24/,
    );
    await page.locator(".tablewrap[tabindex]").focus();
    await shot("bounds", "#bounds-chart");
    await go("list?sets=经典难题,现代前沿,AI%20成果&allSets=1", ".problemrow");
    assert.ok(await page.locator('.problemrow[href*="navier-stokes"]').count());
    await shot("sets", "section.pilot");
    await go("list?activity=完整手稿待核验", ".problemrow");
    assert.ok(await page.locator('.problemrow[href*="bsd"]').count());
    await go("list", ".problemrow");
    assert.equal(await page.locator(".problemrow").count(), db.problems.length);
    assert.deepEqual(errors, []);
    console.log(
      width +
        "px · 离线两路径、方向、回放、键盘、交集、待核验通过，外部请求与脚本错误 0",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
