/* maach.studio – scroll morph of the hero wordmark into the nav logo.
   Idea 1: while the header scrolls away, "MAACH." and "STUDIO" shrink and glide
           onto the matching letters of the nav logo; at the end the real logo takes over.
   Idea 4: the shimmering "O" leaves the line, rolls down and fades out, while a plain
           letter "O" fades in so the logo reads MAACH.STUDIO.
   Fully scroll-driven (reverses when scrolling back). Off for prefers-reduced-motion. */
(() => {
  const wordmark = document.querySelector('.hero-wordmark');
  const hero = document.querySelector('body.home-page > header');
  const nav = document.querySelector('.site-nav');
  const letters = [...document.querySelectorAll('.site-nav .potrait-img-link .brand-letter')];
  if (!wordmark || !hero || !nav || letters.length < 12) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const lines = [...wordmark.querySelectorAll('.hero-wordmark__line')];
  if (lines.length < 2) return;
  const orb = wordmark.querySelector('.hero-wordmark__o');
  // Where the sphere sits: as the full stop of "MAACH." (line 1, since 2026-11-18) it glides
  // onto the logo's full stop; as the O of "STUDIO" (line 2) it rolls away instead.
  const orbLine = orb ? lines.findIndex((line) => line.contains(orb)) : -1;
  const dotMode = orbLine === 0;

  // O mode: a plain letter "O" that stays in the line (the sphere rolls away on its own).
  // The glyph comes from CSS (::before), so it is not part of the line's text.
  const letterO = orbLine === 1 ? document.createElement('span') : null;
  if (letterO) {
    letterO.className = 'hero-wordmark__o-letter';
    letterO.setAttribute('aria-hidden', 'true');
    lines[1].append(letterO);
  }

  document.body.classList.add('has-wordmark-morph');

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* Rect of the text inside a line (without the inline O box). */
  const textRect = (line) => {
    const range = document.createRange();
    range.setStart(line.firstChild, 0);
    range.setEnd(line.firstChild, line.firstChild.textContent.length);
    return range.getBoundingClientRect();
  };
  const unionRect = (els) => {
    const rects = els.map((el) => el.getBoundingClientRect());
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return { left, top, width: right - left, height: bottom - top };
  };

  let base = null; // measured layout, in page coordinates for the wordmark, viewport for the logo

  const measure = () => {
    lines.forEach((line) => (line.style.transform = ''));
    if (orb) orb.style.transform = '';
    const y = window.scrollY;
    const heroBox = hero.getBoundingClientRect();
    const navBox = nav.getBoundingClientRect();

    const sourceText = lines.map(textRect);
    const lineBoxes = lines.map((line) => line.getBoundingClientRect());
    // O mode – line 2: text + O box (the O stands in for the last letter).
    const line2Box = orbLine === 1
      ? (() => {
          const o = orb.getBoundingClientRect();
          const t = sourceText[1];
          return { left: t.left, top: t.top, width: o.right - t.left, height: t.height };
        })()
      : sourceText[1];

    // The letter O sits right after the "I", exactly like in the nav logo (the shimmering O box
    // has its own margin, so its offsetLeft would be a few pixels too far right).
    if (letterO && orb) letterO.style.left = `${sourceText[1].right - lineBoxes[1].left}px`;

    base = {
      scrollY: y,
      // Scroll position at which the header's bottom edge meets the bottom of the nav
      // (the same moment hero-wordmark.js reveals the real nav logo).
      end: Math.max(1, heroBox.bottom + y - navBox.bottom),
      source: [sourceText[0], line2Box].map((r) => ({ left: r.left, top: r.top + y, width: r.width, height: r.height })),
      lineBox: lineBoxes.map((r) => ({ left: r.left, top: r.top + y })),
      // Dot mode: line 1 is just "MAACH" (the dot travels on its own), so it targets the first
      // five logo letters; the logo's "." (letter 6) is where the dot lands.
      target: [unionRect(letters.slice(0, dotMode ? 5 : 6)), unionRect(letters.slice(6, 12))],
      metrics: (() => {
        // Baselines: the big lines are measured as text boxes (ascent + descent),
        // the logo letters as line boxes; convert both to the baseline.
        const style = getComputedStyle(lines[0]);
        const letterStyle = getComputedStyle(letters[0]);
        const probe = document.createElement('canvas').getContext('2d');
        probe.font = `${style.fontWeight} 100px ${style.fontFamily}`;
        const m = probe.measureText('MAACH');
        const asc = m.fontBoundingBoxAscent / 100;
        const desc = m.fontBoundingBoxDescent / 100;
        const letterSize = parseFloat(letterStyle.fontSize);
        const letterBox = letters[0].getBoundingClientRect().height;
        return {
          asc,
          sourceSize: parseFloat(style.fontSize),
          targetBaselineOffset: (letterBox - (asc + desc) * letterSize) / 2 + asc * letterSize,
        };
      })(),
      orb: orb ? (() => { const r = orb.getBoundingClientRect(); return { left: r.left, top: r.top + y, width: r.width }; })() : null,
    };

    if (dotMode) {
      // The visible sphere: centre and diameter of the drawing (radius 45 % of the canvas).
      const canvasBox = (orb.querySelector('canvas') || orb).getBoundingClientRect();
      base.body = {
        cx: canvasBox.left + canvasBox.width / 2,
        cy: canvasBox.top + canvasBox.height / 2 + y,
        d: canvasBox.width * 0.9,
      };
      // The logo's full stop: its ink centre and size, from the font metrics.
      const dot = letters[5];
      const dotBox = dot.getBoundingClientRect();
      const dotStyle = getComputedStyle(dot);
      const probe = document.createElement('canvas').getContext('2d');
      probe.font = `${dotStyle.fontWeight} ${dotStyle.fontSize} ${dotStyle.fontFamily}`;
      const m = probe.measureText('.');
      const baseline = dotBox.top + base.metrics.targetBaselineOffset;
      base.dot = {
        cx: dotBox.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        cy: baseline - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
        d: Math.max(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
      };
    }
  };

  const logo = document.querySelector('.site-nav .potrait-img-link');
  const FADE_FROM = 0.86; // last part of the way: the nav logo fades in under the wordmark

  // `raw` is the (smoothed) progress 0…1; positions still use the real scroll position.
  const update = (raw) => {
    if (!base) return;
    const y = window.scrollY;
    const p = ease(raw);
    wordmark.classList.toggle('is-morphing', raw > 0.001 && raw < 1);
    wordmark.classList.toggle('is-docked', raw >= 1);

    // Handover without any see-through moment: the wordmark stays fully opaque while the
    // logo (exactly underneath it) fades in; once docked, the wordmark simply hides.
    const handover = clamp((raw - FADE_FROM) / (1 - FADE_FROM), 0, 1);
    wordmark.style.opacity = '';
    if (logo) {
      logo.style.visibility = handover > 0 ? 'visible' : 'hidden';
      logo.style.opacity = String(handover);
    }

    lines.forEach((line, i) => {
      const src = base.source[i];
      const tgt = base.target[i];
      // Scale so the text width matches the logo part; both lines share one scale
      // (dot mode measures it on "STUDIO", the only line that is pure text on both sides).
      const scaleEnd = dotMode
        ? base.target[1].width / base.source[1].width
        : base.target[0].width / base.source[0].width;
      const scale = Math.pow(scaleEnd, p);
      const srcLeft = src.left;
      const srcTop = src.top - y; // where the line would be now (the header scrolls with the page)
      const startTop = src.top;   // where it was at the top of the page – the path starts there
      const x = lerp(srcLeft, tgt.left, p) - srcLeft;
      const targetTop = tgt.top + base.metrics.targetBaselineOffset - base.metrics.asc * base.metrics.sourceSize * scaleEnd;
      const yy = lerp(startTop, targetTop, p) - srcTop;
      const originX = src.left - base.lineBox[i].left;
      const originY = src.top - base.lineBox[i].top;
      line.style.transformOrigin = `${originX}px ${originY}px`;
      line.style.transform = raw > 0 ? `translate(${x}px, ${yy}px) scale(${scale})` : '';

      // Dot mode: the sphere glides onto the logo's full stop and shrinks to its size, its own
      // path in viewport space (compensating the line's translate and scale).
      if (i === 0 && dotMode && base.dot) {
        const boxX = base.orb.left;
        const boxY = base.orb.top - y;
        const centreX = base.body.cx;
        const centreY = base.body.cy - y;
        // Where the dot would be if it simply moved with its line – it stays attached to the
        // "H" and only towards the end swings exactly onto the logo's full stop.
        const naturalX = srcLeft + x + (centreX - srcLeft) * scale;
        const naturalY = srcTop + yy + (centreY - srcTop) * scale;
        // Its natural end point next to the logo's "H", and how far that is from the logo's dot:
        // that small offset is added gradually, so the dot never leaves its line.
        const endX = tgt.left + (base.body.cx - src.left) * scaleEnd;
        const endY = targetTop + (base.body.cy - src.top) * scaleEnd;
        const goalX = naturalX + (base.dot.cx - endX) * p;
        const goalY = naturalY + (base.dot.cy - endY) * p;
        // Size: shrinks with the line, plus the last correction to the logo dot's size.
        const total = scale * Math.pow(base.dot.d / (base.body.d * scaleEnd), p);
        const k = total / scale;
        // Undo the line transform, then solve for the orb's own translate (origin top left).
        const localX = srcLeft + (goalX - srcLeft - x) / scale;
        const localY = srcTop + (goalY - srcTop - yy) / scale;
        const tx = localX - boxX - (centreX - boxX) * k;
        const ty = localY - boxY - (centreY - boxY) * k;
        orb.style.transformOrigin = '0 0';
        orb.style.transform = raw > 0 ? `translate(${tx}px, ${ty}px) scale(${k})` : '';
        // At the very end the logo's solid full stop takes over.
        orb.style.setProperty('--orb-fade', String(1 - handover));
      }

      // O mode (idea 4): the O rolls away in viewport space, independent of the line's scale.
      if (i === 1 && orbLine === 1 && base.orb) {
        const roll = clamp(raw / 0.85, 0, 1);
        const desiredLeft = base.orb.left + roll * window.innerWidth * 0.12;
        const desiredTop = base.orb.top - base.scrollY + roll * window.innerHeight * 0.55;
        // Where the O would be if it simply followed the scaled line:
        const naturalLeft = srcLeft + x + (base.orb.left - srcLeft) * scale;
        const naturalTop = srcTop + yy + (base.orb.top - src.top) * scale;
        const orbScale = (1 - roll * 0.35) / scale;
        orb.style.transformOrigin = '0 0';
        orb.style.transform = raw > 0
          ? `translate(${(desiredLeft - naturalLeft) / scale}px, ${(desiredTop - naturalTop) / scale}px) scale(${orbScale})`
          : '';
        orb.style.setProperty('--orb-fade', String(1 - clamp((roll - 0.45) / 0.4, 0, 1)));
        // The full name appears early: the letter O is complete by ~35 % of the morph.
        if (letterO) letterO.style.opacity = String(clamp((raw - 0.1) / 0.25, 0, 1));
      }
    });
  };

  /* Smoothing: the shown progress glides towards the scroll progress. */
  let shown = 0;
  let frame = null;
  const target = () => (base ? clamp(window.scrollY / base.end, 0, 1) : 0);
  const tick = () => {
    frame = null;
    const goal = target();
    shown += (goal - shown) * 0.16;
    if (Math.abs(goal - shown) < 0.0008) shown = goal;
    update(shown);
    if (shown !== goal) frame = requestAnimationFrame(tick);
  };
  const schedule = () => {
    if (frame === null) frame = requestAnimationFrame(tick);
  };

  const remeasure = () => {
    measure();
    shown = target();
    update(shown);
  };

  // Re-render at once (the header has moved) and keep gliding towards the new progress.
  window.addEventListener('scroll', () => { update(shown); schedule(); }, { passive: true });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(remeasure, 220); // after the wordmark has re-aligned
  });
  (document.fonts?.ready || Promise.resolve()).then(() => setTimeout(remeasure, 120));
  window.addEventListener('load', () => setTimeout(remeasure, 120));
})();
