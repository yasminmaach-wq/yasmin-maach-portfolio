/* maach.studio – sending the contact form, "auf den Punkt gebracht".
   1. On "send": a full-screen tunnel of light points (rings of dots leading into a dark opening
      and streaming towards the viewer) runs while the message is on its way.
   2. Delivered: the tunnel collapses into one point in the middle of the black screen – a small
      turning sphere – and below it, centred on the page, the thank-you appears
      ("Danke. Wir bringen's auf den Punkt."). "Zurück auf die Website" leads to the start page; Esc closes it.
   3. If sending fails, the tunnel simply fades out and the error message shows.
   contact-form.js drives this via window.maachSendTunnel and window.maachThanks.
   With "reduce motion" there is no tunnel; the thank-you view appears at once. */
(() => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A small sphere of light points (like the brand full stop), drawn on a square canvas.
  const sphere = (canvas, colour) => {
    const context = canvas.getContext('2d');
    const points = Array.from({ length: 520 }, () => {
      const u = Math.random() * 2 - 1;
      const y = Math.sign(u) * Math.abs(u) ** 0.6;
      const ring = Math.sqrt(1 - y * y);
      const angle = Math.random() * Math.PI * 2;
      const shell = 0.9 + Math.random() * 0.1;
      return { x: ring * Math.cos(angle) * shell, y: y * shell, z: ring * Math.sin(angle) * shell, a: 0.45 + Math.random() * 0.55, s: Math.random() < 0.12 ? 1.8 : 1 };
    });
    let turn = 0;
    let last = 0;
    let stopped = false;
    const draw = (now) => {
      if (stopped) return;
      requestAnimationFrame(draw);
      if (last && now - last < 30) return;
      if (!still && last) turn += Math.min(100, now - last) * 0.00028;
      last = now;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const size = Math.round(canvas.clientWidth * ratio);
      if (!size) return;
      if (canvas.width !== size) {
        canvas.width = size;
        canvas.height = size;
      }
      context.clearRect(0, 0, size, size);
      context.fillStyle = colour;
      const r = size * 0.45;
      const c = size / 2;
      for (const p of points) {
        const x = p.x * Math.cos(turn) + p.z * Math.sin(turn);
        const z0 = -p.x * Math.sin(turn) + p.z * Math.cos(turn);
        const y = p.y * Math.cos(0.25) - z0 * Math.sin(0.25);
        const z = p.y * Math.sin(0.25) + z0 * Math.cos(0.25);
        const near = 0.55 + 0.45 * ((z + 1) / 2);
        const s = p.s * ratio * (0.8 + 0.4 * near);
        context.globalAlpha = p.a * near;
        context.fillRect(c + x * r - s / 2, c + y * r - s / 2, s, s);
      }
      context.globalAlpha = 1;
    };
    requestAnimationFrame(draw);
    return () => { stopped = true; };
  };

  /* 1. The tunnel of light points while sending. */
  window.maachSendTunnel = {
    start() {
      if (still) return { stop: () => Promise.resolve(), collapse: () => Promise.resolve(), remove: () => {} };
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const canvas = document.createElement('canvas');
      canvas.className = 'send-tunnel';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      document.body.append(canvas);
      const context = canvas.getContext('2d');
      context.scale(ratio, ratio);

      // Rings of dots along a bent tube: the far end is a big dark opening on the left, the near
      // rings sweep out to the right – as if looking down a curved tunnel of light points.
      const RINGS = 24;
      const DOTS = 40;
      const NEAR = 0.32;
      const FAR = 3.1; // the last ring frames the dark opening
      const focal = Math.min(width, height) * 0.62;
      const rings = Array.from({ length: RINGS }, (_, i) => ({ z: NEAR + ((FAR - NEAR) * i) / RINGS }));
      const MIN = 1500; // the tunnel stays at least this long, so the moment can be seen
      const begin = performance.now();
      let mode = 'run';   // run → fade (back to the page) or collapse (into the point)
      let modeFrom = 0;
      let target = { x: width / 2, y: height / 2 };
      let onNear = null; // called once the dots are close to the point (the thank-you comes in)
      const COLLAPSE = 1100;
      let last = begin;
      let finished = null;
      let removed = false;

      const frame = (now) => {
        if (removed) return;
        const dt = Math.min(60, now - last);
        last = now;
        const elapsed = now - begin;
        const since = now - modeFrom;
        const fadeIn = Math.min(1, elapsed / 320);
        const back = mode === 'fade' ? Math.max(0, 1 - since / 600) : 1;          // whole layer
        const gather = mode === 'collapse' ? Math.min(1, since / COLLAPSE) : 0;   // dots → point
        const g = gather * gather * (3 - 2 * gather);
        if (onNear && gather > 0.45) {
          const call = onNear;
          onNear = null;
          call();
        }
        context.clearRect(0, 0, width, height);
        context.globalAlpha = fadeIn * back;
        context.fillStyle = '#0c0c0c';
        if (mode === 'collapse') context.fillStyle = `rgb(${12 - 12 * g},${12 - 12 * g},${12 - 12 * g})`; // ends pure black
        context.fillRect(0, 0, width, height);
        const t = elapsed / 1000;
        const ox = width * (0.3 + Math.sin(t * 0.4) * 0.025);
        const oy = height * (0.57 + Math.cos(t * 0.33) * 0.02);
        context.fillStyle = '#fff';
        for (const ring of rings) {
          ring.z -= dt * 0.00062 * (1 + g * 2); // streaming towards the viewer (faster as it collapses)
          if (ring.z < NEAR) ring.z += FAR - NEAR;
          const z = ring.z;
          const scale = focal / z;
          const near = 1 - (z - NEAR) / (FAR - NEAR);
          const swing = near * near;
          const cx = ox + swing * width * 0.55;
          const cy = oy - swing * height * 0.2;
          const fade = Math.min(1, (FAR - z) / 0.3) * Math.min(1, (z - NEAR) / 0.15);
          const size = Math.max(1.2, Math.min(5, scale * 0.0085)) * (1 - g * 0.6);
          const turn = z * 0.9 + t * 0.15;
          // The dots stay bright until they reach the point, then melt into the sphere.
          context.globalAlpha = fadeIn * back * fade * 0.92 * (1 - g * g * 0.92);
          // One path per ring (all its dots share size and brightness) – much lighter to draw.
          context.beginPath();
          const radius = size / 2;
          for (let d = 0; d < DOTS; d += 1) {
            const angle = (d / DOTS) * Math.PI * 2 + turn;
            let x = cx + Math.cos(angle) * scale;
            let y = cy + Math.sin(angle) * scale;
            if (g > 0) {
              // Pulled into the point in the middle of the screen.
              x += (target.x - x) * g;
              y += (target.y - y) * g;
            }
            if (x < -10 || y < -10 || x > width + 10 || y > height + 10) continue;
            context.moveTo(x + radius, y);
            context.arc(x, y, radius, 0, Math.PI * 2);
          }
          context.fill();
        }
        context.globalAlpha = 1;
        if (mode === 'fade' && since >= 600) {
          canvas.remove();
          removed = true;
          finished?.();
          return;
        }
        if (mode === 'collapse' && since >= COLLAPSE && finished) {
          const done = finished;
          finished = null;
          done(); // the screen is black now; the caller shows the thank-you and removes the layer
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);

      const after = (fn) => new Promise((resolve) => {
        const wait = Math.max(0, MIN - (performance.now() - begin));
        window.setTimeout(() => { finished = resolve; fn(); modeFrom = performance.now(); }, wait);
      });
      return {
        // Back to the page (e.g. when sending failed).
        stop: () => after(() => { mode = 'fade'; }),
        // Into the point at `point` (viewport coordinates); `near` runs half-way, so the thank-you
        // can already come in while the dots arrive. The layer stays black.
        collapse: (point, near) => after(() => { if (point) target = point; onNear = near || null; mode = 'collapse'; }),
        remove: () => { removed = true; canvas.remove(); },
      };
    },
  };

  /* 2. The thank-you view, centred on a black screen. */
  window.maachThanks = (form, texts) => {
    const overlay = document.createElement('div');
    overlay.className = 'send-thanks';
    overlay.innerHTML =
      '<div class="form-thanks" role="status">' +
      '<canvas aria-hidden="true"></canvas>' +
      `<p class="form-thanks-title">${texts.title}</p>` +
      `<p class="form-thanks-detail">${texts.detail}</p>` +
      `<button type="button">${texts.again}</button>` +
      '</div>';
    overlay.style.visibility = 'hidden'; // laid out (for the point) but not shown yet
    let revealed = false;
    document.body.append(overlay);
    const panel = overlay.firstElementChild;
    const items = [...panel.children];
    const dot = panel.querySelector('canvas');
    let stopSphere = null;

    const close = () => {
      document.removeEventListener('keydown', onKey);
      stopSphere?.();
      const end = () => {
        overlay.remove();
        window.maachLenis?.start?.();
        form.querySelector('input:not([type="hidden"]), textarea')?.focus();
      };
      if (still || !overlay.animate) end();
      else overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-in' }).finished.then(end);
    };
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    // the button leads back to the website (the start page); Esc still just closes the view
    panel.querySelector('button').addEventListener('click', () => {
      if (texts.home) window.location.href = texts.home;
      else close();
    });

    return {
      // Where the point of the thank-you view sits (the tunnel collapses into it).
      point: () => {
        const r = dot.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      },
      reveal: () => {
        if (revealed) return;
        revealed = true;
        overlay.style.removeProperty('visibility');
        window.maachLenis?.stop?.();
        document.addEventListener('keydown', onKey);
        stopSphere = sphere(dot, '#fff');
        if (!still && overlay.animate) {
          items.forEach((item, index) => item.animate(
            index === 0
              ? [{ opacity: 0, scale: '0.4', filter: 'blur(6px)' }, { opacity: 1, scale: '1', filter: 'blur(0px)' }]
              : [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
            { duration: index === 0 ? 900 : 700, delay: index === 0 ? 0 : 380 + index * 140, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
          ));
        }
        panel.querySelector('button').focus({ preventScroll: true });
      },
      // The tunnel layer has gone: the overlay itself keeps the screen black from now on.
      settle: () => overlay.classList.add('is-settled'),
    };
  };
})();
