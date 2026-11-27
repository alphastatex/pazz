// @ts-check

/**
 * Индекс секций 01–05 и активное состояние навигации через IntersectionObserver.
 */
export function initSectionIndex() {
  const sections = Array.from(document.querySelectorAll('main > section[id]'));
  const navLinks = Array.from(document.querySelectorAll('.nav a[href^="#"]'));
  const indexLinks = Array.from(document.querySelectorAll('.section-index a[href^="#"]'));

  if (sections.length === 0 || navLinks.length === 0) return;
  if (!('IntersectionObserver' in window)) return;

  /** @param {string} id */
  const setActive = (id) => {
    navLinks.forEach((link) => {
      const active = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    indexLinks.forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`);
    });
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) setActive(entry.target.id);
    });
  }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });

  sections.forEach((section) => observer.observe(section));
}
