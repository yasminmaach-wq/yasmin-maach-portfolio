(() => {
  if (!('IntersectionObserver' in window)) return;

  const activate = (video) => {
    if (video.dataset.loaded) return;
    if (video.hasAttribute('data-reduced-motion-poster') && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const source = video.querySelector('source[data-src]');
    if (!source) return;
    // Phones get the lighter mobile version of the film where one exists.
    const phone = window.matchMedia('(max-width: 767.98px)').matches;
    source.src = (phone && source.dataset.srcMobile) || source.dataset.src;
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

  const observeAll = () => document.querySelectorAll('video[data-lazy-video]').forEach((video) => observer.observe(video));
  // On the projects page the hands film in the hero loads first (projects-hands-video.js), so the
  // project films below do not take its bandwidth – at the latest after 6 s they start anyway.
  if (document.querySelector('main > header.work-header')) {
    let go = false;
    const start = () => { if (go) return; go = true; observeAll(); };
    window.addEventListener('maach:hero-video-ready', start, { once: true });
    setTimeout(start, 6000);
    if (window.maachHeroVideo) window.maachHeroVideo.then(start);
  } else observeAll();
})();
