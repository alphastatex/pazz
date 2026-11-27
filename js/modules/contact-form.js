// @ts-check

/**
 * Форма-демо: отправка не подключена. Submit только показывает
 * нейтральный статус — без ложного успеха и без внешних запросов.
 */
export function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!(form instanceof HTMLFormElement)) return;

  const status = form.querySelector('.contact-form__status');

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    if (!(status instanceof HTMLElement)) return;
    status.textContent = 'Демо-проект: заявка не отправлена — отправка не подключена.';
    status.classList.remove('is-error', 'is-success');
  });
}
