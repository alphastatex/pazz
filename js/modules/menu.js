// @ts-check

/**
 * Мобильное меню: оверлей, блокировка скролла, focus management,
 * закрытие по Esc / клику вне / смене брейкпоинта.
 */
export function initMenu() {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('primary-nav');

  if (!(toggle instanceof HTMLButtonElement) || !(nav instanceof HTMLElement)) return;

  const mobile = window.matchMedia('(max-width: 768px)');
  /** @type {Element | null} */
  let lastFocused = null;
  /** @type {number} */
  let focusTimer = 0;

  const focusables = () => [
    ...Array.from(nav.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')),
    toggle
  ];

  /** @param {boolean} open */
  const setOpen = (open) => {
    const isOpen = open && mobile.matches;
    const wasOpen = nav.classList.contains('is-open');

    nav.classList.toggle('is-open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
    header?.classList.toggle('is-menu-open', isOpen);
    document.body.classList.toggle('menu-open', isOpen);

    if (isOpen) {
      // Safari не всегда фокусирует кнопку по клику — тогда возвращаем фокус на toggle.
      lastFocused = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : toggle;
      // Ждём, пока оверлей станет видимым: focus() по hidden-элементу
      // игнорируется. На WebKit/Firefox visibility успевает переключиться
      // позже 60 мс, поэтому повторяем попытку, пока фокус не встанет.
      window.clearTimeout(focusTimer);
      let attempts = 0;
      const moveFocus = () => {
        if (!nav.classList.contains('is-open')) return;
        const first = focusables()[0];
        if (first && document.activeElement !== first) first.focus();
        attempts += 1;
        if (first && !nav.contains(document.activeElement) && attempts < 12) {
          focusTimer = window.setTimeout(moveFocus, 40);
        }
      };
      focusTimer = window.setTimeout(moveFocus, 60);
    } else if (wasOpen) {
      // Если меню закрыли быстрее 60 мс, отложенный фокус не должен
      // перебивать возврат фокуса на toggle.
      window.clearTimeout(focusTimer);
      focusTimer = 0;
      const restore = lastFocused instanceof HTMLElement ? lastFocused : toggle;
      restore.focus();
      lastFocused = null;
    }
  };

  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (!nav.classList.contains('is-open')) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }

    if (e.key !== 'Tab') return;

    const items = focusables();
    if (items.length === 0) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  document.addEventListener('click', (e) => {
    if (!nav.classList.contains('is-open')) return;
    const target = e.target;
    if (!(target instanceof Node)) return;
    if (nav.contains(target) || toggle.contains(target)) return;
    setOpen(false);
  });

  mobile.addEventListener('change', () => setOpen(false));
  window.addEventListener('resize', () => {
    if (!mobile.matches) setOpen(false);
  }, { passive: true });
}
