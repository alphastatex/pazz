import { chromium } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const URL = process.env.PAZZ_URL || 'https://alphastatex.github.io/pazz/';
const OUT = path.resolve('docs/screenshots');

await fs.mkdir(OUT, { recursive: true });

const browser = await chromium.launch();

async function waitReady(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
}

async function settle(page, ms = 1400) {
  await page.waitForTimeout(ms);
  await page.evaluate(async () => {
    const visible = [...document.images].filter((img) => {
      const r = img.getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0;
    });
    await Promise.all(visible.map((img) => img.decode?.().catch(() => {})));
  });
}

async function scrollToTop(page) {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
  });
  await settle(page);
}

async function offsetTop(page, id) {
  return page.evaluate((sectionId) => {
    const el = document.getElementById(sectionId);
    return el.getBoundingClientRect().top + window.scrollY;
  }, id);
}

async function scrollTo(page, y) {
  await page.evaluate((target) => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, target);
  }, y);
  await settle(page);
}

async function shot(page, name, width) {
  const png = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: png });
  const webp = path.join(OUT, `${name}.webp`);
  await sharp(png).resize({ width }).webp({ quality: 82, effort: 6 }).toFile(webp);
  await fs.unlink(png);
  const { size } = await fs.stat(webp);
  console.log(`${name}.webp  ${width}px  ${(size / 1024).toFixed(1)} KiB`);
}

async function desktop(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await waitReady(page);

  await scrollToTop(page);
  await shot(page, 'desktop-hero', 1440);

  // Пин #join: 240% вьюпорта. 0.72 прогресса — бруски сошлись, шов проявился,
  // текст стори ещё виден (гаснет на 0.795).
  const joinTop = await offsetTop(page, 'join');
  await scrollTo(page, joinTop + 900 * 2.4 * 0.72);
  await shot(page, 'desktop-join', 1440);

  const catalogTop = await offsetTop(page, 'catalog');
  await scrollTo(page, catalogTop - 110);
  await shot(page, 'desktop-catalog', 1440);

  const craftTop = await offsetTop(page, 'craft');
  await scrollTo(page, craftTop - 90);
  await shot(page, 'desktop-craft', 1440);

  await context.close();
}

async function mobile(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'no-preference',
  });
  const page = await context.newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await waitReady(page);

  await scrollToTop(page);
  await shot(page, 'mobile-hero', 780);

  const joinTop = await offsetTop(page, 'join');
  await scrollTo(page, joinTop);
  await shot(page, 'mobile-join', 780);

  const contactTop = await offsetTop(page, 'contact');
  await scrollTo(page, contactTop);
  await shot(page, 'mobile-contact', 780);

  await context.close();
}

try {
  await desktop(browser);
  await mobile(browser);
} finally {
  await browser.close();
}

console.log('Done ->', OUT);
