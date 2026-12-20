/* maach.studio – the hero wordmark breaks apart into light points where the mouse touches it,
   like the sphere of the full stop, and pulls itself together again once the mouse moves on.
   How: while the effect runs, the letters are drawn on a canvas (identical copy of the text).
   Around the mouse single small cells of the letters come loose – the closer to the mouse,
   the more – and scatter as fine points around their own place (the letter shape stays
   readable as a cloud of light); when they return, the cell is filled again. No soft mask, so the letters stay crisp white with no grey haze.
   Desktop with a fine pointer only; off for "reduce motion" and while the wordmark morphs
   into the nav logo. */
(() => {
  const wordmark = document.querySelector('.hero-wordmark');
  if (!wordmark) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const lines = [...wordmark.querySelectorAll('.hero-wordmark__line')];
  if (!lines.length) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-wordmark__dissolve';
  canvas.setAttribute('aria-hidden', 'true');
  wordmark.append(canvas);
  const context = canvas.getContext('2d');

  // A soft round light point (like the dust of the favicon sphere) – used both to draw the
  // loose points and, as an eraser, to open soft round holes instead of hard square ones.
  const softDot = (() => {
    const size = 16;
    const dot = document.createElement('canvas');
    dot.width = size;
    dot.height = size;
    const g = dot.getContext('2d');
    const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    return dot;
  })();

  const STEP = 1.5;    // size of a loose cell, in px – finer than the points of the sphere
  // Reach of the mouse: the dissolved spot is about as big as the sphere of the full stop
  // (measured in build(); 46 px until then).
  let RADIUS = 70;
  let points = [];     // one per cell of the letters
  const BUCKET = 24;   // size of a spatial bucket, in px
  let buckets = [];
  let columns = 1;
  let loose = [];      // the cells that are currently loose
  let shownBox = null; // area of the canvas drawn in the previous frame
  let letters = null;  // the letters, pre-rendered at screen resolution
  let ratio = 1;
  let width = 0;
  let height = 0;

  const mouse = { x: -9999, y: -9999, inside: false };
  let reach = 0;       // eases in and out, 0 … 1
  let running = false;
  let swapped = false; // real letters hidden, canvas copy shown

  const active = () =>
    wordmark.classList.contains('is-entered') &&
    !wordmark.classList.contains('is-morphing') &&
    !wordmark.classList.contains('is-docked');

  const showCopy = (on) => {
    if (swapped === on) return;
    swapped = on;
    if (on) {
      // Full copy of the letters first; afterwards only changed areas are redrawn.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(letters, 0, 0);
    }
    lines.forEach((line) => {
      if (on) line.style.setProperty('color', 'transparent', 'important');
      else line.style.removeProperty('color');
    });
    if (!on) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  /* Draw every character at its real position: once for the visible copy, and sample its cells.
     The sampling (about 100 000 cells) runs in small slices while the browser is idle – done in
     one go it held the page for up to half a second right after the intro. The new copy takes
     over only when it is complete; until then the previous one (if any) keeps working. */
  let buildToken = 0;
  const schedule = window.requestIdleCallback
    ? (task) => window.requestIdleCallback(task, { timeout: 400 })
    : (task) => setTimeout(task, 16);
  const SLICE = 6; // ms of work per slice

  const build = () => {
    const token = ++buildToken;
    const host = wordmark.getBoundingClientRect();
    const nextRatio = Math.min(2, window.devicePixelRatio || 1);
    const nextWidth = Math.ceil(host.width);
    const nextHeight = Math.ceil(host.height);

    const sheet = document.createElement('canvas');
    sheet.width = Math.round(nextWidth * nextRatio);
    sheet.height = Math.round(nextHeight * nextRatio);
    const ink = sheet.getContext('2d', { willReadFrequently: true });
    ink.scale(nextRatio, nextRatio);
    ink.fillStyle = '#fff';
    ink.textBaseline = 'alphabetic';

    lines.forEach((line) => {
      const node = line.firstChild;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      const style = getComputedStyle(line);
      ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const ascent = ink.measureText('H').fontBoundingBoxAscent;
      [...node.textContent].forEach((character, index) => {
        if (!character.trim()) return;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const box = range.getBoundingClientRect();
        ink.fillText(character, box.left - host.left, box.top - host.top + ascent);
      });
    });

    const stride = sheet.width;
    // Spatial buckets, so each frame only looks at the cells near the mouse.
    const nextColumns = Math.ceil(nextWidth / BUCKET);
    const nextBuckets = Array.from({ length: nextColumns * Math.ceil(nextHeight / BUCKET) }, () => []);
    const nextPoints = [];
    const BAND = STEP * 16; // rows of cells read from the canvas at once
    let y = STEP / 2;

    const slice = (deadline) => {
      if (token !== buildToken) return; // a newer build has started
      const budget = deadline && deadline.timeRemaining ? Math.min(SLICE, Math.max(2, deadline.timeRemaining())) : SLICE;
      const until = performance.now() + budget;
      while (y < nextHeight && performance.now() < until) {
        const bandEnd = Math.min(nextHeight, y + BAND);
        const top = Math.round(y * nextRatio);
        const bottom = Math.min(sheet.height, Math.round(bandEnd * nextRatio) + 1);
        const data = ink.getImageData(0, top, stride, Math.max(1, bottom - top)).data;
        for (; y < bandEnd; y += STEP) {
          // Clamped to the image (rounding can land one row past its edge – a pixel that does not
          // exist must not count as "letter", or a row of points appears along the bottom edge).
          const row = (Math.min(bottom - 1, Math.round(y * nextRatio)) - top) * stride;
          for (let x = STEP / 2; x < nextWidth; x += STEP) {
            if (!(data[(row + Math.min(stride - 1, Math.round(x * nextRatio))) * 4 + 3] >= 128)) continue;
            const p = {
              hx: x, hy: y, x, y, vx: 0, vy: 0,
              loose: false,
              threshold: 0.05 + Math.random() ** 1.6 * 0.8, // how close the mouse must come to free it (most cells come loose inside)
              // Fine light dust like the reference: tiny points, mostly soft, a few bright ones.
              a: Math.random() < 0.15 ? 1 : 0.3 + Math.random() * 0.5,
              size: 0.35 + Math.random() * 0.45,
              keep: Math.random(), // near the mouse only the points with a high value stay visible
              f: 0,
              seed: Math.random() * Math.PI * 2,
              // Each point scatters around its own place in its own direction (no hole at the mouse).
              angle: Math.random() * Math.PI * 2,
              spread: 1.5 + Math.random() * 8,
            };
            nextPoints.push(p);
            nextBuckets[Math.floor(y / BUCKET) * nextColumns + Math.floor(x / BUCKET)].push(p);
          }
        }
      }
      if (y < nextHeight) {
        schedule(slice);
        return;
      }
      // Complete: the new copy takes over in one step.
      showCopy(false);
      ratio = nextRatio;
      width = nextWidth;
      height = nextHeight;
      canvas.width = sheet.width;
      canvas.height = sheet.height;
      letters = sheet;
      points = nextPoints;
      buckets = nextBuckets;
      columns = nextColumns;
      const dot = wordmark.querySelector('.hero-wordmark__o canvas');
      if (dot) RADIUS = Math.max(36, dot.getBoundingClientRect().width * 0.9 * 0.95);
      loose = [];
      shownBox = null;
    };
    schedule(slice);
  };

  const influence = (p, r) => {
    const dx = p.hx - mouse.x;
    const dy = p.hy - mouse.y;
    const distance = Math.hypot(dx, dy);
    if (r <= 1 || distance >= r) return 0;
    const u = 1 - distance / r;
    return u * u * (3 - 2 * u);
  };

  const frame = (now) => {
    const wanted = mouse.inside && active() ? 1 : 0;
    reach += (wanted - reach) * (wanted ? 0.2 : 0.07);
    if (Math.abs(wanted - reach) < 0.002) reach = wanted;
    const r = RADIUS * reach;
    const t = now / 1000;

    // 1. Cells near the mouse may come loose (only the buckets around the mouse are checked).
    if (r > 1) {
      const fromX = Math.max(0, Math.floor((mouse.x - r) / BUCKET));
      const toX = Math.min(columns - 1, Math.floor((mouse.x + r) / BUCKET));
      const fromY = Math.max(0, Math.floor((mouse.y - r) / BUCKET));
      const toY = Math.min(buckets.length / columns - 1, Math.floor((mouse.y + r) / BUCKET));
      for (let by = fromY; by <= toY; by += 1) {
        for (let bx = fromX; bx <= toX; bx += 1) {
          for (const p of buckets[by * columns + bx]) {
            if (p.loose) continue;
            if (influence(p, r) > p.threshold) {
              p.loose = true;
              loose.push(p);
            }
          }
        }
      }
    }

    // 2. Loose cells scatter as light points around their own place and drift home again.
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const still = [];
    for (const p of loose) {
      const dx = p.hx - mouse.x;
      const dy = p.hy - mouse.y;
      const distance = Math.hypot(dx, dy);
      const f = influence(p, r);
      p.f = f;
      // A cloud of light points in the shape of the letter (no empty hole): each point scatters
      // a little around its own place and shimmers, drifting only slightly away from the mouse.
      const pull = Math.max(0, f - p.threshold * 0.5);
      const away = distance > 0.001 ? 1 / distance : 0;
      const drift = 6 * pull;
      const wobble = p.angle + Math.sin(t * 1.4 + p.seed) * 0.8;
      const tx = p.hx + Math.cos(wobble) * p.spread * pull + dx * away * drift;
      const ty = p.hy + Math.sin(wobble) * p.spread * pull + dy * away * drift;
      p.vx = (p.vx + (tx - p.x) * 0.12) * 0.8;
      p.vy = (p.vy + (ty - p.y) * 0.12) * 0.8;
      p.x += p.vx;
      p.y += p.vy;
      // Back home and at rest: the cell is part of the letter again.
      if (f <= p.threshold && Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy) < 0.4 && Math.abs(p.vx) + Math.abs(p.vy) < 0.05) {
        p.loose = false;
        p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0; p.f = 0;
      } else {
        still.push(p);
      }
      minX = Math.min(minX, p.hx, p.x);
      minY = Math.min(minY, p.hy, p.y);
      maxX = Math.max(maxX, p.hx, p.x);
      maxY = Math.max(maxY, p.hy, p.y);
    }
    loose = still;

    const busy = reach > 0 || loose.length > 0;
    if (busy) {
      showCopy(true);
      // 3. Redraw only the area that changed (this frame's cells plus last frame's area).
      const pad = 4;
      let box = Number.isFinite(minX)
        ? { x0: minX - pad, y0: minY - pad, x1: maxX + pad, y1: maxY + pad }
        : null;
      const area = box && shownBox
        ? { x0: Math.min(box.x0, shownBox.x0), y0: Math.min(box.y0, shownBox.y0), x1: Math.max(box.x1, shownBox.x1), y1: Math.max(box.y1, shownBox.y1) }
        : box || shownBox;
      shownBox = box;
      if (area) {
        const sx = Math.max(0, Math.floor(area.x0 * ratio));
        const sy = Math.max(0, Math.floor(area.y0 * ratio));
        const sw = Math.min(canvas.width, Math.ceil(area.x1 * ratio)) - sx;
        const sh = Math.min(canvas.height, Math.ceil(area.y1 * ratio)) - sy;
        if (sw > 0 && sh > 0) {
          context.setTransform(1, 0, 0, 1, 0, 0);
          context.clearRect(sx, sy, sw, sh);
          context.drawImage(letters, sx, sy, sw, sh, sx, sy, sw, sh);
          context.save();
          context.beginPath();
          context.rect(sx, sy, sw, sh);
          context.clip();
          context.setTransform(ratio, 0, 0, ratio, 0, 0);
          // Soft round holes where cells came loose (no hard pixel squares) …
          context.globalCompositeOperation = 'destination-out';
          const hole = STEP * 2.4;
          for (const p of loose) context.drawImage(softDot, p.hx - hole / 2, p.hy - hole / 2, hole, hole);
          // … and the loose cells as soft light dust, fewer and fainter towards the mouse.
          context.globalCompositeOperation = 'lighter';
          for (const p of loose) {
            if (p.keep < p.f * 0.88) continue;
            context.globalAlpha = p.a * (1 - p.f * 0.45);
            const d = p.size * 2.2;
            context.drawImage(softDot, p.x - d / 2, p.y - d / 2, d, d);
          }
          context.globalAlpha = 1;
          context.globalCompositeOperation = 'source-over';
          context.restore();
        }
      }
      requestAnimationFrame(frame);
    } else {
      // Everything is whole again: hand back to the real letters.
      shownBox = null;
      showCopy(false);
      running = false;
    }
  };

  const start = () => {
    if (running || !points.length || !active()) return;
    running = true;
    requestAnimationFrame(frame);
  };

  window.addEventListener('pointermove', (event) => {
    if (!points.length) return;
    const host = wordmark.getBoundingClientRect();
    const x = event.clientX - host.left;
    const y = event.clientY - host.top;
    mouse.inside = x > -RADIUS * 0.3 && y > -RADIUS * 0.3 &&
      x < host.width + RADIUS * 0.3 && y < host.height + RADIUS * 0.3;
    // Outside the wordmark the last spot is kept, so the letters close up where they opened.
    if (mouse.inside) {
      mouse.x = x;
      mouse.y = y;
      start();
    }
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.inside = false; });
  window.addEventListener('scroll', () => {
    if (active()) {
      if (stale) later(250);
      return;
    }
    // The morph moves the real letters: drop the copy at once.
    mouse.inside = false;
    reach = 0;
    points.forEach((p) => { p.loose = false; p.x = p.hx; p.y = p.hy; p.vx = 0; p.vy = 0; p.f = 0; });
    loose = [];
    shownBox = null;
    showCopy(false);
  }, { passive: true });

  // (Re)sample once the wordmark stands, and after layout changes.
  // Only where the letters stand in the hero: while the scroll morph has moved them onto the
  // nav logo, the copy would be sampled in the wrong place – it is built once they are back.
  let stale = false;
  const rebuild = () => {
    if (!wordmark.classList.contains('is-entered')) return;
    if (!active()) { stale = true; return; }
    stale = false;
    build();
  };
  // One timer for both: the entrance ends with a resize event, so sampling twice right after
  // it (each a noticeable pause) is avoided.
  let resizeTimer;
  const later = (delay) => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(rebuild, delay);
  };
  window.addEventListener('maach:wordmark-entered', () => later(400));
  window.addEventListener('resize', () => later(400));
  (document.fonts?.ready || Promise.resolve()).then(() => setTimeout(rebuild, 600));
})();
