// @ts-check

/**
 * Сцена: вордмарк, параллакс стула, стори и лаймовый выезд #join.
 * Всё под guard'ом на GSAP, с gsap.matchMedia для адаптивных веток.
 */

/**
 * @typedef {Object} GSAPStatic
 * @property {function} set
 * @property {function} to
 * @property {function} from
 * @property {function} fromTo
 * @property {function} timeline
 * @property {function} registerPlugin
 * @property {function} matchMedia
 * @property {{ toArray: function }} utils
 */

/**
 * @typedef {Object} WindowWithGSAP
 * @property {GSAPStatic} [gsap]
 * @property {any} [ScrollTrigger]
 */

export function initHeroScene() {
  /** @type {WindowWithGSAP} */
  const win = /** @type {any} */ (window);
  const gsap = win.gsap;

  if (!gsap) return;

  if (win.ScrollTrigger) gsap.registerPlugin(win.ScrollTrigger);

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) return;

  const wordmarks = Array.from(document.querySelectorAll('.hero__title'));
  if (wordmarks.length > 0 && win.ScrollTrigger) {
    gsap.set(wordmarks, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
    gsap.to(wordmarks, {
      scale: 1.08,
      letterSpacing: '0.03em',
      ease: 'none',
      scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
    });
  }

  const heroTitle = document.getElementById('hero-title');
  const parallaxChair = document.getElementById('parallax-chair');

  // Короткое появление вордмарка. Долгий fade/delay на LCP-тексте отодвигает
  // Largest Contentful Paint, поэтому держим его ≤ 0.45 s и без задержки.
  if (heroTitle) {
    gsap.from(heroTitle, { autoAlpha: 0, duration: 0.45, ease: 'power2.out' });
  }

  // Кадр стула — LCP-изображение: не прячем его через opacity, иначе браузер
  // фиксирует LCP только после завершения интро. Показываем сразу.

  // Стул — fixed-слой, медленно «уезжает» вверх вместе со скроллом.
  if (parallaxChair && win.ScrollTrigger) {
    const drift = () => -(document.documentElement.scrollHeight - window.innerHeight) * 0.08;

    gsap.fromTo(parallaxChair,
      { y: 40 },
      {
        y: drift,
        ease: 'none',
        scrollTrigger: {
          trigger: document.documentElement,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          invalidateOnRefresh: true
        }
      }
    );
  }

  const joinSection = document.querySelector('#join');

  // Fixed-витрина не должна висеть над каталогом после #join. Скрываем её,
  // когда низ тёмной секции уходит выше верхней кромки, и возвращаем при
  // скролле назад. Иначе стул выныривает поверх светлых карточек.
  if (joinSection && parallaxChair && win.ScrollTrigger) {
    const showChair = () => gsap.to(parallaxChair, { autoAlpha: 1, duration: 0.25, overwrite: 'auto' });
    const hideChair = () => gsap.to(parallaxChair, { autoAlpha: 0, duration: 0.25, overwrite: 'auto' });

    win.ScrollTrigger.create({
      trigger: joinSection,
      start: 'bottom top',
      onEnter: hideChair,
      onLeaveBack: showChair,
      onRefresh: (self) => {
        gsap.set(parallaxChair, { autoAlpha: self.progress === 1 ? 0 : 1 });
      }
    });
  }

  const joinStepsList = document.querySelector('.join__steps');
  const joinSteps = joinStepsList
    ? /** @type {HTMLElement[]} */ (Array.from(joinStepsList.querySelectorAll('.join__step')))
    : [];
  const joinWipe = joinSection ? joinSection.querySelector('.join__wipe') : null;
  const joinWipeBars = joinWipe
    ? /** @type {HTMLElement[]} */ (Array.from(joinWipe.querySelectorAll('.join__wipe-bar')))
    : [];
  const joinWipeLines = joinWipe
    ? /** @type {HTMLElement[]} */ (Array.from(joinWipe.querySelectorAll('.join__wipe-line')))
    : [];
  const joinWipeFill = joinWipe ? joinWipe.querySelector('.join__wipe-fill') : null;
  const joinClose = joinWipe ? joinWipe.querySelector('.join__close') : null;
  const joinLeft = joinSection ? joinSection.querySelector('.join__left') : null;
  const joinMedia = joinSection ? joinSection.querySelector('.join__media') : null;
  const joinNode = joinSection ? joinSection.querySelector('.join__node') : null;
  const joinRight = joinSection ? joinSection.querySelector('.join__node-right') : null;
  const joinTenon = joinSection ? joinSection.querySelector('.join__tenon') : null;
  const joinSeam = joinSection ? joinSection.querySelector('.join__seam') : null;
  const indexNav = document.querySelector('.section-index');

  if (joinSection && win.ScrollTrigger && typeof gsap.matchMedia === 'function') {
    const mm = gsap.matchMedia();

    mm.add('(min-width: 968px) and (min-height: 600px)', () => {
      /** @param {number} index */
      const setStep = (index) => {
        joinSteps.forEach((step, i) => step.classList.toggle('is-active', i === index));
      };

      /** @param {number} progress */
      const stepFromProgress = (progress) => {
        if (joinSteps.length === 0) return 0;
        // Шаги идут в такт сборке по той же progress-шкале 0–1, что и таймлайн:
        // линии → первая плоскость (0.227) → сближение брусков (0.500).
        if (joinSteps.length === 3) {
          if (progress >= 0.50) return 2;
          if (progress >= 0.227) return 1;
          return 0;
        }
        return Math.min(joinSteps.length - 1, Math.floor(progress * joinSteps.length * 0.999));
      };

      joinStepsList?.classList.add('is-story');
      joinSection.classList.add('has-wipe');

      let lastStep = -1;
      let lastHideIndex = false;
      /** @param {number} progress */
      const syncStory = (progress) => {
        const index = stepFromProgress(progress);
        if (index !== lastStep) {
          setStep(index);
          lastStep = index;
        }
        // Индекс (светлый) уходит, когда вторая плоскость доходит до правого
        // края (0.523+), и возвращается после заливки — в той же шкале.
        const hideIndex = progress >= 0.55 && progress < 0.99;
        if (hideIndex !== lastHideIndex && indexNav) {
          indexNav.classList.toggle('is-faded', hideIndex);
          lastHideIndex = hideIndex;
        }
      };

      const lines = joinWipeLines;
      const bars = joinWipeBars;

      // Стартовое состояние: линии «свёрнуты» снизу, заготовки ждут за правым
      // краем вьюпорта (xPercent с запасом выводит их за пределы секции).
      if (lines.length > 0) {
        gsap.set(lines, { skewX: -18, scaleY: 0, opacity: 0, transformOrigin: '50% 100%' });
      }
      const barStart = [280, 100];
      if (bars.length > 0) {
        gsap.set(bars, { skewX: -18, opacity: 0 });
        bars.forEach((bar, i) => gsap.set(bar, { xPercent: barStart[i] ?? 520 }));
      }
      if (joinClose) gsap.set(joinClose, { scaleY: 0, transformOrigin: '50% 0' });
      if (joinRight) gsap.set(joinRight, { x: 0, xPercent: 0 });
      if (joinTenon) gsap.set(joinTenon, { x: 0, xPercent: 0 });
      if (joinSeam) gsap.set(joinSeam, { opacity: 0 });

      syncStory(0);

      // Единая шкала: таймлайн длиной 1.0, поэтому каждая позиция ниже — это
      // и есть scroll-progress пина (0–1), без пересчёта из секунд.
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: joinSection,
          start: 'top top',
          end: '+=240%',
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onToggle: (self) => joinSection.classList.toggle('is-wiping', self.isActive),
          onUpdate: (self) => syncStory(self.progress),
          onRefresh: (self) => syncStory(self.progress)
        }
      });

      // 1–2. Сначала проявляется первая линия-разметка, затем вторая.
      if (lines[0]) {
        tl.fromTo(lines[0], { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.091, ease: 'power2.out' }, 0);
      }
      if (lines[1]) {
        tl.fromTo(lines[1], { scaleY: 0, opacity: 0 }, { scaleY: 1, opacity: 1, duration: 0.091, ease: 'power2.out' }, 0.102);
      }

      // 3. Первая плоскость подъезжает и садится вплотную к линии 2 (кромки
      // совпадают — без зазора); линия остаётся видимым швом на тёмной стороне.
      if (bars[0]) {
        tl.fromTo(bars[0], { xPercent: barStart[0], opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.273, ease: 'power3.out' }, 0.227);
      }

      // 4. Вторая плоскость приезжает встык к первой и закрашивает весь
      // оставшийся тёмный участок справа до самого края вьюпорта.
      if (bars[1]) {
        tl.fromTo(bars[1], { xPercent: barStart[1], opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.227, ease: 'power3.out' }, 0.523);
      }

      // 4a. Лёгкий дрейф узла на шагах 01–02, затем сближение брусков по X:
      // правый брусок и шип едут вместе, шип уходит в паз и скрывается
      // слоями левого бруска. Шов проявляется в собранном состоянии.
      if (joinNode) {
        tl.to(joinNode, { y: -4, duration: 0.227, ease: 'sine.inOut' }, 0);
        tl.to(joinNode, { y: 0, duration: 0.227, ease: 'sine.inOut' }, 0.227);
      }
      if (joinRight && joinTenon) {
        tl.to([joinRight, joinTenon], { x: 0, xPercent: -19, duration: 0.205, ease: 'power3.inOut' }, 0.50);
      }
      if (joinSeam) {
        tl.to(joinSeam, { opacity: 1, duration: 0.045, ease: 'power2.out' }, 0.705);
      }

      // 5. После стыковки текст гаснет, а узел остаётся непрозрачным: заливка
      // лежит за контейнером (z-index ниже), и если погасить весь контейнер
      // сразу, сквозь него просвечивают лаймовые плоскости — «призрак».
      // Поэтому .join__left гаснет на текущем cue, а .join__media — позже,
      // вместе с заливкой, когда лайм уже закрывает панель.
      // Пин заканчивается, секция уезжает вверх в потоке — каталог идёт сразу
      // за ней. Никакого scaleY-схлопа: он оставлял невидимый блок на 100vh.
      if (joinLeft) tl.to(joinLeft, { opacity: 0, duration: 0.068 }, 0.795);
      if (joinWipeFill) tl.to(joinWipeFill, { opacity: 1, duration: 0.068 }, 0.932);
      if (joinMedia) tl.to(joinMedia, { opacity: 0, duration: 0.068 }, 0.932);

      return () => {
        joinStepsList?.classList.remove('is-story');
        joinSteps.forEach((step) => step.classList.remove('is-active'));
        joinSection.classList.remove('has-wipe', 'is-wiping');
        if (joinWipeBars.length > 0) gsap.set(joinWipeBars, { clearProps: 'transform,opacity' });
        if (joinWipeLines.length > 0) gsap.set(joinWipeLines, { clearProps: 'transform,opacity' });
        if (joinWipeFill) gsap.set(joinWipeFill, { clearProps: 'opacity' });
        if (joinClose) gsap.set(joinClose, { clearProps: 'transform,transformOrigin' });
        if (joinLeft) gsap.set(joinLeft, { clearProps: 'opacity' });
        if (joinMedia) gsap.set(joinMedia, { clearProps: 'opacity' });
        if (joinNode) gsap.set(joinNode, { clearProps: 'transform' });
        if (joinRight) gsap.set(joinRight, { clearProps: 'transform' });
        if (joinTenon) gsap.set(joinTenon, { clearProps: 'transform' });
        if (joinSeam) gsap.set(joinSeam, { clearProps: 'opacity' });
        gsap.set(joinSection, { clearProps: 'transform,opacity,visibility' });
        indexNav?.classList.remove('is-faded');
      };
    });
  }
}
