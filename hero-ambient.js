/* maach.studio – hero ambience: fine animated film grain over the black hero
   (styled in main.css). The coloured background glow was removed on request. */
(() => {
  const hero = document.querySelector('body.home-page > header');
  if (!hero) return;

  const ambient = document.createElement('div');
  ambient.className = 'hero-ambient';
  ambient.setAttribute('aria-hidden', 'true');
  ambient.innerHTML = '<div class="hero-ambient__grain"></div>';
  hero.prepend(ambient);

  // Span the full window width, whatever the header's own width and offset.
  const fit = () => {
    const box = hero.getBoundingClientRect();
    ambient.style.left = `${-box.left}px`;
    ambient.style.width = `${document.documentElement.clientWidth}px`;
  };
  fit();
  window.addEventListener('resize', fit);
})();
