const fs = require("node:fs");
const path = require("node:path");

function loadUrls() {
  const configPath = path.join(__dirname, "lighthouse-urls.json");
  if (!fs.existsSync(configPath)) {
    return ["http://localhost:3000/"];
  }
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  return config.urls ?? ["http://localhost:3000/"];
}

/** @type {import('@lhci/cli').LHRCConfiguration} */
module.exports = {
  ci: {
    collect: {
      url: loadUrls(),
      numberOfRuns: 1,
      // GitHub-hosted runners block Chromium zygote sandbox (AppArmor userns).
      chromeFlags: ["--no-sandbox", "--disable-setuid-sandbox"],
      puppeteerLaunchOptions: {
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
        ],
        ...(process.env.CHROME_PATH
          ? { executablePath: process.env.CHROME_PATH }
          : {}),
      },
      puppeteerScript: "./scripts/lighthouse-auth.cjs",
      settings: {
        preset: "perf",
        formFactor: "mobile",
        screenEmulation: {
          mobile: true,
          width: 412,
          height: 823,
          deviceScaleFactor: 2.625,
          disabled: false,
        },
        throttling: {
          rttMs: 150,
          throughputKbps: 1638.4,
          cpuSlowdownMultiplier: 4,
        },
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["warn", { minScore: 0.85 }],
        "categories:accessibility": ["error", { minScore: 0.9 }],
        "largest-contentful-paint": ["warn", { maxNumericValue: 2500 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouse",
    },
  },
};