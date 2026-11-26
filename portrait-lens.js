/* maach.studio – about portrait: the cursor shows the colour photo. Inside the cursor disc (its usual
   44 px, not magnified) the colour photo shows; around it stays the picture of light points. It is
   the same picture (same size and crop), so both lie exactly on top of each other. It loads on the
   first hover only. Mouse/trackpad only – touch devices keep the plain picture. */
(() => {
  const picture = document.querySelector('.about-hero .portrait-freelancer-frau img[data-lens]');
  if (!picture || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const host = picture.offsetParent || picture.parentElement; // the portrait link (DE) or frame (EN)
  host.classList.add('has-portrait-lens');

  const colour = document.createElement('img');
  colour.className = 'portrait-lens-colour';
  colour.alt = '';
  colour.decoding = 'async';
  colour.setAttribute('aria-hidden', 'true');
  const ring = document.createElement('span');
  ring.className = 'portrait-lens-ring';
  ring.setAttribute('aria-hidden', 'true');
  host.append(colour, ring);

  // The colour layer covers exactly the picture inside the host.
  const place = () => {
    host.style.setProperty('--lens-left', `${picture.offsetLeft}px`);
    host.style.setProperty('--lens-top', `${picture.offsetTop}px`);
    host.style.setProperty('--lens-width', `${picture.offsetWidth}px`);
    host.style.setProperty('--lens-height', `${picture.offsetHeight}px`);
  };
  const follow = (event) => {
    const box = picture.getBoundingClientRect();
    host.style.setProperty('--lens-x', `${(event.clientX - box.left).toFixed(1)}px`);
    host.style.setProperty('--lens-y', `${(event.clientY - box.top).toFixed(1)}px`);
  };

  // While the picture still forms out of its particles (portrait-form.js), the cursor waits.
  const on = (event) => {
    if (document.documentElement.classList.contains('portrait-forming')) return;
    if (!colour.src) colour.src = picture.dataset.lens;
    place();
    follow(event);
    host.classList.add('is-lens');
  };
  host.addEventListener('pointerenter', on);
  host.addEventListener('pointermove', (event) => {
    if (host.classList.contains('is-lens')) follow(event);
    else on(event);
  }, { passive: true });
  host.addEventListener('pointerleave', () => host.classList.remove('is-lens'));
  window.addEventListener('resize', place, { passive: true });
})();
