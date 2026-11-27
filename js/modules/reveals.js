// @ts-check

/**
 * Reveals: ручной посимвольный split заголовков и появление карточек каталога.
 * Без GSAP / ScrollTrigger / при reduced-motion контент остаётся статичным.
 */
export function initReveals() {
  /** @type {any} */
  const win = window;
  const gsap = win.gsap;

  if (!gsap || !win.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Посимвольный split заголовков — ручной, без платных плагинов.
  // Без JS и при reduced-motion заголовки остаются обычным текстом.
  document.querySelectorAll('.section-title[data-split]').forEach((el) => {
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ');
    if (!text) return;

    const wrap = document.createElement('span');
    wrap.className = 'split';
    wrap.setAttribute('aria-hidden', 'true');

    /** @type {HTMLElement[]} */
    const chars = [];

    text.split(' ').forEach((word, wordIndex, words) => {
      const wordEl = document.createElement('span');
      wordEl.className = 'split__word';
      Array.from(word).forEach((ch) => {
        const charEl = document.createElement('span');
        charEl.className = 'split__char';
        charEl.textContent = ch;
        wordEl.appendChild(charEl);
        chars.push(charEl);
      });
      wrap.appendChild(wordEl);
      if (wordIndex < words.length - 1) wrap.appendChild(document.createTextNode(' '));
    });

    el.setAttribute('aria-label', text);
    el.textContent = '';
    el.appendChild(wrap);

    gsap.from(chars, {
      yPercent: 30,
      autoAlpha: 0,
      duration: 0.5,
      stagger: 0.012,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none none' }
    });
  });

  const catalogSection = document.querySelector('#catalog');
  const cards = document.querySelectorAll('.card');

  if (catalogSection && cards.length > 0) {
    gsap.from(cards, {
      opacity: 0,
      y: 40,
      duration: 0.8,
      stagger: 0.15,
      ease: 'power3.out',
      scrollTrigger: { trigger: catalogSection, start: 'top 75%', toggleActions: 'play none none none' }
    });
  }
}
