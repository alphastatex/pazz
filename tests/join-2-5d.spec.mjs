import { test, expect } from '@playwright/test';

const PIN_MULTIPLIER = 2.4;

async function openJoinAtProgress(page, progress) {
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  // Дожидаемся, пока hero-scene создаст пин: до этого спейсера ещё нет,
  // и scrollTo по top + progress уезжает не туда (флейк под параллельной load).
  await page.waitForFunction(
    () => Boolean(window.ScrollTrigger?.getAll().find((s) => s.pin && s.trigger?.id === 'join')),
    null,
    { timeout: 10000 }
  );
  const { top, vh } = await page.evaluate(() => ({
    top: document.querySelector('#join').getBoundingClientRect().top + window.scrollY,
    vh: window.innerHeight
  }));
  await page.evaluate((y) => window.scrollTo(0, y), top + progress * PIN_MULTIPLIER * vh);
  await page.waitForFunction(
    (p) => {
      const st = window.ScrollTrigger?.getAll().find((s) => s.pin && s.trigger?.id === 'join');
      return Boolean(st && st.isActive && st.progress > 0 && st.progress >= p - 0.01);
    },
    progress,
    { timeout: 10000 }
  );
}

/** @param {import('@playwright/test').Locator} locator */
async function translateX(locator) {
  return locator.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);
}

test.describe('join 2.5D', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('паз/шип: шип входит, клип устья держит, шов проявляется', async ({ page }) => {
    await openJoinAtProgress(page, 0.78);
    // Правый индекс на время лаймовой заливки гаснет (возврат проверит smoke).
    await expect(page.locator('.section-index')).toHaveClass(/is-faded/);

    const stageWidth = (await page.locator('.join__stage').boundingBox()).width;

    const opacity = (selector) =>
      page.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el).opacity));

    await expect
      .poll(() => opacity('.join__seam'), { timeout: 10000 })
      .toBeGreaterThan(0.95);

    expect(await page.locator('.join__tenon-clip').evaluate((el) => getComputedStyle(el).clipPath))
      .toBe('inset(0px 0px 0px 44.02%)');

    const tenonShift = await translateX(page.locator('.join__tenon'));
    const rightShift = await translateX(page.locator('.join__node-right'));
    expect(Math.abs(tenonShift)).toBeGreaterThan(stageWidth * 0.17);
    expect(Math.abs(rightShift - tenonShift)).toBeLessThan(1);

    expect(await opacity('.join__media')).toBeGreaterThan(0.95);
    expect(await opacity('.join__wipe-fill')).toBeLessThan(0.05);
    await expect(page.locator('.join__step.is-active .join__step-num')).toHaveText('03');

    const textures = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((entry) => entry.name)
    );
    expect(textures.some((name) => name.includes('ash-top-'))).toBe(true);
    expect(textures.some((name) => name.includes('ash-endgrain-'))).toBe(true);
  });

  test('статика reduced-motion: собранная сцена без пина', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const state = await page.evaluate(() => {
      const right = document.querySelector('.join__node-right');
      const tenon = document.querySelector('.join__tenon');
      return {
        pin: Boolean(window.ScrollTrigger?.getAll().find((s) => s.pin && s.trigger?.id === 'join')),
        isStory: document.querySelector('.join__steps').classList.contains('is-story'),
        wipe: getComputedStyle(document.querySelector('.join__wipe')).display,
        seam: parseFloat(getComputedStyle(document.querySelector('.join__seam')).opacity),
        right: new DOMMatrixReadOnly(getComputedStyle(right).transform).m41,
        tenon: new DOMMatrixReadOnly(getComputedStyle(tenon).transform).m41,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });

    expect(state.pin).toBe(false);
    expect(state.isStory).toBe(false);
    expect(state.wipe).toBe('none');
    expect(state.seam).toBeGreaterThan(0.95);
    expect(state.right).toBeLessThan(-1);
    expect(Math.abs(state.right - state.tenon)).toBeLessThan(1);
    expect(state.overflow).toBeLessThanOrEqual(0);

    await expect(page.locator('.join__step')).toHaveCount(3);
    for (const step of await page.locator('.join__step').all()) {
      await expect(step).toBeVisible();
    }
  });

  for (const width of [320, 375, 768, 1024, 1440]) {
    test(`нет overflow в #join на ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 500 ? 740 : 900 });
      await page.goto('/');

      const state = await page.evaluate(() => {
        const doc = document.documentElement;
        const media = document.querySelector('.join__media').getBoundingClientRect();
        return {
          docOverflow: doc.scrollWidth - doc.clientWidth,
          mediaLeft: media.left,
          mediaRight: media.right,
          viewport: doc.clientWidth,
          joinOverflow: getComputedStyle(document.querySelector('#join')).overflow
        };
      });

      expect(state.docOverflow).toBeLessThanOrEqual(0);
      expect(state.joinOverflow).toBe('hidden');
      expect(state.mediaLeft).toBeGreaterThanOrEqual(-0.5);
      expect(state.mediaRight).toBeLessThanOrEqual(state.viewport + 0.5);
    });
  }
});
