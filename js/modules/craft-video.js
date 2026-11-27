// @ts-check

/**
 * Видео в #craft грузится только при подходе к секции: стартовый вес страницы
 * не тратится на 300+ КБ ролика. При reduced-motion остаётся постер без
 * автозапуска; без JS — тоже постер (source не получает src).
 */
export function initCraftVideo() {
  const video = document.querySelector('[data-lazy-video]');
  if (!(video instanceof HTMLVideoElement)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const source = video.querySelector('source[data-src]');
  if (!(source instanceof HTMLSourceElement) || !source.dataset.src) return;

  let loaded = false;

  const load = () => {
    if (loaded) return;
    loaded = true;
    source.src = source.dataset.src;
    source.removeAttribute('data-src');
    video.preload = 'metadata';
    video.load();

    const play = () => {
      video.play().catch(() => {
        // Автозапуск может быть запрещён политикой браузера — остаётся постер.
      });
    };

    if (video.readyState >= 2) play();
    else video.addEventListener('loadeddata', play, { once: true });
  };

  if (!('IntersectionObserver' in window)) {
    load();
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      load();
    }
  }, { rootMargin: '300px 0px' });

  observer.observe(video);
}
