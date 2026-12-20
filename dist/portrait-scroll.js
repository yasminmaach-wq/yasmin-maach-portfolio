/* maach.studio – about portrait: scrolling down dissolves the picture of light points into dust,
   like the hands on the projects page; scrolling back up forms it again. Every light point of the
   picture is one particle; at the top of the page the particles lie exactly on the picture (one
   canvas pixel = one picture pixel), so the hand-over to the real picture shows no step.
   WebGL, built on the first scroll only; off for "reduce motion" and without WebGL. */
(() => {
  const picture = document.querySelector('.about-hero .portrait-freelancer-frau img[data-lens]');
  if (!picture || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  const hero = picture.closest('.about-hero') || document.body;
  const frame = picture.closest('.portrait-freelancer-frau');
  const host = picture.offsetParent || picture.parentElement; // also holds the colour paint layer

  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-scroll-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;

  const vertex = `
    attribute vec2 aPos;   // its point of the picture, px
    attribute float aSeed;
    uniform vec2 uRes, uOrigin;
    uniform float uScale, uScroll, uPt, uReach;
    varying float vAlpha;
    void main() {
      vec2 p = aPos;
      float ang = aSeed * 6.2831;
      // the points drift apart into dust (and come back on the way up)
      float s = uScroll * uScroll;
      p += vec2(cos(ang * 1.7 + aPos.y * 0.013), sin(ang * 1.3 + aPos.x * 0.011) - 0.5) * (90.0 + 220.0 * aSeed) * uReach * s;
      vec2 screen = uOrigin + p * uScale;
      gl_Position = vec4(screen.x / uRes.x * 2.0 - 1.0, 1.0 - screen.y / uRes.y * 2.0, 0.0, 1.0);
      gl_PointSize = uPt * (1.0 + 1.2 * s * aSeed);
      vAlpha = 1.0 - smoothstep(0.35, 1.0, uScroll);
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    void main() { gl_FragColor = vec4(vec3(vAlpha), vAlpha); }`;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, vertex);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const u = Object.fromEntries(['uRes', 'uOrigin', 'uScale', 'uScroll', 'uPt', 'uReach'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let count = 0;
  let natural = { w: 1, h: 1 };
  const build = () => {
    natural = { w: picture.naturalWidth, h: picture.naturalHeight };
    const read = document.createElement('canvas');
    read.width = natural.w;
    read.height = natural.h;
    const context = read.getContext('2d', { willReadFrequently: true });
    context.drawImage(picture, 0, 0);
    const data = context.getImageData(0, 0, natural.w, natural.h).data;
    const out = [];
    for (let y = 0; y < natural.h; y++) {
      for (let x = 0; x < natural.w; x++) {
        if (data[(y * natural.w + x) * 4] > 127) out.push(x + 0.5, y + 0.5, Math.random());
      }
    }
    count = out.length / 3;
    if (!count) return false;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'aPos');
    const seed = gl.getAttribLocation(program, 'aSeed');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(seed);
    gl.vertexAttribPointer(seed, 1, gl.FLOAT, false, 12, 8);
    return true;
  };

  // The canvas reaches beyond the picture (the dust drifts out of it), within the window width.
  const layout = () => {
    const box = picture.getBoundingClientRect();
    const base = frame.getBoundingClientRect();
    const viewport = root.clientWidth;
    const left = Math.max(box.left - box.width * 0.4, 0);
    const right = Math.min(box.right + box.width * 0.4, viewport);
    const top = box.top - box.height * 0.25;
    const height = box.height * 1.5;
    const width = Math.max(1, right - left);
    const ratio = Math.min(3, Math.max(0.75, natural.w / box.width)); // one canvas pixel = one picture pixel
    canvas.style.left = `${left - base.left}px`;
    canvas.style.top = `${top - base.top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const scale = (box.width * ratio) / natural.w;
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform2f(u.uOrigin, (box.left - left) * ratio, (box.top - top) * ratio);
    gl.uniform1f(u.uScale, scale);
    gl.uniform1f(u.uPt, Math.max(1, Math.ceil(scale)));
    gl.uniform1f(u.uReach, natural.w / 700); // the drift scales with the picture
  };

  const share = () => Math.min(1, Math.max(0, window.scrollY / ((hero.offsetHeight || window.innerHeight) * 0.6)));

  let built = false;
  let shown = false;
  let frameId = 0;
  const show = (on) => {
    if (on === shown) return;
    shown = on;
    canvas.style.opacity = on ? '1' : '0';
    // the real picture (and the colour painted into it) steps back while the dust is shown
    picture.style.transition = 'none';
    picture.style.opacity = on ? '0' : '';
    const paint = host.querySelector('.portrait-lens-colour');
    if (paint) paint.style.visibility = on ? 'hidden' : '';
  };
  const draw = () => {
    frameId = 0;
    const s = share();
    if (s <= 0.001) return show(false);
    show(true);
    gl.uniform1f(u.uScroll, s);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };
  const schedule = () => {
    if (root.classList.contains('portrait-forming')) return; // the picture is still forming
    if (!built) {
      if (!picture.complete || !picture.naturalWidth) return;
      try {
        if (!build()) return;
      } catch {
        return;
      }
      built = true;
      frame.append(canvas);
      layout();
    }
    if (!frameId) frameId = requestAnimationFrame(draw);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { if (built) { layout(); schedule(); } }, { passive: true });
  canvas.addEventListener('webglcontextlost', () => { show(false); canvas.remove(); }, { once: true });
})();
