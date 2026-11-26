/* maach.studio – key figures count up: when "9+" and "50+" scroll into view they count from 0 to
   their value (fast at first, then settling softly); the "+" appears once the number has arrived.
   The real numbers stay in the HTML (search engines, no JavaScript). With "reduce motion" or
   without IntersectionObserver the numbers simply stand there. */
(() => {
  const numbers = [...document.querySelectorAll('.facts-me-number [data-count-to]')];
  if (!numbers.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

  const DURATION = 1800;
  const STAGGER = 180;
  const ease = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)); // quick start, long soft finish

  const items = numbers.map((number) => {
    const figure = number.closest('.facts-me-number');
    const target = Number.parseInt(number.dataset.countTo, 10) || 0;
    // Wrap the "+" behind the number, so it can appear when the count arrives.
    let plus = null;
    const tail = number.nextSibling;
    if (tail && tail.nodeType === Node.TEXT_NODE && tail.textContent.trim()) {
      plus = document.createElement('span');
      plus.className = 'facts-me-plus is-waiting';
      plus.textContent = tail.textContent;
      tail.replaceWith(plus);
    }
    number.textContent = '0';
    return { figure, number, plus, target };
  });

  const count = (item, delay) => {
    const begin = performance.now() + delay;
    const frame = (now) => {
      const t = Math.max(0, (now - begin) / DURATION);
      const value = Math.min(item.target, Math.round(ease(t) * item.target));
      item.number.textContent = String(value);
      if (value < item.target) {
        requestAnimationFrame(frame);
        return;
      }
      item.plus?.classList.remove('is-waiting');
    };
    requestAnimationFrame(frame);
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      const index = items.findIndex((item) => item.figure === entry.target);
      count(items[index], index * STAGGER);
    });
  }, { threshold: 0.6 });
  items.forEach((item) => observer.observe(item.figure));
})();
