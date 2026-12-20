/* maach.studio – projects hero: two hands of light particles form out of drifting dust (a video made
   with Higgsfield). When the video ends, its last frame turns – pixel for pixel – into particles
   (WebGL points), so the picture stays the same but every point can move on its own:
   - the hands turn slowly in 3D as in the first point-cloud version (±10°, about 30 s, a slight
     tilt) round the gap between the fingertips, which sits round the headline's full stop;
   - the fingertips breathe slowly towards each other and apart; the dot glows faintly as they near;
   - on a mouse the hands follow the pointer (sideways and up/down), and particles near the pointer
     come loose and fly back when it moves on;
   - scrolling down dissolves the hands into dust; scrolling back up forms them again.
   With "reduce motion" only the finished picture shows. The black blends into the dark hero. */
(() => {
  const intro = document.querySelector('main > header.work-header');
  if (!intro) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const base = document.currentScript?.src ? new URL('.', document.currentScript.src).href : '';
  const V = '20261125-11';
  const V_PHONE = '20261207-06';

  // the video frame and where the gap between the fingertips lies in it (share of width / height)
  const VIDEO_W = 1088;
  const VIDEO_H = 800;
  const GAP_X = 0.5055;
  const GAP_Y = 0.565;
  const GAP = 0.0825; // the gap between the fingertips, as a share of the video height
  // the turn of the first version: when it sets in (seconds into the video)
  // (the phone film is the same film sped up by 1.5, without the smoky first second and the still last one – 2.3 s instead of 6 s)
  const phone = window.matchMedia('(max-width: 767.98px)').matches;
  const LIVE_FROM = phone ? 1.9 : 4.2;
  const LIVE_RAMP = 1.5;
  const BREATH = 9; // how far each fingertip breathes towards the other (video pixels)

  const frame = document.createElement('div');
  frame.className = 'projects-hands';
  frame.setAttribute('aria-hidden', 'true');
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.disablePictureInPicture = true;
  // with "reduce motion" the finished picture stays; otherwise the frame is hidden until the film
  // runs (see is-waiting below), so no start picture has to load first
  if (still) video.poster = `${base}images/projects-hands-poster.jpg?v=${V}`;
  // loaded below, in one piece – on a phone a lighter version (same picture, a quarter of the size),
  // so it does not stand still for seconds on a mobile network before it starts
  const filmUrl = phone
    ? `${base}images/projects-hands-m.mp4?v=${V_PHONE}`
    : `${base}images/projects-hands.mp4?v=${V}`;
  frame.append(video);
  const dust = document.createElement('canvas');
  dust.className = 'projects-hands-dust';
  const glow = document.createElement('span');
  glow.className = 'projects-hands-glow';
  if (!still) frame.append(dust, glow);
  // until the film really runs, the frame stays hidden (it fades in as it starts): a still first
  // frame looked as if the animation hung while the film was still loading on a phone
  if (!still) frame.classList.add('is-waiting');
  intro.append(frame);

  const nav = document.querySelector('.site-nav');
  let size = 600;
  let boxW = 800;
  let ratio = 1;
  const layout = () => {
    const box = intro.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const navHeight = nav && /fixed|sticky/.test(getComputedStyle(nav).position) ? nav.offsetHeight : 0;
    const offset = Math.max(0, navHeight - (box.top + window.scrollY));
    const top = box.top + offset;
    const height = Math.max(200, box.bottom - top);
    // the frame: the full width, from below the navigation to the hero's end
    frame.style.left = `${-box.left}px`;
    frame.style.right = 'auto';
    frame.style.top = `${top - box.top}px`;
    frame.style.width = `${vw}px`;
    frame.style.height = `${height}px`;
    // the hands' size as before: up to 600 px for the pair (less on a narrow screen; on a phone
    // a little smaller still)
    size = Math.min(600, height, vw * (phone ? 0.95 : 1.15)) * 1.12;
    boxW = size * (VIDEO_W / VIDEO_H);
    const dot = intro.querySelector('h1 .brand-dot');
    const d = dot && dot.getBoundingClientRect();
    const cx = d && d.width ? d.left + d.width / 2 : vw - boxW / 2;
    const cy = d && d.width ? d.top + d.height / 2 - top : height / 2;
    for (const el of [video, dust]) {
      el.style.width = `${boxW}px`;
      el.style.height = `${size}px`;
      el.style.left = `${cx - GAP_X * boxW}px`;
      el.style.top = `${cy - GAP_Y * size}px`;
      el.style.transformOrigin = `${(GAP_X * 100).toFixed(2)}% ${(GAP_Y * 100).toFixed(2)}%`;
    }
    const g = GAP * size * 2.2;
    glow.style.width = `${g}px`;
    glow.style.height = `${g}px`;
    glow.style.left = `${cx}px`;
    glow.style.top = `${cy}px`;
    ratio = Math.min(window.devicePixelRatio || 1, 3); // phones draw at their full sharpness
    dust.width = Math.max(1, Math.round(boxW * ratio));
    dust.height = Math.max(1, Math.round(size * ratio));
    if (gl) gl.viewport(0, 0, dust.width, dust.height);
  };

  // ---- the particles: WebGL points, one per bright pixel of the video's last frame ----
  const gl = still ? null : dust.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  const vs = `
    attribute vec2 aPos; attribute vec2 aInfo;
    uniform vec2 uBox, uMouse;
    uniform float uPush, uBreath, uGapY, uScroll, uPt;
    varying float vAlpha;
    void main() {
      vec2 p = aPos;
      float seed = aInfo.y;
      float ang = seed * 6.2831;
      // the fingertips breathe: the upper hand down, the lower hand up
      p.y += (p.y < uGapY ? 1.0 : -1.0) * uBreath;
      // near the pointer the particles come loose (they fly back as the pointer moves on)
      vec2 d = p - uMouse;
      float near = uPush * smoothstep(70.0, 0.0, length(d));
      vec2 away = normalize(d + 0.001);
      vec2 swirl = vec2(-away.y, away.x);
      float reach = fract(seed * 13.1);
      p += (away * (6.0 + 90.0 * reach * reach) + swirl * (fract(seed * 7.3) - 0.5) * 70.0
            + vec2(cos(ang * 3.0), sin(ang * 3.0)) * 30.0 * fract(seed * 5.7)) * near;
      // scrolling down: the hands drift apart into dust (and form again on the way back up)
      float s = uScroll * uScroll;
      p += vec2(cos(ang * 1.7 + aPos.y * 0.013), sin(ang * 1.3 + aPos.x * 0.011) - 0.5) * (90.0 + 220.0 * seed) * s;
      vec2 clip = p / uBox * 2.0 - 1.0;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
      gl_PointSize = uPt * (1.0 + 0.3 * near + 1.2 * s * seed);
      vAlpha = aInfo.x * (1.0 - smoothstep(0.35, 1.0, uScroll)) * (1.0 - 0.6 * near);
    }`;
  const fs = `
    precision mediump float; varying float vAlpha;
    void main() { gl_FragColor = vec4(vec3(vAlpha), vAlpha); }`;
  let program = null;
  let count = 0;
  const u = {};
  if (gl) {
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(program);
    gl.useProgram(program);
    for (const name of ['uBox', 'uMouse', 'uPush', 'uBreath', 'uGapY', 'uScroll', 'uPt']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  // the last frame → particles (read straight from the video, so the picture stays the same)
  const toDust = (source = video) => {
    if (!gl) return false;
    const c = document.createElement('canvas');
    c.width = VIDEO_W;
    c.height = VIDEO_H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    try {
      ctx.drawImage(source, 0, 0, VIDEO_W, VIDEO_H);
      const px = ctx.getImageData(0, 0, VIDEO_W, VIDEO_H).data;
      const pos = [];
      const info = [];
      for (let y = 0; y < VIDEO_H; y++) {
        for (let x = 0; x < VIDEO_W; x++) {
          const i = (y * VIDEO_W + x) * 4;
          const lum = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
          if (lum < 0.09) continue;
          pos.push(x + Math.random(), y + Math.random()); // a little jitter: no grid
          info.push(lum, Math.random());
        }
      }
      count = pos.length / 2;
      const attr = (name, values) => {
        const loc = gl.getAttribLocation(program, name);
        if (loc < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      };
      attr('aPos', pos);
      attr('aInfo', info);
      return count > 0;
    } catch {
      return false; // e.g. a tainted canvas: the video simply stays
    }
  };

  layout();
  (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(layout));
  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver(() => layout());
    watch.observe(intro);
    const heading = intro.querySelector('h1');
    if (heading) watch.observe(heading);
  }
  window.addEventListener('resize', layout, { passive: true });
  if (still) return;

  // ---- motion ----
  let mouseX = 0;
  let mouseY = 0;
  let followX = 0;
  let followY = 0;
  let clientX = -1e4;
  let clientY = -1e4;
  let pointer = [-1e4, -1e4]; // smoothed, in video pixels
  let push = 0;
  let clock = 0; // seconds: the video's time while it plays, then on from its end
  let last = 0;
  let frameId = 0;
  let visible = false;
  let isDust = false;
  let breathTime = 0;

  const scrollShare = () => {
    const h = intro.offsetHeight || 1;
    return Math.min(1, Math.max(0, window.scrollY / (h * 0.75)));
  };

  const tick = (now) => {
    frameId = 0;
    if (!visible) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    clock = video.ended || video.paused ? clock + dt : Math.max(clock, video.currentTime);
    const ease = 1 - Math.exp(-dt * 2);
    followX += (mouseX - followX) * ease;
    followY += (mouseY - followY) * ease;
    const live = Math.min(1, Math.max(0, (clock - LIVE_FROM) / LIVE_RAMP));
    const yaw = (0.18 * Math.sin(clock * 0.21) + followX * 0.5) * live;
    const pitch = (0.05 * Math.sin(clock * 0.17) - followY * 0.22) * live;
    const turn = `perspective(${Math.round(size * 2.2)}px) rotateY(${yaw.toFixed(4)}rad) rotateX(${pitch.toFixed(4)}rad)`;
    video.style.transform = turn;
    dust.style.transform = turn;

    if (isDust) {
      breathTime += dt;
      const settle = Math.min(1, breathTime / 2);
      const near = 0.5 - 0.5 * Math.cos(breathTime * 0.8); // 0 … 1, about 8 s
      const breath = BREATH * near * settle;
      glow.style.opacity = (0.12 + 0.55 * near * settle).toFixed(3);
      // the pointer in video pixels (the small turn is left out)
      const r = dust.getBoundingClientRect();
      const inside = clientX > r.left - 60 && clientX < r.right + 60 && clientY > r.top - 60 && clientY < r.bottom + 60;
      const target = [(clientX - r.left) / r.width * VIDEO_W, (clientY - r.top) / r.height * VIDEO_H];
      const k = 1 - Math.exp(-dt * 9);
      pointer = [pointer[0] + (target[0] - pointer[0]) * k, pointer[1] + (target[1] - pointer[1]) * k];
      push += ((inside ? 1 : 0) - push) * (1 - Math.exp(-dt * 4));
      const scroll = scrollShare();
      glow.style.opacity = (parseFloat(glow.style.opacity) * (1 - scroll)).toFixed(3);
      gl.uniform2f(u.uBox, VIDEO_W, VIDEO_H);
      gl.uniform2f(u.uMouse, pointer[0], pointer[1]);
      gl.uniform1f(u.uPush, push);
      gl.uniform1f(u.uBreath, breath);
      gl.uniform1f(u.uGapY, GAP_Y * VIDEO_H);
      gl.uniform1f(u.uScroll, scroll);
      gl.uniform1f(u.uPt, Math.max(1, (boxW / VIDEO_W) * ratio * 1.25));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, count);
    }
    frameId = requestAnimationFrame(tick);
  };
  const run = () => {
    if (!frameId) {
      last = 0;
      frameId = requestAnimationFrame(tick);
    }
  };
  if (finePointer) {
    window.addEventListener('pointermove', (event) => {
      mouseX = event.clientX / window.innerWidth - 0.5;
      mouseY = event.clientY / window.innerHeight - 0.5;
      clientX = event.clientX;
      clientY = event.clientY;
    }, { passive: true });
    document.addEventListener('pointerleave', () => {
      clientX = -1e4;
      clientY = -1e4;
    });
  }

  // The finished picture in full quality (the film's last frame, without the film's compression):
  // the particles are read from it, so they stay crisp. Loaded once the film runs (not to slow
  // the film down); if it is not there yet, the film's own last frame is used.
  const sharpPicture = new Image();
  sharpPicture.decoding = 'async';
  const loadSharpPicture = () => {
    if (!sharpPicture.src) sharpPicture.src = `${base}images/projects-hands-poster.jpg?v=${V}`;
  };
  video.addEventListener('playing', loadSharpPicture, { once: true });
  const sharpReady = () => sharpPicture.complete && sharpPicture.naturalWidth > 0;

  // the video ends: its last frame becomes particles (a short cross-fade)
  let finished = false;
  video.addEventListener('ended', () => {
    if (finished) return;
    finished = true;
    if (!(sharpReady() && toDust(sharpPicture)) && !toDust()) return;
    isDust = true;
    frame.classList.add('is-dust');
  });

  // The film does not run (a phone blocks it, e.g. in power-saving mode, or it stalls on the way):
  // the hands form at once from the finished picture instead, so nothing hangs on the first frame.
  const finishWithoutFilm = () => {
    if (finished) return;
    finished = true;
    try { video.pause(); } catch {}
    const picture = sharpPicture;
    const use = () => {
      frame.classList.remove('is-waiting');
      clock = Math.max(clock, LIVE_FROM);
      if (toDust(picture)) {
        isDust = true;
        frame.classList.add('is-dust');
      } else {
        video.poster = picture.src;
        video.removeAttribute('src');
        video.load();
      }
    };
    if (sharpReady()) use();
    else {
      picture.addEventListener('load', use, { once: true });
      loadSharpPicture();
    }
  };
  video.addEventListener('error', finishWithoutFilm);
  video.addEventListener('playing', () => {
    frame.classList.remove('is-waiting');
    layout(); // (this script runs early – the headline's dot may only have been added since)
  });

  // The film starts only once it has loaded completely (it is short): started as soon as its first
  // seconds were there, it kept stopping for a moment to load the rest on a phone network. At the
  // latest after 6 s it starts anyway. Meanwhile its first frame shows (poster above). The project
  // films further down wait for this too (lazy-media.js), so they do not take its bandwidth.
  const loaded = new Promise((resolve) => {
    if (still) return resolve();
    let settled = false;
    const ready = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const whenPlayable = () => {
      if (video.readyState >= 3) return ready();
      video.addEventListener('canplay', ready, { once: true });
      setTimeout(ready, 3000);
    };
    const control = 'AbortController' in window ? new AbortController() : null;
    // too slow (or blocked): stream it the normal way after all
    const fallback = setTimeout(() => {
      control?.abort();
      if (!video.src) { video.src = filmUrl; whenPlayable(); }
    }, phone ? 3000 : 6000);
    fetch(filmUrl, control ? { signal: control.signal } : {})
      .then((response) => (response.ok ? response.blob() : Promise.reject()))
      .then((blob) => {
        clearTimeout(fallback);
        if (video.src) return;
        // with a stated type – Safari does not play a blob of unknown type
        video.src = URL.createObjectURL(blob.type === 'video/mp4' ? blob : new Blob([blob], { type: 'video/mp4' }));
        whenPlayable();
      })
      .catch(() => {
        if (!video.src) {
          clearTimeout(fallback);
          video.src = filmUrl;
          whenPlayable();
        }
      });
  });
  loaded.then(() => window.dispatchEvent(new Event('maach:hero-video-ready')));
  window.maachHeroVideo = loaded;

  // play once when the hero is in view (and the film is loaded); draw and turn only while visible
  let started = false;
  const show = (inView) => {
    visible = inView;
    if (!inView) return;
    run();
    if (started) return;
    started = true;
    loaded.then(() => {
      const p = video.play();
      if (p && p.catch) p.catch(finishWithoutFilm);
      // watch it run: if it stops moving (stalls) it gets one more push, then the picture takes over
      let lastTime = -1;
      let stuck = 0;
      let nudged = false;
      const watch = setInterval(() => {
        if (finished || video.ended) return clearInterval(watch);
        if (video.currentTime > lastTime + 0.05) {
          lastTime = video.currentTime;
          stuck = 0;
          return;
        }
        stuck += 1;
        if (stuck === (phone ? 2 : 3) && !nudged) {
          nudged = true;
          const again = video.play();
          if (again && again.catch) again.catch(() => {});
        } else if (stuck >= (phone ? 3 : 6)) {
          clearInterval(watch);
          finishWithoutFilm();
        }
      }, 1000);
    });
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => show(entries.some((e) => e.isIntersecting)), { threshold: 0 }).observe(frame);
  } else show(true);
  // scrolling while the video still runs: it fades out with the scroll too
  window.addEventListener('scroll', () => {
    if (!isDust) video.style.opacity = String(1 - Math.min(1, Math.max(0, (scrollShare() - 0.35) / 0.65)));
  }, { passive: true });
})();
