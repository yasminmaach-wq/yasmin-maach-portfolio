/* Nav logo on the home page: hidden while the hero (with the big wordmark) is on screen,
   fades in once the hero has been scrolled past. */
(() => {
  const hero = document.querySelector('body.home-page > header');
  const nav = document.querySelector('.site-nav');
  if (!hero || !nav) return;
  document.body.classList.add('has-hero-logo-reveal');
  const update = () => {
    const navBottom = nav.getBoundingClientRect().bottom;
    document.body.classList.toggle('is-past-hero', hero.getBoundingClientRect().bottom <= navBottom + 1);
  };
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();

/* Wordmark height: the visible letters (cap top of "MAACH." to the baseline of "STUDIO")
   are centred on the vertical message "Schön, dass du hier bist.",
   while keeping clear of the navigation and the signature text below. */
(() => {
  const wordmark = document.querySelector('.hero-wordmark');
  const message = document.querySelector('body.home-page > header .vertical-message');
  const nav = document.querySelector('.site-nav');
  const signature = document.querySelector('body.home-page > header .hero-signature');
  if (!wordmark || !message) return;

  const lines = wordmark.querySelectorAll('.hero-wordmark__line');
  if (lines.length < 2) return;

  // Zero-height probe whose bottom edge sits exactly on the last line's baseline.
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline;';
  lines[lines.length - 1].append(probe);

  const measure = document.createElement('canvas').getContext('2d');

  const align = () => {
    wordmark.style.transform = '';
    const style = getComputedStyle(lines[0]);
    measure.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const capHeight = measure.measureText('H').actualBoundingBoxAscent;
    const lineHeight = lines[0].getBoundingClientRect().height;
    const baseline = probe.getBoundingClientRect().bottom;
    const capTop = baseline - lineHeight * (lines.length - 1) - capHeight;

    const messageBox = message.getBoundingClientRect();
    let shift = (messageBox.top + messageBox.bottom) / 2 - (capTop + baseline) / 2;

    // The nav is fixed; the hero sits at the top of the page, so compare at scroll position 0.
    const minTop = (nav ? nav.getBoundingClientRect().bottom : 0) + 16 - window.scrollY;
    if (capTop + shift < minTop) shift = minTop - capTop;
    if (signature) {
      const maxBaseline = signature.getBoundingClientRect().top - 24;
      if (baseline + shift > maxBaseline) shift = Math.max(minTop - capTop, maxBaseline - baseline);
    }
    wordmark.style.transform = `translateY(${Math.round(shift)}px)`;
  };

  // Run after language.js has positioned the vertical message.
  const later = () => requestAnimationFrame(() => requestAnimationFrame(align));
  (document.fonts?.ready || Promise.resolve()).then(later);
  window.addEventListener('load', later);
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(align, 160);
  });
})();

/* Entrance: a point of light bursts into a 3D particle cloud that spins back into a glowing point
   in the middle of the screen; the shimmering O
   is born out of it and glides into its place in "STUDIO". Then the letters, scattered in 3D
   space (depth, rotation, blur), fly together around it with a springy snap. A temporary layer of single letters does the flying, so the real lines (used by
   the height alignment and the scroll morph) never change. Afterwards: re-measure the layout. */
