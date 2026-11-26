/* maach.studio – contact page: below the form a landscape of light points forms. Rolling dunes
   (seen from slightly above, they grow brighter along their crests where the eye glides over
   them), a sky with a few stars, and on a crest two figures of light points who reach out their
   hands to each other – one bright and solid, one faint and blowing away; where their hands
   almost touch, a soft cloud of light sparkles: contact.
   It forms when it scrolls into view: the dunes roll in from the front to the horizon, then the
   figures condense out of loose points, last the light between the hands sparkles up. Afterwards
   everything stays gently alive (the dunes breathe, the faint figure keeps drifting, the stars
   twinkle; with a mouse the view shifts a little). Out of view it rests. WebGL, one draw call;
   with "reduce motion" the finished picture shows, without WebGL the band is hidden. */
(() => {
  const host = document.querySelector('.contact-scene');
  if (!host) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
  });
  if (!gl) {
    host.hidden = true;
    return;
  }
  host.append(canvas);
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---- the world (metres): camera at x 0, height EYE, looking slightly down along +z ----------
  const EYE = 0.6;
  const PITCH = 0.2; // the dunes and figures sit high in the band: little empty sky
  const FOV = 38 * Math.PI / 180; // vertical
  const NEAR = 2.2;
  const FAR = 70;
  const TAU = Math.PI * 2;
  const rand = (() => { // seeded, so the landscape is the same on every visit
    let s = 20261124;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand());
  const ground = (x, z) => -1.15
    + 0.75 * Math.sin(0.28 * x + 0.16 * z + 0.6)
    + 0.48 * Math.sin(-0.17 * x + 0.31 * z + 2.0)
    + 0.2 * Math.sin(0.55 * x - 0.42 * z + 1.1)
    + 0.022 * z * Math.sin(0.07 * x + 0.05 * z + 0.4);
  const slope = (x, z) => { // the ground's normal, for how steeply the eye glides over it
    const d = 0.05;
    const gx = (ground(x + d, z) - ground(x - d, z)) / (2 * d);
    const gz = (ground(x, z + d) - ground(x, z - d)) / (2 * d);
    const n = Math.hypot(gx, 1, gz);
    return [-gx / n, 1 / n, -gz / n];
  };

  // the two figures: bright one in front, faint one a little behind and to the left
  const bright = { x: 0.5, z: 5.0 };
  const faint = { x: -1.2, z: 5.5 };
  bright.y = ground(bright.x, bright.z);
  faint.y = ground(faint.x, faint.z);
  const handBright = [bright.x - 0.76, bright.y + 1.32, bright.z];
  const handFaint = [faint.x + 0.76, faint.y + 1.32, faint.z];

  // A standing figure seen from behind, one arm reaching out to the left (metres, feet at 0).
  const silhouette = () => {
    const S = 200; // px per metre
    const c = document.createElement('canvas');
    c.width = 380;
    c.height = 390;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.translate(220, 380);
    g.scale(S, -S);
    g.fillStyle = g.strokeStyle = '#fff';
    g.lineCap = g.lineJoin = 'round';
    const dot = (x, y, rx, ry = rx) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, TAU);
      g.fill();
    };
    // a limb: tapered from joint to joint, rounded at every joint
    const limb = (pts, widths) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        const nx = -(y2 - y1) / len;
        const ny = (x2 - x1) / len;
        const w1 = widths[i] / 2;
        const w2 = widths[i + 1] / 2;
        g.beginPath();
        g.moveTo(x1 + nx * w1, y1 + ny * w1);
        g.lineTo(x2 + nx * w2, y2 + ny * w2);
        g.lineTo(x2 - nx * w2, y2 - ny * w2);
        g.lineTo(x1 - nx * w1, y1 - ny * w1);
        g.closePath();
        g.fill();
        dot(x1, y1, w1);
        dot(x2, y2, w2);
      }
    };
    // smooth outline through points (curves through the midpoints)
    const outline = (pts) => {
      g.beginPath();
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const start = mid(pts[pts.length - 1], pts[0]);
      g.moveTo(start[0], start[1]);
      for (let i = 0; i < pts.length; i++) {
        const m = mid(pts[i], pts[(i + 1) % pts.length]);
        g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]);
      }
      g.closePath();
      g.fill();
    };
    dot(0, 1.635, 0.09, 0.112);                                       // head
    limb([[0, 1.48], [0, 1.56]], [0.08, 0.075]);                      // neck
    outline([[-0.07, 1.5], [-0.2, 1.46], [-0.225, 1.38], [-0.17, 1.13], [-0.14, 0.99],
      [-0.17, 0.87], [0.17, 0.87], [0.14, 0.99], [0.17, 1.13], [0.225, 1.38], [0.2, 1.46], [0.07, 1.5]]); // torso
    limb([[-0.09, 0.9], [-0.095, 0.48], [-0.1, 0.07]], [0.15, 0.1, 0.07]);   // legs
    limb([[0.09, 0.9], [0.095, 0.48], [0.1, 0.07]], [0.15, 0.1, 0.07]);
    dot(-0.11, 0.035, 0.055, 0.03);                                   // feet
    dot(0.11, 0.035, 0.055, 0.03);
    limb([[0.19, 1.4], [0.235, 1.12], [0.255, 0.88]], [0.09, 0.065, 0.05]); // the arm that hangs
    dot(0.26, 0.83, 0.033, 0.05);
    limb([[-0.19, 1.4], [-0.45, 1.36], [-0.69, 1.33]], [0.09, 0.065, 0.05]); // the arm that reaches out
    dot(-0.735, 1.325, 0.05, 0.03);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    return (count) => {
      const out = [];
      while (out.length < count * 2) {
        const px = rand() * c.width;
        const py = rand() * c.height;
        if (data[((py | 0) * c.width + (px | 0)) * 4 + 3] > 128) out.push((px - 220) / S, (380 - py) / S);
      }
      return out;
    };
  };

  // ---- the particles -------------------------------------------------------------------------
  // kinds: 0 dune, 1 bright figure, 2 faint figure, 3 stream between the hands, 4 star
  const values = [];
  const push = (tx, ty, tz, sx, sy, sz, delay, kind, seed) => values.push(tx, ty, tz, sx, sy, sz, delay, kind, seed);
  const DUNES = 70000;
  for (let i = 0; i < DUNES; i++) {
    const share = rand();
    const z = NEAR * (FAR / NEAR) ** share; // even on screen: as many near as far
    const half = z * 1.15 + 1.5;
    const x = (rand() * 2 - 1) * half;
    const y = ground(x, z);
    // where the eye glides flat over a slope, the points crowd on screen: they get dimmer there,
    // so the crests glow softly instead of drawing glaring lines
    const n = slope(x, z);
    const vx = x;
    const vy = y - EYE;
    const vl = Math.hypot(vx, vy, z);
    const facing = Math.abs((n[0] * vx + n[1] * vy + n[2] * z) / vl);
    const light = 0.45 + 0.55 * Math.min(1, facing * 3.0);
    const delay = 0.05 + share * 1.7 + rand() * 0.3; // the dunes roll in from the front
    push(x, y, z, x + gauss() * 0.12, y - 0.45 - rand() * 0.5, z + gauss() * 0.12, delay, 0, light);
  }
  const figure = silhouette();
  const place = (who, count, kind, from) => {
    const pts = figure(count);
    const mirror = kind === 2 ? -1 : 1; // the faint one faces the other way: its arm reaches right
    for (let i = 0; i < count; i++) {
      const x = who.x + pts[i * 2] * mirror;
      const y = who.y + pts[i * 2 + 1];
      const z = who.z + gauss() * 0.05;
      const r = 0.5 + rand() * 1.3; // condenses out of a loose cloud round it
      const a = rand() * TAU;
      const b = Math.acos(rand() * 2 - 1);
      push(x, y, z, x + r * Math.sin(b) * Math.cos(a), y + r * Math.cos(b) * 0.7 + 0.3, z + r * Math.sin(b) * Math.sin(a), from + rand() * 0.8, kind, rand());
    }
  };
  place(bright, 6200, 1, 1.5);
  place(faint, 4000, 2, 2.0);
  for (let i = 0; i < 700; i++) push(0, 0, 0, 0, 0, 0, 3.4 + rand() * 0.5, 3, rand());
  for (let i = 0; i < 900; i++) {
    const z = 75;
    const x = (rand() * 2 - 1) * z * 1.05;
    const y = 3 + rand() ** 0.8 * z * 0.4; // above the far dunes (points do not hide each other)
    push(x, y, z, x, y, z, rand() * 3, 4, rand());
  }
  const count = values.length / 9;
  const TOTAL = 4.4; // the picture has formed

  const vertex = `
    attribute vec3 aTarget;
    attribute vec3 aStart;
    attribute vec3 aInfo;      // delay, kind, seed
    uniform float uTime, uClock, uAspect, uDpr, uCamX, uLive, uSize, uLight;
    uniform vec3 uHandA, uHandB;
    uniform vec4 uFeet;        // x, z of both figures
    varying float vAlpha;
    varying float vRound;
    const float TAU = 6.28318531;
    void main() {
      float kind = aInfo.y;
      float seed = aInfo.z;
      float dur = kind < 0.5 ? 1.4 : 1.7;
      float p = clamp((uTime - aInfo.x) / dur, 0.0, 1.0);
      float e = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
      vec3 pos = mix(aStart, aTarget, e);
      float alpha = 1.0;
      if (kind < 0.5) {
        // the dunes breathe – calm round the figures, so they stand firm
        float calm = smoothstep(1.2, 4.0, min(distance(pos.xz, uFeet.xy), distance(pos.xz, uFeet.zw)));
        pos.y += uLive * calm * (0.07 * sin(0.45 * pos.x + 0.3 * pos.z - 0.55 * uClock) + 0.04 * sin(-0.3 * pos.x + 0.5 * pos.z - 0.4 * uClock));
        alpha = seed * smoothstep(0.0, 0.6, p); // seed = its light (see above)
      } else if (kind < 1.5) {
        alpha = smoothstep(0.0, 0.5, p);
      } else if (kind < 2.5) {
        // the faint figure keeps blowing away to the upper left, and forms again
        alpha = 0.42 * smoothstep(0.0, 0.5, p);
        if (seed < 0.3) {
          float f = fract(uClock * 0.11 + seed * 9.7);
          pos += uLive * vec3(-0.95, 0.38, 0.25) * f * f * (0.6 + seed * 2.0);
          alpha *= 1.0 - uLive * f;
        }
      } else if (kind < 3.5) {
        // the stream of light between the hands
        // where the hands almost touch: a soft, sparkling cloud of light (no line)
        vec3 mid = mix(uHandA, uHandB, 0.5);
        vec3 dir = vec3(fract(seed * 13.1) - 0.5, fract(seed * 71.7) - 0.5, fract(seed * 37.3) - 0.5);
        float r = 0.06 + 0.14 * fract(seed * 5.3) * fract(seed * 5.3);
        float a = seed * 40.0 + uClock * (0.3 + seed * 0.5);
        pos = mid + normalize(dir + 0.001) * r * (0.8 + 0.2 * sin(a)) + vec3(0.0, 0.03 * sin(a * 0.7), 0.0);
        alpha = 0.3 * (1.0 - r / 0.2) * (0.6 + 0.4 * sin(a * 2.0)) * smoothstep(0.0, 0.6, p);
      } else {
        alpha = smoothstep(0.0, 1.0, p) * (0.15 + 0.35 * seed * seed) * (0.75 + 0.25 * sin(uClock * (1.0 + seed * 2.0) + seed * 40.0));
      }
      // camera: a little to the side with the mouse, looking slightly down
      vec3 v = pos - vec3(uCamX, ${EYE.toFixed(2)}, 0.0);
      float cp = cos(${PITCH.toFixed(3)});
      float sp = sin(${PITCH.toFixed(3)});
      float zc = v.z * cp - v.y * sp;
      float yc = v.y * cp + v.z * sp;
      float f = ${(1 / Math.tan(FOV / 2)).toFixed(4)};
      vec2 ndc = vec2(v.x * f / (zc * uAspect), yc * f / zc);
      gl_Position = zc > 0.3 ? vec4(ndc, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
      // near points larger, far ones smaller and dimmer (their light shrinks with their area)
      float size = 10.0 / max(zc, 0.3);
      if (kind > 0.5 && kind < 3.5) size = 9.0 / max(zc, 0.3); // the figures: fine points, not a flat shape
      if (kind > 3.5) size = 1.0 + seed * 0.8;
      size *= uSize; // a smaller band: smaller points …
      // in real screen pixels: at least one, the light shrinks with a point below one pixel
      float dev = size * uDpr;
      float px = clamp(dev, 1.0, 2.6 * uDpr);
      alpha *= dev < 1.0 ? max(dev * dev, 0.12) : 1.0;
      if (kind < 0.5) alpha *= 1.0 - 0.7 * smoothstep(22.0, 65.0, zc);
      // the band melts into the page above and the footer below
      alpha *= smoothstep(-1.0, -0.7, ndc.y) * (1.0 - smoothstep(0.9, 1.0, ndc.y));
      gl_PointSize = px;
      vRound = px > 2.5 ? 1.0 : 0.0;
      vAlpha = alpha * uLight; // … and less light, so it does not clump white
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    varying float vRound;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float soft = mix(1.0, 1.0 - smoothstep(0.25, 0.5, d), vRound);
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
  if (!vs || !fs) {
    host.hidden = true;
    return;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    host.hidden = true;
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
  [['aTarget', 3, 0], ['aStart', 3, 3], ['aInfo', 3, 6]].forEach(([name, size, offset]) => {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, offset * 4);
  });
  const u = (name) => gl.getUniformLocation(program, name);
  const uniforms = {
    time: u('uTime'), clock: u('uClock'), aspect: u('uAspect'), dpr: u('uDpr'), camX: u('uCamX'), live: u('uLive'),
    size: u('uSize'), light: u('uLight'),
  };
  gl.uniform3f(u('uHandA'), ...handBright);
  gl.uniform3f(u('uHandB'), ...handFaint);
  gl.uniform4f(u('uFeet'), bright.x, bright.z, faint.x, faint.z);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 3); // the real pixel density: fine points
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.aspect, w / Math.max(1, h));
    gl.uniform1f(uniforms.dpr, ratio);
    // the same particles on a smaller band would crowd: points shrink with the band's height and
    // the light with the rest of the crowding (measured against the desktop band, 1440 × 461)
    const size = Math.min(1, Math.max(0.4, h / 461));
    gl.uniform1f(uniforms.size, size);
    gl.uniform1f(uniforms.light, Math.min(1, Math.max(0.3, (w * h) / (1440 * 461) / (size * size))));
  };

  let started = false;
  let visible = false;
  let time = 0;   // since it began to form (s)
  let last = 0;
  let frameId = 0;
  let camX = 0;
  let camTarget = 0;
  const render = (t, clock, live) => {
    gl.uniform1f(uniforms.time, t);
    gl.uniform1f(uniforms.clock, clock);
    gl.uniform1f(uniforms.live, live);
    gl.uniform1f(uniforms.camX, camX);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };
  const tick = (now) => {
    frameId = 0;
    if (!visible) return;
    time += last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    camX += (camTarget - camX) * 0.05;
    // after forming, the gentle life fades in
    render(time, time, Math.min(1, Math.max(0, (time - TOTAL + 1.2) / 1.5)));
    frameId = requestAnimationFrame(tick);
  };
  const run = () => {
    if (still) return render(99, 0, 0);
    if (!frameId) {
      last = 0;
      frameId = requestAnimationFrame(tick);
    }
  };

  resize();
  window.addEventListener('resize', () => {
    resize();
    if (still && started) render(99, 0, 0);
  }, { passive: true });
  if (finePointer && !still) {
    window.addEventListener('pointermove', (event) => {
      camTarget = (event.clientX / window.innerWidth - 0.5) * 0.6;
    }, { passive: true });
  }
  // It forms the first time a good part of it is in view; out of view it rests.
  const observer = new IntersectionObserver((entries) => {
    const entry = entries[entries.length - 1];
    visible = entry.isIntersecting;
    if (!started && entry.intersectionRatio >= 0.3) started = true;
    if (visible && started) run();
  }, { threshold: [0, 0.3] });
  observer.observe(host);
})();
