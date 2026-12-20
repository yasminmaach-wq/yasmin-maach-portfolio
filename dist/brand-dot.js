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
  // fine dust evenly over a thin shell (dense bright rim, airy middle) plus two small bright
  // caps at the poles – as the sphere of the home page
  let points = Array.from({ length: 1400 }, () => {
    const u = Math.random() * 2 - 1;
    const y = Math.random() < 0.2 ? Math.sign(u) * (1 - Math.random() ** 2 * 0.1) : u;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = Math.random() * Math.PI * 2;
    const shell = 0.96 + Math.random() * 0.04;
    return {
      x: ring * Math.cos(angle) * shell,
      y: y * shell,
      z: ring * Math.sin(angle) * shell,
      size: Math.random() < 0.08 ? 1.6 : 0.85,
      alpha: 0.45 + Math.random() * 0.55,
    };
  });

  // As the sphere of the home page (reference picture images/kugel-referenz.png): fine points
  // evenly over a thin shell, two small bright caps at the poles, sized with the sphere.
  const pictureDot = 3.2 / 127; // the same as the home page's sphere
  points = Array.from({ length: 700 }, () => {
    const u = Math.random() * 2 - 1;
    const y = Math.sign(u) * (Math.random() < 0.06 ? 1 - Math.random() ** 2 * 0.08 : Math.random() < 0.1 ? Math.random() : Math.random() ** (1 / 2.3)); // dense towards the poles, as in the picture
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const angle = Math.random() * Math.PI * 2;
    const shell = 0.97 + Math.random() * 0.03;
    return { x: ring * Math.cos(angle) * shell, y: y * shell, z: ring * Math.sin(angle) * shell, size: Math.random() < 0.1 ? 1.7 : 1, alpha: 0.8 + 0.2 * Math.random() ** 0.8 };
  });

  let onScreen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(canvas);
  }

  let turn = Math.random() * Math.PI * 2;
  let last = 0;
  let drawn = false;
  const TILT = 0; // upright, as in the reference picture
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
    // From the reference picture: each of its points at its own brightness and one picture pixel
    // in size, in the colour of the text – unturned exactly the picture, and it keeps that look
    // as it turns.
    if (pictureDot) {
      // Exactly the home page's sphere, only smaller: the same 700 points, the same point size in
      // proportion to the sphere – a true miniature of it.
      const unit = radius * pictureDot;
      const shown = points.length;
      for (let index = 0; index < shown; index += 1) {
        const p = points[index];
        const x = p.x * cosTurn + p.z * sinTurn;
        const z = -p.x * sinTurn + p.z * cosTurn;
        context.globalAlpha = p.alpha * (0.55 + 0.45 * (z + 1) / 2);
        const side = Math.max(0.6, unit * p.size);
        context.fillRect(centre + x * radius - side / 2, centre + p.y * radius - side / 2, side, side);
      }
      context.globalAlpha = 1;
      drawn = true;
      return;
    }
    // As many points as the size allows, so a small dot stays airy.
    const shown = Math.max(260, Math.min(points.length, Math.round((size * size) / (ratio * ratio) * 0.2)));
    for (let index = 0; index < shown; index += 1) {
      const p = points[index];
      const x = p.x * cosTurn + p.z * sinTurn;
      const z0 = -p.x * sinTurn + p.z * cosTurn;
      const y = p.y * cosTilt - z0 * sinTilt;
      const z = p.y * sinTilt + z0 * cosTilt;
      const near = 0.55 + 0.45 * ((z + 1) / 2); // points in front are brighter and larger
      const dotSize = p.size * ratio * (0.8 + 0.4 * near);
      context.globalAlpha = Math.min(1, p.alpha * near * (0.7 + 0.55 * (1 - Math.abs(z))));
      context.beginPath();
      context.arc(centre + x * radius, centre + y * radius, dotSize / 2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    drawn = true;
  };
  requestAnimationFrame(draw);
})();