(() => {
  const wordmark = document.querySelector('.hero-wordmark');
  const root = document.documentElement;
  const finish = () => {
    wordmark?.classList.remove('is-entering');
    wordmark?.classList.add('is-entered');
    root.classList.remove('js-entrance', 'js-intro', 'hero-ui-pending', 'hero-swirling');
    window.dispatchEvent(new Event('maach:wordmark-entered'));
  };
  if (!wordmark || !root.classList.contains('js-entrance') || !Element.prototype.animate) return finish();

  const lines = [...wordmark.querySelectorAll('.hero-wordmark__line')];
  const orb = wordmark.querySelector('.hero-wordmark__o');
  if (lines.length < 2) return finish();

  const SEEN = 'maach-intro-seen'; // sessionStorage: the long intro runs once per visit
  const SPRING = 'cubic-bezier(0.18, 1.3, 0.32, 1)';
  const SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';
  const random = (min, max) => min + Math.random() * (max - min);

  const handOver = (layer, animations) => {
    Promise.all(animations.map((animation) => animation.finished)).then(() => {
      finish();
      layer.remove();
      animations.forEach((animation) => animation.cancel());
      window.dispatchEvent(new Event('resize'));
    });
  };

  /* The intro before the point of light, after the reference video (a 3D particle loop):
     a big glowing dot shrinks and bursts into particles that fly apart in 3D (near ones large
     and soft, far ones small, all motion-blurred); then the cloud starts to spin, contracts
     faster and faster and condenses into one glowing point. Canvas 2D with a simple
     perspective projection; the motion blur is the (capped) path over the last 24 ms. */
  const VORTEX = 3400;
  // The first second of the loop (the big dot slowly shrinking) is skipped on request: the
  // intro starts on plain black with the particles bursting apart – no white dot at the start.
  const SKIP = 1000;
  const swirl = (intro, duration) => {
    const canvas = document.createElement('canvas');
    canvas.className = 'hero-intro__swirl';
    intro.prepend(canvas);
    const context = canvas.getContext('2d');
    // 1.5× is sharp enough for soft light and saves a lot of pixels on retina screens.
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    const focal = 700;
    // Screen-dependent sizes; re-fitted whenever the window size changes (also if it was
    // still 0 × 0 when the intro started).
    let width = 0;
    let height = 0;
    let cx = 0;
    let cy = 0;
    let unit = 1;   // the video is 500 × 500
    let spread = 1; // how far the cloud flies apart
    const fit = () => {
      const w = window.innerWidth || document.documentElement.clientWidth;
      const h = window.innerHeight || document.documentElement.clientHeight;
      if (w === width && h === height) return;
      width = w;
      height = h;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = 'round';
      cx = width / 2;
      cy = height / 2;
      unit = Math.min(width, height) / 500;
      spread = Math.hypot(width, height) * 0.62;
    };
    fit();

    const BURST = duration * 0.25;  // the dot bursts
    const WIDEST = duration * 0.56; // the cloud is widest, then it spins inward
    const ease = (t) => 1 - (1 - t) ** 3;
    const clamp01 = (t) => Math.min(1, Math.max(0, t));

    // Older / weaker devices get fewer particles.
    const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const count = Math.round(Math.min(340, 160 + (width * height) / 7000) * (weak ? 0.5 : 1));

    // Pastel colours (pink, lilac, mint, peach) – currently unused (tint = 0): the O is white.
    const PALETTE = [[255, 150, 200], [178, 148, 255], [128, 232, 200], [255, 186, 130]];
    // Soft round light spots for particles close to the viewer (out of focus, as in the video).
    const sprite = (rgb) => {
      const size = 64;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const gradient = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, `rgba(${rgb},1)`);
      gradient.addColorStop(0.55, `rgba(${rgb},0.75)`);
      gradient.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gradient;
      g.fillRect(0, 0, size, size);
      return c;
    };
    const whiteSpot = sprite('255,255,255');
    const colourSpots = PALETTE.map((rgb) => sprite(rgb.join(',')));
    const particles = Array.from({ length: count }, () => {
      // Random direction on a sphere, random distance inside it.
      const z = Math.random() * 2 - 1;
      const phi = Math.random() * Math.PI * 2;
      const ring = Math.sqrt(1 - z * z);
      const spark = Math.random() < 0.16;
      return {
        x: ring * Math.cos(phi), y: ring * Math.sin(phi), z,
        reach: 0.22 + 0.78 * Math.sqrt(Math.random()),
        width: spark ? 2.6 : 1 + Math.random() * 1.6,
        colour: Math.floor(Math.random() * PALETTE.length),
        bright: spark ? 1 : 0.3 + Math.random() * 0.5,
      };
    });

    const TILT = 0.42; // the spin axis leans toward the viewer, as in the video
    const scaleAt = (t) => {
      if (t <= BURST) return 0;
      if (t <= WIDEST) return ease((t - BURST) / (WIDEST - BURST));
      return 1 - clamp01((t - WIDEST) / (duration - WIDEST)) ** 1.7;
    };
    const angleAt = (t) => {
      const drift = 1.1 * Math.max(0, t - BURST) / 1000;
      const q = clamp01((t - WIDEST) / (duration - WIDEST));
      return drift + 9 * ((duration - WIDEST) / 1000) * (q ** 3) / 3 * 3;
    };
    const project = (p, t) => {
      const k = scaleAt(t) * spread * p.reach;
      const a = angleAt(t);
      // Spin around the vertical axis, then tilt.
      let x = (p.x * Math.cos(a) + p.z * Math.sin(a)) * k;
      let z = (-p.x * Math.sin(a) + p.z * Math.cos(a)) * k;
      let y = p.y * k;
      const y2 = y * Math.cos(TILT) - z * Math.sin(TILT);
      z = y * Math.sin(TILT) + z * Math.cos(TILT);
      y = y2;
      const depth = focal + z;
      if (depth < 90) return null; // behind the viewer
      const s = focal / depth;
      return { x: cx + x * s, y: cy + y * s, s };
    };

    const draw = (t) => {
      fit();
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = 'lighter';

      // 1. The big dot shrinks, then flashes and bursts.
      if (t < BURST + 160 && t < SKIP) { // (skipped – kept for the full loop)
        const shrink = clamp01(t / BURST);
        let radius = unit * (19 - 11 * shrink ** 1.4);
        let alpha = 1;
        if (t > BURST) {
          const f = (t - BURST) / 160;
          radius *= 1 - f;
          alpha = 1 - f;
        }
        const halo = context.createRadialGradient(cx, cy, 0, cx, cy, radius * 2.6);
        halo.addColorStop(0, `rgba(255,255,255,${alpha})`);
        halo.addColorStop(0.36, `rgba(255,255,255,${alpha})`);
        halo.addColorStop(0.42, `rgba(255,255,255,${0.35 * alpha})`);
        halo.addColorStop(1, 'rgba(255,255,255,0)');
        context.fillStyle = halo;
        context.fillRect(cx - radius * 3, cy - radius * 3, radius * 6, radius * 6);
      }

      // 2./3. The particle cloud: motion streaks from 50 ms ago to now.
      if (t > BURST) {
        const fadeIn = clamp01((t - BURST) / 220);
        const scale = scaleAt(t);
        // How much of the O's colours the light carries: a hint at first, more as it contracts.
        // The O is now a sphere of white light points, so the particles stay white too
        // (the pastel palette remains for a possible return to a colourful O).
        const tint = 0;
        // Smoothness: the dashes are collected into a few batches (colour × brightness × width)
        // and each batch is drawn with one stroke, instead of one stroke per particle.
        const batches = new Map();
        for (let i = 0; i < particles.length; i += stride) {
          const p = particles[i];
          const now = project(p, t);
          if (!now) continue;
          let alpha = p.bright * fadeIn * Math.min(1, now.s);
          // At the very end the particles merge into the glow.
          alpha *= clamp01(scale / 0.08);
          if (alpha < 0.01) continue;

          // Close to the viewer: a soft, round, out-of-focus light spot.
          if (now.s > 1.15) {
            const size = Math.min(unit * 70, unit * (8 + 26 * (now.s - 1.15)));
            const spot = alpha * 0.5 / (1 + (now.s - 1.15) * 1.1);
            context.globalAlpha = spot * (1 - tint);
            context.drawImage(whiteSpot, now.x - size / 2, now.y - size / 2, size, size);
            context.globalAlpha = spot * tint;
            context.drawImage(colourSpots[p.colour], now.x - size / 2, now.y - size / 2, size, size);
            context.globalAlpha = 1;
            continue;
          }

          // Further away: short, soft dashes – the motion path over 24 ms, capped.
          const before = project(p, Math.max(BURST, t - 24));
          if (!before) continue;
          let dx = now.x - before.x;
          let dy = now.y - before.y;
          const length = Math.hypot(dx, dy);
          const most = unit * (5 + 9 * now.s);
          if (length > most) {
            dx *= most / length;
            dy *= most / length;
          }
          const level = Math.min(7, Math.round(alpha * 7));
          const thickness = Math.max(1, Math.round(p.width * unit * 0.8 * now.s * 2)); // half-pixel steps
          const key = `${p.colour}|${level}|${thickness}`;
          let batch = batches.get(key);
          if (!batch) {
            batch = { colour: p.colour, level, thickness, path: new Path2D() };
            batches.set(key, batch);
          }
          batch.path.moveTo(now.x - dx, now.y - dy);
          batch.path.lineTo(now.x + 0.01, now.y);
        }
        const mix = (c) => Math.round(255 + (c - 255) * tint);
        batches.forEach((batch) => {
          const [r, g, b] = PALETTE[batch.colour];
          context.strokeStyle = `rgba(${mix(r)},${mix(g)},${mix(b)},${(batch.level / 7).toFixed(3)})`;
          context.lineWidth = batch.thickness / 2;
          context.stroke(batch.path);
        });

        // A soft glow inside the contracting cloud, gathering into the point.
        if (t > WIDEST) {
          const q = clamp01((t - WIDEST) / (duration - WIDEST));
          const radius = unit * (12 + 150 * scale);
          const glow = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
          glow.addColorStop(0, `rgba(255,255,255,${(0.15 + 0.75 * q ** 2).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(255,255,255,0)');
          context.fillStyle = glow;
          context.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        }
      }
    };

    // If the device cannot keep up (slow frames, e.g. iPhone power saving at 30 fps),
    // draw only every second particle.
    let stride = 1;
    let frames = 0;
    let last = 0;
    let slow = 0;
    // While the particles fly, the O's video loop (inline script) can rest: the O is not visible yet.
    document.documentElement.classList.add('hero-swirling');
    draw(SKIP); // right away, the first picture is already the burst
    const begin = performance.now();
    const frame = (now) => {
      const elapsed = now - begin;
      if (frames > 0 && frames <= 12) {
        slow += now - last > 30 ? 1 : 0;
        if (frames === 12 && slow >= 7) stride = 2;
      }
      frames += 1;
      last = now;
      draw(Math.min(elapsed + SKIP, duration));
      if (elapsed + SKIP < duration + 150) requestAnimationFrame(frame);
      else {
        canvas.remove(); // the point of light has taken over
        document.documentElement.classList.remove('hero-swirling');
      }
    };
    requestAnimationFrame(frame);
  };

  const fly = () => {
    const host = wordmark.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'hero-wordmark__fly';
    layer.setAttribute('aria-hidden', 'true');

    const letters = [];
    lines.forEach((line) => {
      const node = line.firstChild;
      const style = getComputedStyle(line);
      [...node.textContent].forEach((character, index) => {
        if (!character.trim()) return;
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + 1);
        const box = range.getBoundingClientRect();
        const span = document.createElement('span');
        span.textContent = character;
        span.style.cssText =
          `left:${box.left - host.left}px;top:${box.top - host.top}px;` +
          `font:${style.fontWeight} ${style.fontSize}/normal ${style.fontFamily};`;
        layer.append(span);
        letters.push(span);
      });
    });
    wordmark.append(layer);
    wordmark.classList.add('is-entering');

    const animations = [];

    // Full intro (once per visit): light → particles → glowing point, the O is born from it and
    // glides into its place in "STUDIO"; only then do the letters fly in.
    // Short entrance (later visits of the session): just the letter fly-in, then the O flies in.
    const intro = Boolean(orb) && root.classList.contains('js-intro');
    root.classList.remove('js-intro');
    if (!intro) root.classList.remove('hero-ui-pending');
    let lettersFrom = 120;
    if (intro) {
      try { sessionStorage.setItem(SEEN, '1'); } catch (error) { /* storage blocked: fine */ }
      const box = orb.getBoundingClientRect();
      const midX = window.innerWidth / 2;
      const midY = window.innerHeight / 2;
      // The visible O is the canvas inside the span (slightly offset). The span scales and
      // turns around its top-left corner (the same origin hero-morph.js uses), so place the
      // canvas centre on the screen centre for each scale and angle.
      orb.style.transformOrigin = '0 0';
      const body = (orb.querySelector('canvas') || orb).getBoundingClientRect();
      const sx = box.left;
      const sy = box.top;
      const bx = body.left + body.width / 2 - sx;
      const by = body.top + body.height / 2 - sy;
      const toMiddle = (k, degrees) => {
        const r = (degrees * Math.PI) / 180;
        const ox = k * (bx * Math.cos(r) - by * Math.sin(r));
        const oy = k * (bx * Math.sin(r) + by * Math.cos(r));
        return `${midX - sx - ox}px ${midY - sy - oy}px`;
      };

      // On an all-black screen the particle intro runs and condenses into the glowing point.
      // The black cover fades away while the O is born.
      const spark = document.createElement('div');
      spark.className = 'hero-wordmark__spark';
      const cover = document.createElement('div');
      cover.className = 'hero-intro';
      cover.setAttribute('aria-hidden', 'true');
      cover.append(spark);
      document.body.append(cover);
      const lead = VORTEX - SKIP;
      swirl(cover, VORTEX);
      const fade = cover.animate(
        [{ backgroundColor: 'rgb(0 0 0 / 1)' }, { backgroundColor: 'rgb(0 0 0 / 0)' }],
        { duration: 800, delay: lead + 350, easing: 'ease-in-out', fill: 'both' },
      );
      fade.finished.then(() => {
        // Keep the light until it has burst, then remove the cover.
        setTimeout(() => cover.remove(), 1200);
      });
      // The story in one quiet line: scattered light = many ideas, the O = one clear product.
      const english = (document.documentElement.lang || '').startsWith('en');
      const caption = document.createElement('p');
      caption.className = 'hero-intro__caption';
      const story = english
        ? ['From many ideas …', '… comes one clear product.']
        : ['Aus vielen Ideen …', '… wird ein klares Produkt.'];
      const captionLines = story.map((text) => {
        const line = document.createElement('span');
        line.textContent = text;
        caption.append(line);
        return line;
      });
      cover.append(caption);
      animations.push(captionLines[0].animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)', offset: 0.2 },
          { opacity: 1, transform: 'translateY(0)', offset: 0.8 },
          { opacity: 0, transform: 'translateY(-6px)' },
        ],
        { duration: lead + 50, delay: 150, easing: 'ease-in-out', fill: 'both' },
      ));
      animations.push(captionLines[1].animate(
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)', offset: 0.25 },
          { opacity: 1, transform: 'translateY(0)', offset: 0.8 },
          { opacity: 0, transform: 'translateY(-6px)' },
        ],
        { duration: 2000, delay: lead + 200, easing: 'ease-in-out', fill: 'both' },
      ));

      animations.push(spark.animate(
        [
          // Flares up where the particles collapse, glows, then bursts as the O is born.
          { opacity: 0, scale: '0.2' },
          { opacity: 1, scale: '1.25', offset: 0.08 },
          { opacity: 1, scale: '1', offset: 0.2 },
          { opacity: 1, scale: '0.92', offset: 0.5 },
          { opacity: 1, scale: '1.05', offset: 0.68 },
          { opacity: 0, scale: '3.2' },
        ],
        { duration: 1150, delay: lead - 150, fill: 'both' },
      ));

      // The O is born out of the light: bright and tiny first, then its own colours.
      const orbStart = lead + 400; // the O is born quickly out of the light
      const orbDuration = 1500;
      animations.push(orb.animate(
        [
          // Birth (sampled so the O stays centred on the light while it grows and turns).
          ...Array.from({ length: 13 }, (_, n) => {
            const u = n / 12;
            const p = 1 - (1 - u) ** 3; // ease-out
            const k = 0.12 + (1.3 - 0.12) * p;
            const angle = -160 + 120 * p;
            return {
              offset: 0.35 * u,
              translate: toMiddle(k, angle),
              scale: String(k),
              rotate: `${angle}deg`,
              opacity: Math.min(1, p * 1.6),
              filter: `brightness(${1 + 3 * (1 - p)}) blur(${6 * (1 - p)}px)`,
            };
          }),
          { translate: toMiddle(1.3, -25), scale: '1.3', rotate: '-25deg', opacity: 1, filter: 'brightness(1) blur(0px)', offset: 0.45, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
          { translate: '0px 0px', scale: '1', rotate: '0deg', opacity: 1, filter: 'brightness(1) blur(0px)' },
        ],
        { duration: orbDuration, delay: orbStart, fill: 'both' }, // easing per segment
      ));
      lettersFrom = orbStart + orbDuration - 250;

      // The O is drawn from a video: if it has no picture yet shortly before the O is born,
      // hold everything (the glowing point keeps glowing) until it has – at most 4 s.
      const video = document.querySelector('.hero-corner-animation-source');
      if (video) {
        setTimeout(() => {
          if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
          const held = [...animations, fade];
          held.forEach((animation) => animation.pause());
          const ready = new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true }));
          Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 4000))])
            .then(() => new Promise((resolve) => setTimeout(resolve, 120))) // first frame on the canvas
            .then(() => held.forEach((animation) => animation.play()));
        }, Math.max(0, orbStart - 300));
      }
    }

    // 2. The letters fly together around the O.
    letters.forEach((span, index) => {
      const delay = lettersFrom + index * 60;
      const from = `translate3d(${random(-700, 700)}px, ${random(-420, 420)}px, ${random(-1800, -500)}px) ` +
        `rotateX(${random(-110, 110)}deg) rotateY(${random(-140, 140)}deg) rotateZ(${random(-60, 60)}deg)`;
      animations.push(span.animate(
        [{ transform: from }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: 1350, delay, easing: SPRING, fill: 'both' },
      ));
      animations.push(span.animate(
        [{ opacity: 0, filter: 'blur(12px)' }, { opacity: 1, filter: 'blur(0px)' }],
        { duration: 900, delay, easing: SOFT, fill: 'both' },
      ));
    });

    // Short entrance: the O flies in out of the depth after the letters.
    if (orb && !intro) {
      const delay = 120 + letters.length * 60 + 450;
      animations.push(orb.animate(
        [{ scale: '3.4', rotate: '-220deg', translate: '0 -60px' }, { scale: '1', rotate: '0deg', translate: '0 0' }],
        { duration: 1200, delay, easing: SPRING, fill: 'both' },
      ));
      animations.push(orb.animate(
        [{ opacity: 0, filter: 'blur(16px)' }, { opacity: 1, filter: 'blur(0px)' }],
        { duration: 700, delay, easing: SOFT, fill: 'both' },
      ));
    }

    // After the intro: subtitle, vertical message and the navigation buttons fade in one after another
    // while the last letters settle.
    if (intro) {
      const reveal = [
        document.querySelector('body.home-page > header .hero-signature'),
        document.querySelector('body.home-page > header .vertical-message'),
        document.querySelector('.site-nav .nav-cta'),
        document.querySelector('.site-nav .site-nav-toggle'),
      ].filter(Boolean);
      const start = lettersFrom + letters.length * 60 + 500;
      const shown = reveal.map((element, index) => element.animate(
        [{ opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)' }],
        { duration: 900, delay: start + index * 200, easing: SOFT, fill: 'both' },
      ));
      setTimeout(() => root.classList.remove('hero-ui-pending'), start);
      Promise.all(shown.map((animation) => animation.finished))
        .then(() => shown.forEach((animation) => animation.cancel()));
      // The video hold above pauses these too.
      animations.push(...shown);
    }

    handOver(layer, animations);
  };

  // Power saving: skip the long intro on a low, discharging battery (where the browser tells;
  // Safari does not – there the particle count adapts to the frame rate instead).
  const checkBattery = () => {
    if (!root.classList.contains('js-intro') || !navigator.getBattery) return Promise.resolve();
    const timeout = new Promise((resolve) => setTimeout(resolve, 300));
    return Promise.race([navigator.getBattery().then((battery) => {
      if (!battery.charging && battery.level <= 0.2) root.classList.remove('js-intro');
    }), timeout]).catch(() => {});
  };

  // Wait for the font and the height alignment, then start.
  (document.fonts?.ready || Promise.resolve())
    .then(checkBattery)
    .then(() => setTimeout(fly, 150));
})();
