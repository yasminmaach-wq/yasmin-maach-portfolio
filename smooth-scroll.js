/* maach.studio – soft scrolling with a slight glide (Lenis).
   Off for prefers-reduced-motion and on touch devices (native scrolling stays). */
(() => {
  if (typeof window.Lenis !== 'function') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const lenis = new window.Lenis({
    lerp: 0.09,          // how much it glides after the wheel stops
    wheelMultiplier: 1,
    smoothWheel: true,
  });
  window.maachLenis = lenis;

  const raf = (time) => {
    lenis.raf(time);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);

  /* In-page anchors glide too, stopping below the fixed navigation. */
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="#"]');
    if (!link) return;
    const url = new URL(link.href, location.href);
    if (url.pathname !== location.pathname || !url.hash || url.hash === '#') return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    event.preventDefault();
    const nav = document.querySelector('.site-nav');
    lenis.scrollTo(target, { offset: -((nav?.getBoundingClientRect().height || 0) + 16) });
    history.pushState(null, '', url.hash);
  });

  /* Pause while the full-screen menu is open – and during the home intro (hero-wordmark.js holds
     the page still with html.intro-scroll-lock). */
  new MutationObserver(() => {
    if (document.body.classList.contains('menu-open') || document.documentElement.classList.contains('intro-scroll-lock')) lenis.stop();
    else lenis.start();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
