/* maach.studio – about portrait: the picture of light points flows together out of particle
   streams. Every light point of the picture is one particle. They come in from the upper left as
   fine waving strands (all points of a picture line gather on one strand, which weaves in the
   depth); the right side of the picture is together first, the front moves to the left, and at
   last the left half of the face flows together out of the streams – halfway it looks like a face
   that is half solid and half blowing away. Every particle lands softly and exactly on its point
   of the picture, then the picture itself takes over. Extra spray rides along and fades out.
   WebGL (one draw call, the motion runs on the GPU); without WebGL or with "reduce motion" the
   picture simply shows. A tiny script in <head> hides the picture until then
   (html.portrait-forming, fallback 6 s). */
(() => {
  const root = document.documentElement;
  window.maachPortraitForm = true; // the head fallback leaves the picture to this script
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    root.classList.remove('portrait-forming');
  };
  const picture = document.querySelector('.about-hero .portrait-freelancer-frau img[data-lens]');
  if (!picture || !root.classList.contains('portrait-forming')
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return release();
  const frame = picture.closest('.portrait-freelancer-frau');

  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-form-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  });
  if (!gl) return release();

  const REACH = 0.24;   // distance still to go = REACH × picture width × (time still to go)^1.5
  const SPACING = 18;   // picture lines per strand, px of the picture
  const FIRST = 0.5;    // the right edge is together after … s
  const SWEEP = 2.2;    // … and the front needs … s to the left edge
  const TAU = Math.PI * 2;

  const vertex = `
    attribute vec2 aTarget;   // its point of the picture, px from the centre (y down)
    attribute vec4 aFlow;     // arrival time, place across the strand, depth, random
    attribute vec2 aSeed;     // random 0..1, kind (1 = lands on the picture, 0 = spray)
    uniform float uTime, uW, uH, uScale, uTotal;
    uniform vec2 uCentre, uRes;
    varying float vAlpha;
    varying float vRound;
    const float TAU = 6.28318531;
    float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    void main() {
      // the distance still to go: far out it closes fast, at the end the point lands softly
      float age = max(0.0, aFlow.x - uTime);
      float dist = ${REACH.toFixed(2)} * uW * pow(age, 1.5);
      float x = aTarget.x - dist;                     // the streams come in from the left
      float away = smoothstep(0.0, 0.25 * uW, dist);  // 0 at home: it lands exactly
      // every ${SPACING} lines of the picture form one strand: far out their points gather on it;
      // it waves and rises to the upper left – one curve in space, so a strand reads as a line
      float yN = aTarget.y + 0.5 * uH;
      float row = floor(yN / ${SPACING.toFixed(1)});
      // the waves change only slowly down the picture (over bands of 160 px): neighbouring lines
      // move almost alike and never fold over each other – folding drew bright stripes
      float band = yN / 160.0;
      float bf = smoothstep(0.0, 1.0, fract(band));
      float hs = mix(hash(floor(band) + 1.0), hash(floor(band) + 2.0), bf);
      float far = smoothstep(0.0, 0.7 * uW, dist);
      // far out, left of the face, the points gather into strands, which get wider and smokier
      float strandY = (row + 0.5) * ${SPACING.toFixed(1)} - 0.5 * uH + (aFlow.y - 0.5) * ${SPACING.toFixed(1)} * (1.0 + 1.6 * far);
      float gather = smoothstep(0.45 * uW, 0.95 * uW, dist);
      float phase = yN * 0.0025 + hs * 0.5;
      float k1 = TAU / (uW * 1.25);
      float k2 = TAU / (uW * 0.45);
      float k3 = TAU / (uW * 0.18);
      float amp = (0.06 + 0.04 * hs) * uW * clamp(0.35 - x / uW, 0.35, 1.5) * away;
      float wave = amp * (sin(x * k1 + phase) + 0.3 * sin(x * k2 + phase * 1.7) + 0.1 * sin(x * k3 + phase * 2.3));
      float rise = 0.28 * max(0.0, -0.15 * uW - x) * away;
      float scatter = (aFlow.w - 0.5) * 0.08 * dist; // spray breaking away from the strands
      float y = mix(aTarget.y, strandY, gather) + wave - rise + scatter;
      // the strands weave in the depth
      float z = away * uW * 0.3 * sin(x * k2 * 0.7 + yN * 0.002 + hs) + (aFlow.z - 0.5) * 0.06 * dist;
      float D = 2.4 * uH;
      float persp = clamp(D / max(D + z, 0.3 * D), 0.0, 2.0);
      vec2 screen = uCentre + vec2(x, y) * persp * uScale;
      gl_Position = vec4(screen.x / uRes.x * 2.0 - 1.0, 1.0 - screen.y / uRes.y * 2.0, 0.0, 1.0);
      // whole pixels, so a dot stays a square dot on every graphics chip; a dot larger than one
      // pixel covers the next whole pixel block and gets the share of its area as light – drawn
      // even a little larger than 1:1, the dots leave no empty pixel rows (that showed as a grid
      // of fine lines), and the light stays exactly that of the scaled picture
      float size = uScale * persp;
      float px = max(1.0, ceil(size));
      float pxEnd = max(1.0, ceil(uScale));
      float cover = (size * size) / (px * px);
      float coverEnd = (uScale * uScale) / (pxEnd * pxEnd);
      gl_PointSize = px;
      vRound = px >= 3.0 ? 1.0 : 0.0;
      // light: the streams a little dimmer than the picture and fading out far away (they thin
      // out like smoke instead of ending at the canvas), near strands brighter, calm shimmer
      float glow = mix(1.0, 0.62, far) * clamp(persp * 1.2 - 0.2, 0.5, 1.2) * (1.0 - smoothstep(0.55 * uW, 1.05 * uW, dist));
      float shimmer = 1.0 - 0.15 * far * (0.5 + 0.5 * sin(uTime * 3.0 + aSeed.x * 40.0));
      float light = cover * glow * shimmer;
      float landed = mix(coverEnd, light, away);
      // spray: rides the streams, fades before it would land, gone well before the end
      float spray = light * 0.75 * smoothstep(0.03 * uW, 0.3 * uW, dist) * (1.0 - smoothstep(0.55, 0.85, uTime / uTotal));
      float appear = smoothstep(0.0, 0.35, uTime);
      // no cut line where the streams reach past the canvas: they fade out towards every side –
      // on the left, where they come from, over a third of the width (out of the dark)
      float roomX = min(screen.x / (uRes.x * 0.33), (uRes.x - screen.x) / (uRes.x * 0.09));
      float roomY = min(screen.y, uRes.y - screen.y) / (uRes.y * 0.09);
      float edge = smoothstep(0.0, 1.0, min(roomX, roomY));
      vAlpha = appear * edge * mix(spray, landed, aSeed.y);
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    varying float vRound;
    void main() {
      float d = length(gl_PointCoord - 0.5);       // only larger points are round and soft
      float soft = mix(1.0, 1.0 - smoothstep(0.3, 0.5, d), vRound);
      gl_FragColor = vec4(vec3(vAlpha * soft), vAlpha * soft);
    }`;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, vertex);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!vs || !fs) return release();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return release();
  gl.useProgram(program);
  const u = (name) => gl.getUniformLocation(program, name);
  const uniforms = {
    time: u('uTime'), w: u('uW'), h: u('uH'), scale: u('uScale'), total: u('uTotal'),
    centre: u('uCentre'), res: u('uRes'),
  };

  let count = 0;
  let total = 0;
  let natural = { w: 1024, h: 1536 };

  // The particles: every light point of the picture, plus 45 % spray along the streams.
  const build = () => {
    natural = { w: picture.naturalWidth, h: picture.naturalHeight };
    const { w, h } = natural;
    const read = document.createElement('canvas');
    read.width = w;
    read.height = h;
    const context = read.getContext('2d', { willReadFrequently: true });
    context.drawImage(picture, 0, 0);
    const data = context.getImageData(0, 0, w, h).data;
    const points = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4] > 127) points.push(x, y);
      }
    }
    const dots = points.length / 2;
    if (!dots) return false;
    const spray = Math.round(dots * 0.45);
    count = dots + spray;
    const values = new Float32Array(count * 8);
    let latest = 0;
    for (let i = 0; i < count; i++) {
      const isDot = i < dots;
      const k = (isDot ? i : Math.floor(Math.random() * dots)) * 2;
      let x = points[k] + 0.5;
      let y = points[k + 1] + 0.5;
      if (!isDot) {
        x += (Math.random() - 0.5) * 0.12 * w;
        y += (Math.random() - 0.5) * 0.06 * h;
      }
      // the front moves from the right edge to the left one – wavy and loose, never a straight
      // line through the face; spray comes later and further out
      const v = y / h;
      const bend = 0.09 * Math.sin(v * TAU * 1.3 + 0.7) + 0.05 * Math.sin(v * TAU * 3.1 + 2.1);
      const order = Math.min(1, Math.max(0, 1 - x / w + bend));
      const arrival = isDot
        ? FIRST + SWEEP * order + 0.7 * Math.random() ** 1.5
        : FIRST + 0.4 + SWEEP * order + 1.2 * Math.random();
      if (isDot) latest = Math.max(latest, arrival);
      const o = i * 8;
      values[o] = x - w / 2;
      values[o + 1] = y - h / 2;
      values[o + 2] = arrival;
      values[o + 3] = Math.random(); // place across its strand
      values[o + 4] = Math.random(); // depth
      values[o + 5] = Math.random(); // scatter away from the strand
      values[o + 6] = Math.random();
      values[o + 7] = isDot ? 1 : 0;
    }
    total = latest + 0.1;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
    const attribute = (name, size, offset) => {
      const loc = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, offset * 4);
    };
    attribute('aTarget', 2, 0);
    attribute('aFlow', 4, 2);
    attribute('aSeed', 2, 6);
    gl.uniform1f(uniforms.w, w);
    gl.uniform1f(uniforms.h, h);
    gl.uniform1f(uniforms.total, total);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); // light adds up where particles cross
    return true;
  };

  // The canvas reaches beyond the picture (the swarm is wider than it), within the window width.
  const layout = () => {
    const box = picture.getBoundingClientRect();
    const host = frame.getBoundingClientRect();
    const viewport = root.clientWidth;
    const left = Math.max(box.left - box.width * 0.45, 0);
    const right = Math.min(box.right + box.width * 0.45, viewport);
    // not under the fixed navigation (it would cut the swarm off in a straight line)
    const nav = document.querySelector('.site-nav');
    const navBottom = nav && /fixed|sticky/.test(getComputedStyle(nav).position) ? nav.getBoundingClientRect().bottom : -Infinity;
    const top = Math.max(box.top - box.height * 0.14, navBottom);
    const height = box.bottom + box.height * 0.14 - top;
    const width = Math.max(1, right - left);
    // one canvas pixel = one pixel of the picture: the landed particles are exactly the picture,
    // and the browser scales the canvas just like it scales the picture – no grid of empty pixel
    // rows, no strokes, no step in the light at the hand-over
    const ratio = Math.min(3, Math.max(0.75, natural.w / box.width));
    canvas.style.left = `${left - host.left}px`;
    canvas.style.top = `${top - host.top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const scale = (box.width * ratio) / natural.w;
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform2f(uniforms.centre, (box.left + box.width / 2 - left) * ratio, (box.top + box.height / 2 - top) * ratio);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
  };

  let time = 0;
  let last = 0;
  let frameId = 0;
  const finish = () => {
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', layout);
    // the picture fades in while the landed particles fade out (same 0.6 s): an even hand-over,
    // no flash of double brightness
    release();
    canvas.classList.add('is-done');
    window.setTimeout(() => {
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }, 850);
  };
  const draw = (now) => {
    // steady time, also after a hidden tab: at most 1/20 s per frame
    time += last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    const t = Math.min(time, total);
    gl.uniform1f(uniforms.time, t);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
    if (time >= total) return finish();
    frameId = requestAnimationFrame(draw);
  };

  const start = () => {
    try {
      if (!build()) return release();
    } catch {
      return release();
    }
    frame.append(canvas);
    layout();
    window.addEventListener('resize', layout, { passive: true });
    canvas.addEventListener('webglcontextlost', finish, { once: true });
    window.setTimeout(() => { if (!released) finish(); }, (total + 6) * 1000); // never stay hidden
    frameId = requestAnimationFrame(draw);
  };

  const ready = () => new Promise((resolve, reject) => {
    if (picture.complete && picture.naturalWidth) return resolve();
    picture.addEventListener('load', resolve, { once: true });
    picture.addEventListener('error', reject, { once: true });
  });
  // It starts once the picture is loaded and in view.
  const inView = () => new Promise((resolve) => {
    if (!('IntersectionObserver' in window)) return resolve();
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        resolve();
      }
    }, { threshold: 0.2 });
    observer.observe(frame);
  });
  Promise.all([ready(), inView()]).then(() => window.setTimeout(start, 150), release);
})();
