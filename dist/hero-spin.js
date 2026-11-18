/* maach.studio – the 3D hero object spins quickly around its own centre while scrolling.
   Uses the separate CSS `rotate` property, so the existing float animation keeps running.
   Off for prefers-reduced-motion. */
(() => {
  const objects = document.querySelectorAll('.hero-corner-animation');
  if (!objects.length) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const DEGREES_PER_PIXEL = 0.9; // one full turn every 400 px of scrolling
  let target = window.scrollY * DEGREES_PER_PIXEL;
  let current = target;
  let frame = null;

  const apply = () => objects.forEach((object) => (object.style.rotate = `${current.toFixed(2)}deg`));

  const tick = () => {
    current += (target - current) * 0.14; // eases out, so the spin carries on briefly
    if (Math.abs(target - current) < 0.05) current = target;
    apply();
    frame = current === target ? null : requestAnimationFrame(tick);
  };

  window.addEventListener('scroll', () => {
    target = window.scrollY * DEGREES_PER_PIXEL;
    if (frame === null) frame = requestAnimationFrame(tick);
  }, { passive: true });

  apply();
})();
