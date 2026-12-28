import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const each = <T,>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, index) => make(index));

/** Outside services are replaced, so a run never depends on them or uses up their limits. */
async function outside(page: Page) {
  await page.route("**/api.open-meteo.com/**", (route) => {
    const past = Number(new URL(route.request().url()).searchParams.get("past_days"));
    const days = each(past + 7, (i) => day(i - past));
    const hours = days.flatMap((date) => each(24, (h) => `${date}T${String(h).padStart(2, "0")}:00`));
    return route.fulfill({ json: {
      current: { time: `${day(0)}T10:00`, temperature_2m: 21, relative_humidity_2m: 60, wind_speed_10m: 7, weather_code: 1, precipitation: 0 },
      daily: { time: days, weather_code: days.map(() => 1), temperature_2m_max: days.map(() => 24), temperature_2m_min: days.map(() => 9), precipitation_sum: days.map(() => 0), precipitation_probability_max: days.map(() => 5), wind_speed_10m_max: days.map(() => 10), et0_fao_evapotranspiration: days.map(() => 2.5) },
      hourly: { time: hours, precipitation_probability: hours.map(() => 5), wind_speed_10m: hours.map(() => 6), temperature_2m: hours.map(() => 20) },
    } });
  });
  await page.route("**/api/mandi*", (route) => route.fulfill({ json: { records: [{ state: "Uttar Pradesh", district: "Meerut", market: "Meerut APMC", commodity: "Wheat", variety: "Dara", date: day(0), min: 2400, max: 2700, modal: 2600 }], total: 1, updatedAt: null } }));
  await page.route("**/api/ai/**", (route) => route.fulfill({ status: 429, json: { error: { code: "ai_quota", message: "The free AI limit is used up for now. Please try again later." } } }));
}

test.beforeEach(async ({ page }) => {
  await outside(page);
  await page.addInitScript(() => { localStorage.setItem("km.v3.lang", JSON.stringify("en")); localStorage.setItem("km.v3.motion", JSON.stringify("off")); });
});

test("a farmer signs in, registers, and sees advice and schemes that fit", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Mobile number or email").fill(`farmer${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Send code" }).click();
  const code = await page.locator("p strong").first().innerText();
  await page.getByLabel("6-digit code").fill(code);
  await page.getByRole("main").getByRole("button", { name: "Sign in" }).click();

  const next = page.getByRole("button", { name: "Next", exact: true });
  await page.getByLabel("Full name").fill("Asha Devi");
  await page.getByLabel("Year of birth").fill("1990");
  await page.getByText("Woman", { exact: true }).click();
  await page.getByText("Prefer not to say").click();
  await next.click();
  await page.getByLabel("State").selectOption("Uttar Pradesh");
  await page.getByLabel("District").selectOption("Meerut");
  await page.getByLabel("Village or town").fill("Rampur");
  await next.click();
  await page.getByLabel("Total land in acres").fill("3");
  await page.getByText("My family's own").click();
  await page.getByRole("group", { name: "income tax" }).getByText("No", { exact: true }).click();
  await next.click();
  await page.getByRole("group", { name: "crop growing" }).getByText("Yes", { exact: true }).click();
  await page.getByLabel("Crop", { exact: true }).selectOption("wheat");
  await page.getByLabel("Acres under this crop").fill("2");
  await page.getByLabel("Sowing date").fill(day(-40));
  await page.getByText("Loam", { exact: true }).click();
  await page.getByText("Flood or furrow").click();
  await next.click();
  await expect(page.getByText("Rampur")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Save my details" }).click();
  await expect(page.getByRole("heading", { name: "Registration complete" })).toBeVisible();

  await page.getByRole("link", { name: "Schemes for me" }).click();
  await expect(page.locator("details", { hasText: "PM-KISAN" }).first()).toContainText("You may qualify");
  await page.goto("/farm");
  await expect(page.getByText("3 acres").or(page.getByText("2 acres"))).toBeVisible();
});

test("a named crop is checked on the phone, even when the AI limit is used up", async ({ page }) => {
  let asked = 0;
  page.on("request", (request) => { if (request.url().includes("/api/ai/diagnose")) asked += 1; });
  await page.goto("/scan");
  await page.getByLabel("Which crop is in the photo?").selectOption("tomato");
  await page.locator("input[type=file]").nth(1).setInputFiles("e2e/late-blight.jpg");
  await expect(page.getByRole("heading", { name: "Late blight of tomato" })).toBeVisible();
  await expect(page.getByText("on this phone", { exact: false }).first()).toBeVisible();
  expect(asked).toBe(0);
});

test("live location works while the district service is down", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 28.67, longitude: 77.45 });
  await page.route("**/api.bigdatacloud.net/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Use my live location" }).click();
  await expect(page.getByText("Ghaziabad").first()).toBeVisible();
});

test("a farmer can say that an answer was wrong", async ({ page }) => {
  await page.goto("/feedback");
  await page.getByText("A wrong or hard word").click();
  await page.getByLabel("Which word or sentence?").fill("Mandi");
  await page.getByLabel("What should it say?").fill("Bazaar");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thank you.")).toBeVisible();
});

for (const path of ["/", "/ask", "/scan", "/mandi", "/farm", "/weather", "/schemes", "/calendar", "/account", "/feedback", "/privacy"]) {
  test(`${path} is accessible and fits a small phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.addInitScript(() => localStorage.setItem("km.v3.place", JSON.stringify({ state: "Uttar Pradesh", district: "Meerut", lat: 29, lon: 77.7 })));
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((item) => `${item.id}: ${item.nodes[0].html}`)).toEqual([]);
  });
}
