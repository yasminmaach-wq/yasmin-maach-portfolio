(() => {
  if (!('IntersectionObserver' in window)) return;

  const activate = (video) => {
    if (video.dataset.loaded) return;
    if (video.hasAttribute('data-reduced-motion-poster') && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const source = video.querySelector('source[data-src]');
    if (!source) return;
    source.src = source.dataset.src;
    video.dataset.loaded = 'true';
    video.load();
    video.play().catch(() => {});
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      activate(entry.target);
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '500px 0px' });

  document.querySelectorAll('video[data-lazy-video]').forEach((video) => observer.observe(video));
})();
