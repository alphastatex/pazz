// @ts-check

/**
 * Шапка и фиксированный индекс: тёмный текст на светлом, .is-over-dark
 * над тёмными секциями.
 */
export function initHeaderTheme() {
  const header = document.querySelector('.site-header');
  const sectionIndex = document.querySelector('.section-index');
  const darkSections = Array.from(document.querySelectorAll('.theme-dark'));

  if (!(header instanceof HTMLElement) || darkSections.length === 0) return;

  let ticking = false;

  const update = () => {
    ticking = false;
    const headerHeight = header.getBoundingClientRect().height;
    const overDark = darkSections.some((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top < headerHeight && rect.bottom > 0;
    });
    header.classList.toggle('is-over-dark', overDark);

    // Индекс живёт по центру экрана: красим его по тёмной секции под ним.
    if (sectionIndex instanceof HTMLElement) {
      const rect = sectionIndex.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      const indexOverDark = darkSections.some((section) => {
        const r = section.getBoundingClientRect();
        return r.top <= mid && r.bottom >= mid;
      });
      sectionIndex.classList.toggle('is-over-dark', indexOverDark);
    }
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });
}
