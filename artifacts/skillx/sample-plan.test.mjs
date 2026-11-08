// Run with PLAYWRIGHT_MODULE pointing to an installed playwright module.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: "/repl/tools/bin/chromium", args: ["--no-sandbox"] });
const origin = process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : "http://localhost:80";
await mkdir("generated-artifacts/sample-plan", { recursive: true });
try {
  for (const [device, viewport] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, isMobile: device === "mobile", hasTouch: device === "mobile" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(origin);
    await page.getByTestId("button-sample-plan").waitFor();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `generated-artifacts/sample-plan/${device}-hero.png` });
    const requests = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/")) requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
    });
    await page.getByTestId("button-sample-plan").click();
    await page.getByRole("heading", { name: "Your first week toward Data Analyst" }).waitFor();
    const form = page.locator("#sample-plan");
    let excelTasks;
    for (const [level, hours] of [["I know Excel", 5], ["I’m a beginner", 2], ["I know basic SQL", 3]]) {
      await form.getByLabel(level, { exact: true }).check();
      await form.getByLabel(`${hours} hours`, { exact: true }).check();
      await form.getByRole("button", { name: "Show my plan" }).click();
      const result = page.getByTestId("sample-plan-result");
      await result.getByRole("heading", { name: `Week 1 · ${hours} hours total` }).waitFor();
      const times = await result.locator("[data-minutes]").evaluateAll((items) => items.map((item) => Number(item.dataset.minutes)));
      assert.equal(times.reduce((sum, value) => sum + value, 0), hours * 60);
      const tasks = await result.locator("li").allTextContents();
      if (hours === 5) {
        assert.deepEqual(times, [120, 120, 60]);
        assert.match(tasks.join(" "), /SQL basics/);
        excelTasks = tasks;
        await result.getByRole("button", { name: "Start my first SQL task" }).click();
        const task = result.getByTestId("sample-sql-task");
        assert.equal(await task.locator("tbody tr").count(), 3);
        await task.getByLabel("SQL condition after WHERE").fill("amount >= 50");
        await task.getByRole("button", { name: "Run query" }).click();
        assert.match(await task.getByRole("status").innerText(), /Hint:/);
        assert.match(await task.getByTestId("sample-sql-results").innerText(), /Tea · AED 50/);
        assert.equal(await task.getByTestId("sample-sql-success").count(), 0);
        await task.getByLabel("SQL condition after WHERE").fill("amount > 50");
        await task.getByRole("button", { name: "Run query" }).click();
        const success = task.getByTestId("sample-sql-success");
        assert.match(await task.getByTestId("sample-sql-results").innerText(), /Juice · AED 75/);
        assert.match(await success.innerText(), /First task complete\. You used SQL to filter a sales table\./);
        assert.doesNotMatch(await success.innerText(), /Coffee|Tea/);
        await task.getByRole("button", { name: "Back to my plan" }).click();
        assert(await page.getByTestId("plan-task-complete").isVisible());
        console.log(`${device}: SQL exercise wrong answer → hint → correct answer PASS`);
      } else if (hours === 2) {
        assert.deepEqual(times, [45, 45, 30]);
        assert.match(tasks.join(" "), /spreadsheet/);
        assert.notDeepEqual(tasks, excelTasks);
      }
      assert.equal(await result.getByRole("link").count(), 1);
      assert.equal(await form.locator('input[type="email"]').count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: `generated-artifacts/sample-plan/${device}-${hours}h.png` });
      console.log(`${device}: ${level} + ${hours}h PASS (${times.join(" + ")} minutes)`);
    }
    // Every available combination must have the correct total.
    for (const level of ["I’m a beginner", "I know Excel", "I know basic SQL"]) {
      for (const hours of [2, 3, 5]) {
        await form.getByLabel(level, { exact: true }).check();
        await form.getByLabel(`${hours} hours`, { exact: true }).check();
        await form.getByRole("button", { name: "Show my plan" }).click();
        const total = await form.locator("[data-minutes]").evaluateAll((items) => items.reduce((sum, item) => sum + Number(item.dataset.minutes), 0));
        assert.equal(total, hours * 60);
      }
    }
    assert.deepEqual(requests, [], "Demo interactions must not call the API");
    await page.evaluate(() => { window.dispatchEvent(new CustomEvent("skillx:scroll-immediate", { detail: 0 })); window.scrollTo(0, 0); });
    await page.getByTestId("button-hero-join").click();
    await page.waitForTimeout(2200);
    assert.equal(new URL(page.url()).hash, "#join");
    assert(await page.getByTestId("input-email").isVisible());
    await page.goto(`${origin}/admin`);
    await page.waitForTimeout(500);
    assert(!await page.getByTestId("button-sample-plan").count());
    assert.deepEqual(errors, []);
    console.log(`${device}: all 9 totals, no demo API calls, waitlist navigation and admin separation PASS`);
    await page.close();
  }
} finally {
  await browser.close();
}
