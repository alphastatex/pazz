import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = process.cwd();

function gzipSize(relativePath) {
  return zlib.gzipSync(fs.readFileSync(path.join(ROOT, relativePath))).length;
}

function collectJsFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectJsFiles(full);
    return entry.name.endsWith('.js') ? [path.relative(ROOT, full)] : [];
  });
}

test.describe('QA: доступность', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('контраст текста на светлых и тёмных секциях ≥ 4.5:1', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const results = await page.evaluate(() => {
      const parse = (value) => {
        const match = value.match(/rgba?\(([^)]+)\)/);
        if (!match) return null;
        const parts = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
      };

      const channel = (value) => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };

      const luminance = ({ r, g, b }) =>
        0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

      const ratio = (a, b) => {
        const l1 = luminance(a);
        const l2 = luminance(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const background = (element) => {
        let node = element;
        while (node) {
          const color = parse(getComputedStyle(node).backgroundColor);
          if (color && color.a >= 0.9) return color;
          node = node.parentElement;
        }
        return { r: 237, g: 236, b: 236, a: 1 };
      };

      const selectors = [
        '.hero__desc p',
        '.card__num',
        '.card__specs',
        '.card__price',
        '.join__step p',
        '.join__media-caption',
        '.craft__media figcaption',
        '.craft .process p',
        '.contact .terms__item p',
        '.contact .reviews__note',
        '.contact-form .checkbox span',
        '.faq details p'
      ];

      return selectors.flatMap((selector) => {
        const element = document.querySelector(selector);
        if (!element) return [];
        const style = getComputedStyle(element);
        return [{
          selector,
          ratio: Number(ratio(parse(style.color), background(element)).toFixed(2)),
          color: style.color
        }];
      });
    });

    expect(results.length).toBeGreaterThanOrEqual(10);
    for (const result of results) {
      expect(result.ratio, `${result.selector} (${result.color})`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('клавиатура: skip-link, меню, focus-ring, тап-таргеты', async ({ page }, testInfo) => {
    await page.goto('/');

    await page.keyboard.press('Tab');
    const skipLink = page.locator('.skip-link');
    const tabMoved = await page.evaluate(() => document.activeElement?.classList.contains('skip-link') ?? false);
    // iOS Safari по умолчанию не переводит Tab на ссылки — проверяем доступность
    // skip-link программным фокусом, в Chromium/Firefox требуем реальный Tab.
    if (testInfo.project.name !== 'webkit-iphone') expect(tabMoved).toBe(true);
    if (!tabMoved) await skipLink.focus();
    await expect(skipLink).toBeFocused();
    await expect.poll(async () => (await skipLink.boundingBox())?.y ?? -999).toBeGreaterThanOrEqual(-1);
    const outlineWidth = await skipLink.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outlineWidth).toBeGreaterThan(0);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);

    const toggle = page.locator('.menu-toggle');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#primary-nav')).toHaveClass(/is-open/);
    await page.waitForFunction(() => document.activeElement?.closest('#primary-nav') !== null);

    const targets = await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('.nav a, .menu-toggle, .btn, .card__cta'));
      return nodes
        .filter((node) => {
          const style = getComputedStyle(node);
          return style.display !== 'none' && style.visibility !== 'hidden';
        })
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return { label: node.textContent?.trim().slice(0, 30), width: rect.width, height: rect.height };
        });
    });
    for (const target of targets) {
      expect(Math.max(target.width, target.height), target.label).toBeGreaterThanOrEqual(44);
    }

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('screen reader smoke: landmarks, заголовки, alt, подписи формы', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('banner')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('contentinfo')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Основная навигация' })).toHaveCount(1);

    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(5);
    await expect(page.locator('#catalog .card__title')).toHaveCount(8);
    await expect(page.locator('.section-index')).toHaveAttribute('aria-hidden', 'true');

    const headingLevels = await page.locator('h1, h2, h3, h4').evaluateAll((nodes) =>
      nodes.map((node) => Number(node.tagName.slice(1)))
    );
    for (let i = 1; i < headingLevels.length; i += 1) {
      expect(headingLevels[i] - headingLevels[i - 1]).toBeLessThanOrEqual(1);
    }

    const images = await page.locator('img').evaluateAll((nodes) =>
      nodes.map((node) => ({
        hasAlt: node.hasAttribute('alt'),
        alt: node.getAttribute('alt') ?? '',
        catalog: Boolean(node.closest('#catalog')),
        hidden: Boolean(node.closest('[aria-hidden="true"]'))
      }))
    );
    for (const image of images) {
      expect(image.hasAlt).toBe(true);
      if (image.catalog) expect(image.alt.length).toBeGreaterThan(0);
      if (image.hidden) expect(image.alt).toBe('');
    }

    await expect(page.getByLabel('Имя')).toBeVisible();
    await expect(page.getByLabel('Контакт')).toBeVisible();
    await expect(page.getByLabel('Комментарий')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /Согласен на обработку/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Отправить заявку' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Политика обработки данных' })).toHaveAttribute('href', 'privacy.html');
  });
});

test.describe('QA: производительность и бюджеты', () => {
  test('CLS ≤ 0.1, старт ≤ 1.2 MB, #craft на статичной доске без видео', async ({ page }) => {
    const errors = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await page.addInitScript(() => {
      window.__qaCls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__qaCls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);

    const startup = await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const resources = performance.getEntriesByType('resource');
      const bytes = resources.reduce((sum, entry) => sum + (entry.transferSize || 0), 0)
        + (navigation?.transferSize || 0);
      return {
        bytes,
        names: resources.map((entry) => entry.name),
        cls: window.__qaCls
      };
    });

    expect(startup.bytes, 'startup transfer bytes').toBeLessThanOrEqual(1200000);
    expect(startup.cls, 'initial CLS').toBeLessThanOrEqual(0.1);
    expect(startup.names.some((name) => /\.mp4(\?|$)/.test(name))).toBe(false);

    await page.locator('.craft__media').scrollIntoViewIfNeeded();
    const board = page.locator('.craft__board');
    await expect(board).toBeVisible();
    await expect(page.locator('.craft__media video')).toHaveCount(0);
    await expect(page.locator('.craft__board-svg')).toHaveCount(1);

    const boardBox = await board.boundingBox();
    expect(boardBox?.width ?? 0).toBeGreaterThan(0);
    expect(boardBox?.height ?? 0).toBeGreaterThan(0);

    const boardBg = await board.evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(boardBg, 'craft board has a texture layer').not.toBe('none');

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    const finalCls = await page.evaluate(() => window.__qaCls);
    expect(finalCls, 'CLS after scrolling').toBeLessThanOrEqual(0.1);
    expect(errors).toEqual([]);
  });

  test('JS-бюджет ≤ 130 KB gzip', () => {
    const files = [
      'libs/gsap/gsap.min.js',
      'libs/gsap/ScrollTrigger.min.js',
      ...collectJsFiles(path.join(ROOT, 'js'))
    ];
    const total = files.reduce((sum, file) => sum + gzipSize(file), 0);
    expect(total, `gzip JS bytes (${files.length} files)`).toBeLessThanOrEqual(130 * 1024);
  });
});
