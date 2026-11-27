import { removeBackground } from "@imgly/background-removal-node";
import sharp from "sharp";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const SRC = "assets/catalog/_incoming";
const OUT = "assets/catalog";
const PREVIEW = "assets/catalog/_preview";

const ITEMS = [
  { file: "a71d9f35e9e211f1909eea537fed2f27_2.jfif", slug: "chair", ratio: [4, 5] },
  { file: "040fa182e9e311f1995c46d813ab916c_1.jfif", slug: "armchair", ratio: [4, 5], margin: 0.05 },
  { file: "225d027be9e611f1909eea537fed2f27_6.jfif", slug: "stool", ratio: [4, 5] },
  { file: "a81d92f0e9e311f1973b92f15e7f3c0c_4.jfif", slug: "dining-table", ratio: [3, 2] },
  { file: "03690a09e9e411f19e66e62e6ced08a7_2.jfif", slug: "coffee-table", ratio: [3, 2] },
  { file: "89898cabe9e811f1966636409c610f4c_5.jfif", slug: "console-table", ratio: [3, 2] },
  { file: "b20f41d1e9e411f182af061c07c877b6_3.jfif", slug: "bench", ratio: [3, 2] },
  { file: "49c6a76ae9e711f190a1ba2440257c2e_3.jfif", slug: "shelf", ratio: [3, 2], shadow: false },
  { file: "hero-chair.jfif", slug: "hero-chair", ratio: [4, 5] },
];

const MARGIN = 0.1;
const BG = "#F6F5F5";

await mkdir(OUT, { recursive: true });
await mkdir(PREVIEW, { recursive: true });

function alphaBox(data, width, height) {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
}

function canvasSize([rw, rh]) {
  if (rw === 4) return { width: 1000, height: 1250 };
  return { width: 1500, height: 1000 };
}

function feetClusters(data, width, box) {
  const bottomLimit = box.top + box.height - Math.max(4, Math.round(box.height * 0.012));
  const cols = [];
  for (let x = box.left; x < box.left + box.width; x++) {
    let y = box.top + box.height - 1;
    while (y >= box.top && data[(y * width + x) * 4 + 3] <= 16) y--;
    cols.push(y >= bottomLimit ? x : -1);
  }
  const clusters = [];
  let start = -1;
  let last = -2;
  for (const x of cols) {
    if (x === -1) continue;
    if (start === -1) {
      start = x;
      last = x;
    } else if (x - last <= Math.max(3, Math.round(box.width * 0.02))) {
      last = x;
    } else {
      clusters.push([start, last]);
      start = x;
      last = x;
    }
  }
  if (start !== -1) clusters.push([start, last]);
  return clusters.filter(([a, b]) => b - a >= 2);
}

function shadowSvg(W, H, feet, objLeft, objWidth, objBottom) {
  const parts = [];
  if (!feet.length) {
    feet = [[0, objWidth]];
  }
  const cy = objBottom + H * 0.004;
  const ry = Math.max(4, H * 0.0065);
  const blur = Math.max(6, H * 0.0105);
  for (const [a, b] of feet) {
    const cx = objLeft + (a + b) / 2;
    const rx = Math.max(10, (b - a) * 1.05);
    parts.push(
      `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(0,0,0,0.17)" filter="url(#b)"/>`,
    );
  }
  const spread = Math.max(5, H * 0.009);
  return Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><filter id="b" x="-100%" y="-400%" width="300%" height="900%">
        <feGaussianBlur stdDeviation="${spread}"/></filter></defs>
      ${parts.join("")}
    </svg>`,
  );
}

const results = [];

for (const item of ITEMS) {
  const input = path.join(SRC, item.file);
  const blob = await removeBackground(input, { output: { format: "image/png" } });
  const cut = Buffer.from(await blob.arrayBuffer());

  const { data, info } = await sharp(cut).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const box = alphaBox(data, info.width, info.height);

  const { width: W, height: H } = canvasSize(item.ratio);
  const margin = item.margin ?? MARGIN;
  const innerW = W * (1 - margin * 2);
  const innerH = H * (1 - margin * 2);
  const scale = Math.min(innerW / box.width, innerH / box.height);
  const ow = Math.round(box.width * scale);
  const oh = Math.round(box.height * scale);
  const left = Math.round((W - ow) / 2);
  const top = Math.round((H - oh) / 2);

  const obj = await sharp(cut)
    .extract(box)
    .resize(ow, oh, { fit: "fill", kernel: "lanczos3" })
    .png()
    .toBuffer();

  const feet = feetClusters(data, info.width, box).map(([a, b]) => [
    Math.round((a - box.left) * scale),
    Math.round((b - box.left) * scale),
  ]);

  const shadowLayer = item.shadow === false
    ? null
    : { input: shadowSvg(W, H, feet, left, ow, top + oh), blend: "over" };

  const composed = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([
      ...(shadowLayer ? [shadowLayer] : []),
      { input: obj, left, top, blend: "over" },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();

  const outPath = path.join(OUT, `${item.slug}.png`);
  await sharp(composed).toFile(outPath);

  const previewPath = path.join(PREVIEW, `${item.slug}-${W}.png`);
  await sharp(composed).flatten({ background: BG }).resize({ width: 600 }).toFile(previewPath);

  results.push({ slug: item.slug, W, H, ow, oh, left, top });
  console.log(`${item.slug}: canvas ${W}x${H}, object ${ow}x${oh}, margins L${left} T${top} R${W - left - ow} B${H - top - oh}`);
}

const TILE = 460;
const COLS = 3;
const rows = Math.ceil(results.length / COLS);
const sheet = sharp({ create: { width: TILE * COLS, height: TILE * rows, channels: 3, background: BG } });
const tiles = [];
for (let i = 0; i < results.length; i++) {
  const r = results[i];
  const preview = await sharp(path.join(PREVIEW, `${r.slug}-${r.W}.png`))
    .resize({ width: TILE - 20, height: TILE - 20, fit: "inside" })
    .toBuffer();
  const m = await sharp(preview).metadata();
  tiles.push({
    input: preview,
    left: (i % COLS) * TILE + Math.round((TILE - m.width) / 2),
    top: Math.floor(i / COLS) * TILE + Math.round((TILE - m.height) / 2),
  });
}
await sheet.composite(tiles).png().toFile(path.join(PREVIEW, "contact-sheet.png"));
console.log("contact sheet written");
