import { removeBackground } from "@imgly/background-removal-node";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const input = process.argv[2];
const outDir = process.argv[3] ?? "assets/catalog/_preview";

if (!input) {
  console.error("usage: node scripts/matte-pilot.mjs <input> [outDir]");
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

const started = Date.now();
const blob = await removeBackground(input, {
  output: { format: "image/png" },
  progress: (key, current, total) => {
    if (key.startsWith("fetch")) {
      console.log(`download ${Math.round((current / total) * 100)}%`);
    }
  },
});

const png = Buffer.from(await blob.arrayBuffer());
const base = path.basename(input, path.extname(input));
const cutout = path.join(outDir, `${base}-cutout.png`);
await sharp(png).toFile(cutout);

const { data, info } = await sharp(png)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * 4 + 3] > 16) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}

console.log(`source ${info.width}x${info.height}`);
console.log(`bbox ${minX},${minY} ${maxX - minX + 1}x${maxY - minY + 1}`);

const w = maxX - minX + 1;
const h = maxY - minY + 1;
const trimmed = path.join(outDir, `${base}-trimmed.png`);
await sharp(png).extract({ left: minX, top: minY, width: w, height: h }).toFile(trimmed);

const light = path.join(outDir, `${base}-light.png`);
const dark = path.join(outDir, `${base}-dark.png`);
await sharp(trimmed).flatten({ background: "#EDECEC" }).toFile(light);
await sharp(trimmed).flatten({ background: "#303030" }).toFile(dark);

console.log(`done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
