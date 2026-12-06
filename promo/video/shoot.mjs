// Captures real screenshots of the live app for the demo video.
// Creates a temporary stand-in, walks the whole flow, then deletes it.
import { chromium } from "playwright";

const BASE = "https://standin-desk.netlify.app";
const OUT = "public/shots";
const SAMPLE = `Off for the holidays, no laptop.
- Q4 analytics dashboard: done except the churn chart. Lucia can finish it, the query is in the "churn v2" notebook. Don't publish to execs before I'm back.
- Vendor contract with Brightdata renews Jan 1. Finance (Omar) already approved, nothing to do unless they email about price changes, then forward to Omar.
- Weekly KPI email goes out Mondays, it's scheduled in Mailchimp. If numbers look off it's usually the Stripe sync lagging, wait a day.
- Interns: Kai finishes the data cleanup task, ask Lucia if stuck.
- Emergencies: text Lucia first. Only call me if the board deck numbers are wrong.`;

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const shot = async (name, opts = {}) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
  console.log("shot", name);
};
// Hide the Netlify badge in captures.
const hideBadge = () => page.addStyleTag({ content: "[id*=netlify-badge], .netlify-badge, iframe[title*=Netlify] { display:none !important }" }).catch(() => {});

await page.goto(BASE + "/");
await page.waitForSelector(".stats-line");
await hideBadge();
await shot("home");

await page.goto(BASE + "/new");
await hideBadge();
await page.fill('input[placeholder="Alex Moreno"]', "Alex Moreno");
await page.fill('input[placeholder="Data lead, Growth team"]', "Data lead");
await page.fill("textarea", SAMPLE);
await shot("create");
await page.click("button.btn:has-text('Build my stand-in')");
await page.waitForTimeout(2600);
await shot("working");
await page.waitForURL(/\/desk/, { timeout: 60000 });
const slug = page.url().split("/s/")[1].split("/")[0];
const key = decodeURIComponent(page.url().split("#")[1]);
await hideBadge();
await page.waitForTimeout(800);
await shot("desk-new");
await page.waitForSelector(".gap", { timeout: 60000 });
await page.waitForFunction(() => !document.querySelector(".working-line"), null, { timeout: 60000 });
await page.waitForTimeout(500);
await page.locator(".panel").scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollTo(0, document.querySelector(".tabs").getBoundingClientRect().top + window.scrollY - 24));
await shot("desk-stress");

// Patch one hole with an answer that fits it.
const holes = page.locator(".gap:has(.inline)");
const n = await holes.count();
let idx = 0;
for (let i = 0; i < n; i++) {
  const q = (await holes.nth(i).locator(".gap-q").innerText()).toLowerCase();
  if (q.includes("lucia") || q.includes("emergenc") || q.includes("reach")) { idx = i; break; }
}
console.log("patching:", await holes.nth(idx).locator(".gap-q").innerText());
await holes.nth(idx).locator("input").fill("If Lucia can't be reached, text Marta on the data team. Marta can call me.");
await shot("desk-patch-typed");
await holes.nth(idx).locator("button").click();
await page.waitForTimeout(1500);
await shot("desk-patched");

// Team view: ask questions.
await page.goto(`${BASE}/s/${slug}`);
await page.waitForSelector(".chat");
await hideBadge();
await shot("public");
const ask = async (q, name) => {
  await page.fill(".chat-input .asker", "Kai");
  await page.fill('.chat-input input[aria-label="Question"]', q);
  await page.click(".chat-input button");
  await page.waitForTimeout(700);
  await shot(name + "-typing");
  await page.waitForFunction((n) => document.querySelectorAll(".bubble.a .chip").length >= n, (await page.locator(".bubble.a .chip").count()) + 1, { timeout: 60000 });
  await page.waitForTimeout(500);
  await shot(name);
};
await ask("Can I send the Q4 dashboard to the execs now?", "ask-answered");
await ask("Can I get edit access to the Mailchimp account?", "ask-unknown");

// Owner replies from the desk.
await page.goto(`${BASE}/s/${slug}/desk#${key}`);
await hideBadge();
await page.waitForSelector(".tabs");
await page.click(".tabs button:nth-child(2)");
await page.waitForSelector(".log-item");
await page.evaluate(() => window.scrollTo(0, document.querySelector(".tabs").getBoundingClientRect().top + window.scrollY - 24));
await shot("desk-log");
const replyBox = page.locator(".log-item:has-text('Mailchimp') .inline input");
await replyBox.fill("Yes. Omar is a Mailchimp admin and can add you as an editor.");
await shot("desk-reply-typed");
await page.locator(".log-item:has-text('Mailchimp') .inline button").click();
await page.waitForTimeout(1500);
await shot("desk-replied");

// Someone else asks the same thing: the stand-in learned it.
await page.goto(`${BASE}/s/${slug}`);
await page.waitForSelector(".chat");
await hideBadge();
await page.fill(".chat-input .asker", "Lucia");
await page.fill('.chat-input input[aria-label="Question"]', "Who can give me Mailchimp editor access?");
await page.click(".chat-input button");
await page.waitForSelector(".bubble.a .chip", { timeout: 60000 });
await page.waitForTimeout(500);
await shot("ask-learned");

// Welcome-back briefing on the demo desk.
await page.goto(`${BASE}/s/robin-demo/desk#demo`);
await hideBadge();
await page.waitForSelector(".tabs");
await shot("demo-desk");
await page.click(".tabs button:nth-child(3)");
await page.waitForSelector(".briefing");
await page.evaluate(() => window.scrollTo(0, document.querySelector(".tabs").getBoundingClientRect().top + window.scrollY - 24));
await shot("briefing");

// Clean up the temporary stand-in.
const del = await page.evaluate(
  async ([s, k]) => (await fetch(`/api/standins/${s}`, { method: "DELETE", headers: { "x-admin-key": k } })).json(),
  [slug, key],
);
console.log("deleted", slug, del);
await browser.close();
