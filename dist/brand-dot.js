/* maach.studio – the brand full stop: the page headline's final "." becomes a small turning
   sphere of light points, like the full stop of "MAACH." on the home page ("auf den Punkt").
   The real "." stays in the text for screen readers and copying (visually hidden); the sphere
   is drawn in the headline's own colour, so it works on light and dark pages.
   Resting when off screen, at most 30 frames a second, still for "reduce motion". */
(() => {
  const headline = [...document.querySelectorAll('main h1, body > header h1, h1')]
    .find((h) => h.offsetParent !== null && !h.closest('.visually-hidden'));
  if (!headline || headline.querySelector('.brand-dot')) return;

  // The last text node of the headline, if it ends with a single full stop.
  const walker = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
  let tail = null;
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.trim()) tail = walker.currentNode;
  }
  if (!tail) return;
  const text = tail.textContent.replace(/\s+$/, '');
  if (!text.endsWith('.') || text.endsWith('..')) return;

  // Replace the "." with the sphere (keeping a hidden "." for accessibility).
  const dot = document.createElement('span');
  dot.className = 'brand-dot';
  dot.innerHTML = '<span class="visually-hidden">.</span>';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 240;
  canvas.height = 240;
  dot.append(canvas);
  // The last word and the dot stay together on one line (never a lonely dot on a new line).
  const body = text.slice(0, -1);
  const split = body.search(/\S+$/);
  tail.textContent = split > 0 ? body.slice(0, split) : '';
  const word = document.createElement('span');
  word.className = 'brand-dot-word';
  word.textContent = split >= 0 ? body.slice(Math.max(0, split)) : body;
  word.append(dot);
  tail.after(word);

  const context = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const points = Array.from({ length: 900 }, () => {
    const u = Math.random() * 2 - 1;
    const y = Math.sign(u) * Math.abs(u) ** 0.6; // denser towards the poles
    const ring = Math.sqrt(1 - y * y);
    const angle = Math.random() * Math.PI * 2;
    const shell = 0.9 + Math.random() * 0.1;
    return {
      x: ring * Math.cos(angle) * shell,
      y: y * shell,
      z: ring * Math.sin(angle) * shell,
      size: Math.random() < 0.12 ? 1.8 : 1,
      alpha: 0.45 + Math.random() * 0.55,
    };
  });

  let onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(canvas);
  }

  let turn = Math.random() * Math.PI * 2;
  let last = 0;
  let drawn = false;
  const TILT = 0.25;
  const draw = (now) => {
    requestAnimationFrame(draw);
    if (drawn && (still || !onScreen || now - last < 30)) return;
    const step = last ? Math.min(100, now - last) : 0;
    last = now;
    if (!still) turn += step * 0.00028;

    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const size = Math.round(canvas.clientWidth * ratio);
    if (!size) return;
    if (canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    context.clearRect(0, 0, size, size);
    const radius = size * 0.45;
    const centre = size / 2;
    const cosTurn = Math.cos(turn);
    const sinTurn = Math.sin(turn);
    const cosTilt = Math.cos(TILT);
    const sinTilt = Math.sin(TILT);
    context.fillStyle = getComputedStyle(dot).color; // the colour of the text it ends
    // As many points as the size allows, so a small dot stays airy.
    const shown = Math.max(140, Math.min(points.length, Math.round((size * size) / (ratio * ratio) * 0.06)));
    for (let index = 0; index < shown; index += 1) {
      const p = points[index];
      const x = p.x * cosTurn + p.z * sinTurn;
      const z0 = -p.x * sinTurn + p.z * cosTurn;
      const y = p.y * cosTilt - z0 * sinTilt;
      const z = p.y * sinTilt + z0 * cosTilt;
      const near = 0.55 + 0.45 * ((z + 1) / 2); // points in front are brighter and larger
      const dotSize = p.size * ratio * (0.8 + 0.4 * near);
      context.globalAlpha = p.alpha * near;
      context.fillRect(centre + x * radius - dotSize / 2, centre + y * radius - dotSize / 2, dotSize, dotSize);
    }
    context.globalAlpha = 1;
    drawn = true;
  };
  requestAnimationFrame(draw);
})();
