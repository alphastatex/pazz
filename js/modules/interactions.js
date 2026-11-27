// @ts-check

/**
 * Микроинтеракции: магнитный CTA и курсор «Смотреть» на карточках.
 * Только для точного курсора и без reduced-motion.
 */
export function initInteractions() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (reduced || !fine) return;

  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    const strength = 0.22;

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left - rect.width / 2) * strength;
      const y = (e.clientY - rect.top - rect.height / 2) * strength;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });

    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  });

  const media = Array.from(document.querySelectorAll('.card__media'));
  if (media.length === 0) return;

  const cursor = document.createElement('div');
  cursor.className = 'cursor-label';
  cursor.setAttribute('aria-hidden', 'true');

  const bubble = document.createElement('span');
  bubble.textContent = 'Смотреть';
  cursor.appendChild(bubble);
  document.body.appendChild(cursor);
  document.documentElement.classList.add('has-cursor');

  let frame = 0;
  let x = 0;
  let y = 0;

  const paint = () => {
    frame = 0;
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  document.addEventListener('pointermove', (e) => {
    x = e.clientX;
    y = e.clientY;
    if (frame) return;
    frame = window.requestAnimationFrame(paint);
  }, { passive: true });

  media.forEach((item) => {
    item.addEventListener('pointerenter', () => cursor.classList.add('is-visible'));
    item.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'));
  });
}
