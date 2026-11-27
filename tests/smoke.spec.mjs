import { test, expect } from '@playwright/test';

test.describe('PAZZ smoke', () => {
  test('меню открывается, закрывается по Esc и возвращает фокус', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    const toggle = page.locator('.menu-toggle');
    const nav = page.locator('#primary-nav');

    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(nav).toBeVisible();
    await expect(nav).toHaveClass(/is-open/);

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
  });

  test('все якоря навигации ведут к существующим секциям', async ({ page }) => {
    await page.goto('/');

    const hrefs = await page.locator('.nav a[href^="#"]').evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')).filter(Boolean)
    );

    expect(hrefs.length).toBeGreaterThan(0);

    for (const href of hrefs) {
      const id = href.slice(1);
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
  });

  test('reduced motion: статичная сцена и видимые спецификации', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const scenePosition = await page.locator('.chair-layer').evaluate(
      (el) => getComputedStyle(el).position
    );
    expect(scenePosition).toBe('absolute');

    await expect(page.locator('.card__specs').first()).toBeVisible();
  });

  test('hero: один кадр, нет стола и нет marquee', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('#table-item')).toHaveCount(0);
    await expect(page.locator('.hero__table')).toHaveCount(0);
    await expect(page.locator('.marquee')).toHaveCount(0);
    await expect(page.locator('.chair-layer .hero__chair')).toHaveCount(1);
  });

  test('join: 3 шага истории, на мобиле видны все', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');

    await expect(page.locator('.join__step')).toHaveCount(3);
    for (const step of await page.locator('.join__step').all()) {
      await expect(step).toBeVisible();
    }
    await expect(page.locator('#join svg')).toHaveCount(0);
  });

  test('каталог: 8 карточек с <picture>, полка с фото, правый индекс 01–05', async ({ page }) => {
    await page.goto('/');

    const cards = page.locator('#catalog .card');
    await expect(cards).toHaveCount(8);
    await expect(page.locator('#catalog .card__media picture')).toHaveCount(8);
    await expect(page.locator('#catalog img[src$="/shelf.png"]')).toHaveCount(1);
    await expect(page.locator('#catalog img[src$="shelf.svg"]')).toHaveCount(0);
    await expect(page.locator('#catalog img[src$="/table.png"]')).toHaveCount(0);

    const images = await page.locator('#catalog .card__media img').evaluateAll((imgs) =>
      imgs.map((img) => ({
        width: img.getAttribute('width'),
        height: img.getAttribute('height'),
        loading: img.getAttribute('loading'),
        decoding: img.getAttribute('decoding'),
        avif: Boolean(img.closest('picture')?.querySelector('source[type="image/avif"][srcset]')),
        webp: Boolean(img.closest('picture')?.querySelector('source[type="image/webp"][srcset]'))
      }))
    );
    expect(images).toHaveLength(8);
    for (const image of images) {
      expect(image.width && image.height).toBeTruthy();
      expect(image.loading).toBe('lazy');
      expect(image.decoding).toBe('async');
      expect(image.avif && image.webp).toBeTruthy();
    }

    const indexNums = page.locator('.section-index__num');
    await expect(indexNums).toHaveCount(5);
    await expect(indexNums.last()).toHaveText('05');
  });

  test('стул скрывается после #join и возвращается при скролле вверх', async ({ page }) => {
    await page.goto('/');

    await page.locator('#catalog').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const el = document.querySelector('.chair-layer');
      if (!el) return true;
      const style = getComputedStyle(el);
      return style.visibility === 'hidden' || parseFloat(style.opacity) < 0.05;
    }, null, { timeout: 5000 });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => {
      const el = document.querySelector('.chair-layer');
      if (!el) return false;
      const style = getComputedStyle(el);
      return style.visibility !== 'hidden' && parseFloat(style.opacity) > 0.95;
    }, null, { timeout: 5000 });
  });

  test('без JS: контент и навигация в потоке, форма скрыта', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 800 } });
    const page = await context.newPage();
    await page.goto('/');

    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#primary-nav')).toBeVisible();
    await expect(page.locator('.menu-toggle')).toBeHidden();
    await expect(page.locator('.chair-layer')).toHaveCSS('position', 'absolute');
    await expect(page.locator('#join')).toBeVisible();
    await expect(page.locator('#contact-form')).toBeHidden();

    await context.close();
  });

  test('нет горизонтального скролла на ширинах 320–1920', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForLoadState('load');
    await page.waitForTimeout(300);

    for (const width of [320, 375, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      // Ждём, пока после ресайза улягутся vw-метрики и ScrollTrigger.refresh.
      await page.waitForFunction(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))
      );
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth
      );
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test('консоль без ошибок при загрузке', async ({ page }) => {
    const errors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForTimeout(500);

    expect(errors).toEqual([]);
  });
});
