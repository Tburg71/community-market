/**
 * One-off generator for PWA icons (uses sharp, already in project deps).
 * Run: node scripts/generate-pwa-icons.mjs
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, "../public/icons");

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="#1F5C3A"/>
  <path fill="#FFFFFF" d="M256 112c-72 0-128 52-128 120 0 88 128 168 128 168s128-80 128-168c0-68-56-120-128-120zm0 168c-33 0-60-27-60-60s27-60 60-60 60 27 60 60-27 60-60 60z"/>
  <ellipse cx="256" cy="388" rx="140" ry="24" fill="#16452B" opacity="0.35"/>
</svg>
`;

await mkdir(outDir, { recursive: true });

const sizes = [
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
  { name: "apple-touch-icon.png", size: 180 },
];

for (const { name, size } of sizes) {
  const buf = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  await writeFile(path.join(outDir, name), buf);
}

console.log(`Wrote ${sizes.length} icons to public/icons/`);