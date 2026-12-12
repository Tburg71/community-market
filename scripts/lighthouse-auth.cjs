const fs = require("node:fs");
const path = require("node:path");

/**
 * Lighthouse CI puppeteer script: signs in once before audited URLs run.
 */
module.exports = async (browser, context) => {
  const configPath = path.join(__dirname, "..", "lighthouse-urls.json");
  if (!fs.existsSync(configPath)) {
    throw new Error(
      "Missing lighthouse-urls.json — run npm run seed:lighthouse first.",
    );
  }

  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const baseUrl = config.baseUrl ?? context.url ?? "http://localhost:3000";
  const page = await browser.newPage();

  await page.goto(`${baseUrl}/signin`, { waitUntil: "networkidle0" });
  await page.waitForSelector('input[name="email"]', { timeout: 15_000 });
  await page.type('input[name="email"]', config.signInEmail, { delay: 10 });
  await page.type('input[name="password"]', config.signInPassword, {
    delay: 10,
  });
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: 30_000 }),
    page.click('button[type="submit"]'),
  ]);

  await page.close();
};