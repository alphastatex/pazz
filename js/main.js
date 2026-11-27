// @ts-check

/**
 * PAZZ — точка входа. Модули не зависят от порядка вызова, каждый сам
 * проверяет наличие своих DOM-узлов и GSAP; отсутствие GSAP не ломает страницу.
 */
import { initMenu } from './modules/menu.js';
import { initHeaderTheme } from './modules/header-theme.js';
import { initSectionIndex } from './modules/section-index.js';
import { initInteractions } from './modules/interactions.js';
import { initContactForm } from './modules/contact-form.js';
import { initHeroScene } from './modules/hero-scene.js';
import { initCraftVideo } from './modules/craft-video.js';
import { initReveals } from './modules/reveals.js';

function boot() {
  initMenu();
  initHeaderTheme();
  initSectionIndex();
  initInteractions();
  initContactForm();
  initHeroScene();
  initCraftVideo();
  initReveals();
  refreshAfterAssets();
}

/** Пересчитать ScrollTrigger после шрифтов и загрузки LCP-кадров. */
function refreshAfterAssets() {
  /** @type {any} */
  const win = window;
  const refresh = () => win.ScrollTrigger?.refresh?.();

  // Шрифты меняют метрики заголовков → триггеры нужно пересчитать.
  Promise.resolve(document.fonts?.ready).then(refresh);

  // Только eager/LCP-изображения; ленивые не ждём.
  const eager = Array.from(document.querySelectorAll('.hero img[fetchpriority="high"], .hero__chair'));
  Promise.all(eager.map((img) => {
    const image = /** @type {HTMLImageElement} */ (img);
    return typeof image.decode === 'function' ? image.decode().catch(() => {}) : Promise.resolve();
  })).then(refresh);

  if (document.readyState === 'complete') refresh();
  else window.addEventListener('load', refresh, { once: true });
}

if (document.readyState === 'loading') {
  // defer-скрипты GSAP выполняются до DOMContentLoaded, поэтому окно готово.
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
