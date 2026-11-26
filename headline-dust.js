/* maach.studio – the page headline is made of light dust, like the wordmark on the home page.
   1. Entrance: when a subpage opens, the headline condenses out of fine scattered points in
      about a second (a short echo of the home intro), then the real text takes over.
   2. Hover (fine pointer): where the mouse touches the headline, it breaks apart into soft
      light points and pulls itself together again when the mouse moves on.
   While the effect runs, the real letters are hidden (text-fill transparent – the brand dot
   keeps its colour) and an identical copy is drawn on a canvas. Off for "reduce motion". */
(() => {
  // A tiny script in <head> hides the headline until it condenses (html.dust-pending).
  const release = () => document.documentElement.classList.remove('dust-pending');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return release();
  const headline = [...document.querySelectorAll('h1')]
    .find((h) => h.offsetParent !== null && !h.closest('.visually-hidden'));
  if (!headline || headline.closest('.hero-wordmark')) return release();
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const PAD_X = 300;   // the canvas reaches beyond the headline, so points can fly in from outside
  const PAD_Y = 120;
  const STEP = 1.5;    // cell size of the letters, in px (as fine as the light dust)
  const canvas = document.createElement('canvas');
  canvas.className = 'headline-dust';
  canvas.setAttribute('aria-hidden', 'true');
  headline.classList.add('has-headline-dust');
  headline.append(canvas);
  const context = canvas.getContext('2d');

  // Soft round light points per colour (white on dark pages, dark on light ones).
  const sprites = new Map();
  const sprite = (colour) => {
    if (sprites.has(colour)) return sprites.get(colour);
    const size = 16;
    const dot = document.createElement('canvas');
    dot.width = size;
    dot.height = size;
    const g = dot.getContext('2d');
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(0.45, colour);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gradient;
    g.globalAlpha = 1;
    g.fillRect(0, 0, size, size);
    // A gradient to "transparent black" darkens light colours at the edge; mask it instead.
    g.globalCompositeOperation = 'destination-in';
    const mask = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.45, 'rgba(0,0,0,0.85)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = mask;
    g.fillRect(0, 0, size, size);
    sprites.set(colour, dot);
    return dot;
  };
  const eraser = sprite('#fff');

  let ratio = 1;
  let width = 0;
  let height = 0;
  let letters = null; // the headline, pre-rendered (canvas resolution)
  let points = [];
  let buckets = [];
  let columns = 1;
  const BUCKET = 24;
  let radius = 40;

  const hideText = (on) => {
    if (on) headline.style.setProperty('-webkit-text-fill-color', 'transparent');
    else headline.style.removeProperty('-webkit-text-fill-color');
  };

  /* Sample the headline: every character at its real position, in its own colour and font. */
  const build = () => {
    const box = headline.getBoundingClientRect();
    ratio = Math.min(2, window.devicePixelRatio || 1);
    width = Math.ceil(box.width + PAD_X * 2);
    height = Math.ceil(box.height + PAD_Y * 2);
    canvas.style.left = `${-PAD_X}px`;
    canvas.style.top = `${-PAD_Y}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const originX = box.left - PAD_X;
    const originY = box.top - PAD_Y;

    letters = document.createElement('canvas');
    letters.width = canvas.width;
    letters.height = canvas.height;
    const ink = letters.getContext('2d', { willReadFrequently: true });
    ink.scale(ratio, ratio);
    ink.textBaseline = 'alphabetic';

    const colours = [];
    const walker = document.createTreeWalker(headline, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || parent.closest('.visually-hidden, .brand-dot') || !node.textContent.trim()) continue;
      const style = getComputedStyle(parent);
      ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ink.fillStyle = style.color;
      const ascent = ink.measureText('H').fontBoundingBoxAscent;
      const upper = style.textTransform === 'uppercase';
      [...node.textContent].forEach((character, index) => {
        if (!character.trim()) return;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) return;
        ink.fillText(upper ? character.toUpperCase() : character, r.left - originX, r.top - originY + ascent);
      });
      if (!colours.includes(style.color)) colours.push(style.color);
    }
    radius = Math.max(28, parseFloat(getComputedStyle(headline).fontSize) * 0.55);

    // Cells of the letters, each remembering the colour it was drawn in.
    const data = ink.getImageData(0, 0, letters.width, letters.height).data;
    const stride = letters.width;
    points = [];
    for (let y = STEP / 2; y < height; y += STEP) {
      for (let x = STEP / 2; x < width; x += STEP) {
        // Clamped to the image: rounding can land one pixel row past its edge, and a pixel that
        // does not exist used to count as "letter" – a row of points along the bottom edge.
        const py = Math.min(letters.height - 1, Math.round(y * ratio));
        const px = Math.min(stride - 1, Math.round(x * ratio));
        const i = (py * stride + px) * 4;
        if (!(data[i + 3] >= 128)) continue;
        const colour = `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`;
        const angle = Math.random() * Math.PI * 2;
        const distance = 40 + Math.random() ** 0.7 * 180;
        points.push({
          hx: x, hy: y, x, y, vx: 0, vy: 0,
          colour,
          // Entrance: where it comes from, and when (a soft wave from left to right).
          // (start points stay inside the canvas, so no hard edge shows)
          sx: x + Math.cos(angle) * distance * 1.2,
          sy: y + Math.sin(angle) * distance * 0.45,
          delay: (x / width) * 260 + Math.random() * 220,
          // Hover dust (as on the home page).
          loose: false,
          threshold: 0.05 + Math.random() ** 1.6 * 0.8,
          a: Math.random() < 0.15 ? 1 : 0.35 + Math.random() * 0.5,
          size: 0.35 + Math.random() * 0.45,
          keep: Math.random(),
          f: 0,
          seed: Math.random() * Math.PI * 2,
          spin: Math.random() * Math.PI * 2,
          spread: 1.5 + Math.random() * 8,
        });
      }
    }
    columns = Math.ceil(width / BUCKET);
    buckets = Array.from({ length: columns * Math.ceil(height / BUCKET) }, () => []);
    points.forEach((p) => buckets[Math.floor(p.hy / BUCKET) * columns + Math.floor(p.hx / BUCKET)].push(p));
  };

  const dot = headline.querySelector('.brand-dot');

  // The brand dot flies in out of the depth after the letters, as on the home page
  // (big and turned at first, then it settles as the full stop).
  const flyInDot = () => {
    if (!dot || !dot.animate) return;
    const lift = -(dot.offsetWidth || 20) * 0.75;
    const spring = 'cubic-bezier(0.18, 1.3, 0.32, 1)';
    const soft = 'cubic-bezier(0.22, 1, 0.36, 1)';
    const motion = dot.animate(
      [{ scale: '3.4', rotate: '-220deg', translate: `0 ${lift}px` }, { scale: '1', rotate: '0deg', translate: '0 0' }],
      { duration: 1200, easing: spring, fill: 'both' },
    );
    const light = dot.animate(
      [{ opacity: 0, filter: 'blur(16px)' }, { opacity: 1, filter: 'blur(0px)' }],
      { duration: 700, easing: soft, fill: 'both' },
    );
    dot.style.removeProperty('opacity');
    Promise.all([motion.finished, light.finished]).then(() => {
      motion.cancel();
      light.cancel();
    });
  };

  /* 1. Entrance: the points condense into the headline. */
  const ENTRANCE = 900;
  const entrance = () => new Promise((resolve) => {
    hideText(true);
    if (dot) dot.style.opacity = '0';
    release();
    const begin = performance.now();
    const easeOut = (t) => 1 - (1 - t) ** 3;
    let dotFlying = false;
    const frame = (now) => {
      const elapsed = now - begin;
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      let current = null;
      for (let i = 0; i < points.length; i += 2) { // every second cell is plenty while moving
        const p = points[i];
        const t = Math.min(1, Math.max(0, (elapsed - p.delay) / (ENTRANCE - 300)));
        if (t <= 0) continue;
        const e = easeOut(t);
        if (p.colour !== current) {
          current = p.colour;
          context.fillStyle = p.colour;
        }
        // Far away the points are faint; they brighten as they arrive.
        context.globalAlpha = Math.min(1, t * 1.6) * (0.15 + 0.85 * e * e);
        const s = 1.2 + (1 - e) * 0.6;
        context.fillRect(p.sx + (p.hx - p.sx) * e - s / 2, p.sy + (p.hy - p.sy) * e - s / 2, s, s);
      }
      // The crisp letters fade in as the dust arrives.
      const crisp = Math.min(1, Math.max(0, (elapsed - (ENTRANCE - 260)) / 260));
      if (crisp > 0) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.globalAlpha = crisp;
        context.drawImage(letters, 0, 0);
      }
      context.globalAlpha = 1;
      // The dot flies in as the letters settle.
      if (!dotFlying && elapsed >= ENTRANCE - 350) {
        dotFlying = true;
        flyInDot();
      }
      if (elapsed < ENTRANCE + 40) {
        requestAnimationFrame(frame);
      } else {
        hideText(false);
        if (!dotFlying) flyInDot();
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });

  /* 2. Hover: the letters break apart into soft light points around the mouse. */
  const mouse = { x: -9999, y: -9999, inside: false };
  let reach = 0;
  let loose = [];
  let running = false;
  let ready = false;
  let swapped = false;

  const showCopy = (on) => {
    if (swapped === on) return;
    swapped = on;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (on) context.drawImage(letters, 0, 0);
    hideText(on);
  };

  const influence = (p, r) => {
    const distance = Math.hypot(p.hx - mouse.x, p.hy - mouse.y);
    if (r <= 1 || distance >= r) return 0;
    const u = 1 - distance / r;
    return u * u * (3 - 2 * u);
  };

  const hoverFrame = (now) => {
    const wanted = mouse.inside ? 1 : 0;
    reach += (wanted - reach) * (wanted ? 0.2 : 0.07);
    if (Math.abs(wanted - reach) < 0.002) reach = wanted;
    const r = radius * reach;
    const t = now / 1000;

    if (r > 1) {
      const fromX = Math.max(0, Math.floor((mouse.x - r) / BUCKET));
      const toX = Math.min(columns - 1, Math.floor((mouse.x + r) / BUCKET));
      const fromY = Math.max(0, Math.floor((mouse.y - r) / BUCKET));
      const toY = Math.min(buckets.length / columns - 1, Math.floor((mouse.y + r) / BUCKET));
      for (let by = fromY; by <= toY; by += 1) {
        for (let bx = fromX; bx <= toX; bx += 1) {
          for (const p of buckets[by * columns + bx]) {
            if (!p.loose && influence(p, r) > p.threshold) {
              p.loose = true;
              loose.push(p);
            }
          }
        }
      }
    }

    const still = [];
    for (const p of loose) {
      const dx = p.hx - mouse.x;
      const dy = p.hy - mouse.y;
      const distance = Math.hypot(dx, dy);
      const f = influence(p, r);
      p.f = f;
      const pull = Math.max(0, f - p.threshold * 0.5);
      const away = distance > 0.001 ? 1 / distance : 0;
      const wobble = p.spin + Math.sin(t * 1.4 + p.seed) * 0.8;
      const tx = p.hx + Math.cos(wobble) * p.spread * pull + dx * away * 6 * pull;
      const ty = p.hy + Math.sin(wobble) * p.spread * pull + dy * away * 6 * pull;
      p.vx = (p.vx + (tx - p.x) * 0.12) * 0.8;
      p.vy = (p.vy + (ty - p.y) * 0.12) * 0.8;
      p.x += p.vx;
      p.y += p.vy;
      if (f <= p.threshold && Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy) < 0.4 && Math.abs(p.vx) + Math.abs(p.vy) < 0.05) {
        p.loose = false;
        p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0; p.f = 0;
      } else {
        still.push(p);
      }
    }
    loose = still;

    if (reach > 0 || loose.length) {
      showCopy(true);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(letters, 0, 0);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.globalCompositeOperation = 'destination-out';
      const hole = STEP * 2.4;
      for (const p of loose) context.drawImage(eraser, p.hx - hole / 2, p.hy - hole / 2, hole, hole);
      context.globalCompositeOperation = 'source-over';
      for (const p of loose) {
        if (p.keep < p.f * 0.88) continue;
        context.globalAlpha = p.a * (1 - p.f * 0.45);
        const d = p.size * 2.2;
        context.drawImage(sprite(p.colour), p.x - d / 2, p.y - d / 2, d, d);
      }
      context.globalAlpha = 1;
      requestAnimationFrame(hoverFrame);
    } else {
      showCopy(false);
      running = false;
    }
  };

  const start = () => {
    if (running || !ready) return;
    running = true;
    requestAnimationFrame(hoverFrame);
  };

  if (hover) {
    window.addEventListener('pointermove', (event) => {
      if (!ready) return;
      const box = canvas.getBoundingClientRect();
      const x = event.clientX - box.left;
      const y = event.clientY - box.top;
      const head = headline.getBoundingClientRect();
      mouse.inside = event.clientX > head.left - 10 && event.clientX < head.right + 10 &&
        event.clientY > head.top - 10 && event.clientY < head.bottom + 10;
      if (mouse.inside) {
        mouse.x = x;
        mouse.y = y;
        start();
      }
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { mouse.inside = false; });
  }

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!ready) return;
      loose.forEach((p) => { p.loose = false; });
      loose = [];
      showCopy(false);
      build();
    }, 300);
  });

  // Start once the fonts are there.
  (document.fonts?.ready || Promise.resolve()).then(() => {
    build();
    entrance().then(() => { ready = true; });
  });
})();
