// Services page, process list: each big number starts as a thin outline and fills with white
// once it scrolls into view (one after the other, like ink being drawn in). Runs once per item.
// With reduced motion the numbers are filled straight away (CSS).
(() => {
  const list = document.querySelector('[data-process-list]');
  if (!list) return;
  const items = [...list.querySelectorAll('.process-item')];
  document.documentElement.classList.add('process-anim');

  const reveal = (item) => {
    // Items that enter together fill one after the other.
    const delay = Number(item.dataset.delay || 0);
    setTimeout(() => item.classList.add('is-filled'), delay);
  };

  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((item) => item.classList.add('is-filled'));
    return;
  }

  let batch = 0;
  let batchTimer = 0;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.dataset.delay = String(batch * 220);
      batch += 1;
      reveal(entry.target);
      observer.unobserve(entry.target);
    });
    clearTimeout(batchTimer);
    batchTimer = setTimeout(() => { batch = 0; }, 120);
  }, { rootMargin: '0px 0px -18% 0px', threshold: 0.35 });

  items.forEach((item) => observer.observe(item));
})();
