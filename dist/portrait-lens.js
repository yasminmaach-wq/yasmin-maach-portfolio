/* maach.studio – about portrait: the cursor paints the colour photo into the picture of light points.
   Wherever the cursor has been, the colour photo stays (soft brush strokes, kept until the page is
   reloaded); around it stays the picture of light points. It is the same picture (same size and
   crop), so both lie exactly on top of each other. The colour photo loads on the first touch only.
   With a mouse it paints as the cursor moves; on phones and tablets the finger paints (a tap or a
   sideways stroke – an up/down swipe still scrolls the page). */
(() => {
  const picture = document.querySelector('.about-hero .portrait-freelancer-frau img[data-lens]');
  if (!picture) return;

  const host = picture.offsetParent || picture.parentElement; // the portrait link (DE) or frame (EN)
  host.classList.add('has-portrait-lens');

  const RADIUS = 44; // px – the brush (the visible disc around the cursor)

  const colour = new Image();
  colour.decoding = 'async';
  const paint = document.createElement('canvas'); // what is shown: the colour photo through the mask
  paint.className = 'portrait-lens-colour';
  paint.setAttribute('aria-hidden', 'true');
  const ring = document.createElement('span'); // marks the brush
  ring.className = 'portrait-lens-ring';
  ring.setAttribute('aria-hidden', 'true');
  host.append(paint, ring);
  const view = paint.getContext('2d');
  const mask = document.createElement('canvas'); // where the cursor has been (alpha)
  const brush = mask.getContext('2d');

  let width = 0;
  let height = 0;
  let ratio = 1;
  let dirty = false;
  let last = null;

  // The paint layer covers exactly the picture inside the host; strokes so far are kept on resize.
  const place = () => {
    const w = picture.offsetWidth;
    const h = picture.offsetHeight;
    const r = Math.min(2, window.devicePixelRatio || 1);
    paint.style.left = `${picture.offsetLeft}px`;
    paint.style.top = `${picture.offsetTop}px`;
    paint.style.width = `${w}px`;
    paint.style.height = `${h}px`;
    if (w === width && h === height && r === ratio) return;
    let old = null;
    if (mask.width && mask.height) {
      old = document.createElement('canvas');
      old.width = mask.width;
      old.height = mask.height;
      old.getContext('2d').drawImage(mask, 0, 0);
    }
    width = w;
    height = h;
    ratio = r;
    paint.width = mask.width = Math.max(1, Math.round(w * r));
    paint.height = mask.height = Math.max(1, Math.round(h * r));
    if (old) brush.drawImage(old, 0, 0, mask.width, mask.height);
    dirty = true;
    render();
  };

  // One soft dab: full colour in the middle, melting into the point picture towards its rim.
  const dab = (x, y) => {
    const r = RADIUS * ratio;
    const g = brush.createRadialGradient(x * ratio, y * ratio, 0, x * ratio, y * ratio, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.9)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.4)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    brush.fillStyle = g;
    brush.beginPath();
    brush.arc(x * ratio, y * ratio, r, 0, Math.PI * 2);
    brush.fill();
  };

  // A stroke from the last position to the new one, so fast moves leave no gaps.
  const stroke = (x, y) => {
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      const steps = Math.ceil(Math.hypot(dx, dy) / (RADIUS * 0.3));
      for (let i = 1; i <= steps; i += 1) dab(last.x + (dx * i) / steps, last.y + (dy * i) / steps);
    } else {
      dab(x, y);
    }
    last = { x, y };
    dirty = true;
    requestAnimationFrame(render);
  };

  function render() {
    if (!dirty || !colour.complete || !colour.naturalWidth) return;
    dirty = false;
    view.globalCompositeOperation = 'source-over';
    view.clearRect(0, 0, paint.width, paint.height);
    view.drawImage(mask, 0, 0);
    view.globalCompositeOperation = 'source-in';
    view.drawImage(colour, 0, 0, paint.width, paint.height);
    view.globalCompositeOperation = 'source-over';
  }
  colour.addEventListener('load', () => { dirty = true; render(); });

  const point = (event) => {
    const box = picture.getBoundingClientRect();
    const p = { x: event.clientX - box.left, y: event.clientY - box.top };
    ring.style.transform = `translate(${(picture.offsetLeft + p.x).toFixed(1)}px, ${(picture.offsetTop + p.y).toFixed(1)}px)`;
    return p;
  };

  // While the picture still forms out of its particles (portrait-form.js), the cursor waits.
  const on = (event) => {
    if (document.documentElement.classList.contains('portrait-forming')) return;
    if (!colour.src) colour.src = picture.dataset.lens;
    place();
    last = null;
    const p = point(event);
    stroke(p.x, p.y);
    host.classList.add('is-lens', 'has-paint');
  };
  // Mouse: paints while the cursor is over the picture.
  host.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') on(event); });
  host.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' && !touching) return;
    if (!host.classList.contains('is-lens') && event.pointerType === 'mouse') return on(event);
    const p = point(event);
    stroke(p.x, p.y);
  }, { passive: true });
  host.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    host.classList.remove('is-lens');
    last = null;
  });
  // Finger / pen: paints where it touches and along its way (until the page starts scrolling).
  let touching = false;
  let painted = 0;
  host.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return;
    touching = true;
    on(event);
    host.classList.remove('is-lens'); // no cursor to hide on a touch screen
    painted = Date.now();
  });
  const lift = () => { touching = false; last = null; };
  host.addEventListener('pointerup', lift);
  host.addEventListener('pointercancel', lift);
  // a tap on the picture paints – it does not jump to the résumé (the link stays for the keyboard)
  // (caught first, so neither the link nor the page's own scroll handlers react to it)
  host.addEventListener('click', (event) => {
    if (Date.now() - painted > 800) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener('resize', place, { passive: true });
})();
