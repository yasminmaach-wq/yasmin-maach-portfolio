/* maach.studio – projects page: two hands of light points reach out to each other in the dark
   hero, one from above, one from below, until their index fingers almost touch – and between
   their fingertips they hold the full stop of the headline (its turning sphere of light,
   brand-dot.js): two sides coming together, on the point. The hands are 3D bodies (palm, fingers
   with three joints, thumb, wrist, forearm), covered with points like a 3D scan: where the skin
   turns away from the eye the points crowd into bright rims.
   First seconds: veils of smoke drift in from the left; out of them the points stream in and
   settle on the hands, from the forearms to the fingertips, flashing up where they land, while
   the hands move towards each other – until the fingertips hold the full stop. After
   that the hands float gently, and with a mouse the view turns a little. Out of view it rests.
   WebGL, one draw call (plus a faint glow pass); with "reduce motion" the finished picture shows,
   without WebGL nothing is added. */
(() => {
  const intro = document.querySelector('main > header.work-header');
  if (!intro) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'projects-hands';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const TAU = Math.PI * 2;
  const rand = (() => { // seeded: the same hands on every visit
    let s = 1130;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand());
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rotZ = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
  const rotY = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], -v[0] * Math.sin(a) + v[2] * Math.cos(a)];
  const rotX = (v, a) => [v[0], v[1] * Math.cos(a) - v[2] * Math.sin(a), v[1] * Math.sin(a) + v[2] * Math.cos(a)];

  // ---- a hand (metres): x across the palm (thumb at -x), y towards the fingertips, z out of the
  // palm. pose: the bend of every finger joint (towards the palm) and the thumb's three directions.
  const hand = (pose) => {
    const parts = [];
    const ellipsoid = (c, r) => parts.push({ kind: 'e', c, r, area: 4 * Math.PI * ((r[0] * r[1]) ** 1.6 + (r[0] * r[2]) ** 1.6 + (r[1] * r[2]) ** 1.6) ** 0.625 / 3 ** 0.625 });
    const bone = (a, b, ra, rb) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const len = Math.hypot(...d);
      const dir = d.map((v) => v / len);
      const e1 = norm(cross(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const e2 = cross(dir, e1);
      parts.push({ kind: 'c', a, b, ra, rb, d: dir, e1, e2, len, area: Math.PI * (ra + rb) * len + 2 * Math.PI * (ra * ra + rb * rb) });
    };
    ellipsoid([0, 0.002, 0], [0.042, 0.05, 0.015]);                         // palm
    bone([-0.031, 0.04, -0.001], [0.029, 0.037, -0.001], 0.0135, 0.0125);  // knuckles
    bone([0, -0.04, -0.002], [0, -0.075, -0.004], 0.024, 0.022);            // wrist
    bone([0, -0.075, -0.004], [0, -0.36, -0.03], 0.022, 0.035);            // forearm
    const fingers = [
      { x: -0.026, splay: -0.08, len: [0.043, 0.026, 0.021], r: [0.0095, 0.0086, 0.0078, 0.0066] },
      { x: -0.008, splay: 0, len: [0.047, 0.029, 0.022], r: [0.0098, 0.0089, 0.008, 0.0068] },
      { x: 0.01, splay: 0.07, len: [0.044, 0.027, 0.021], r: [0.0093, 0.0084, 0.0076, 0.0064] },
      { x: 0.027, splay: 0.15, len: [0.034, 0.021, 0.018], r: [0.0082, 0.0074, 0.0066, 0.0056] },
    ];
    const tips = [];
    fingers.forEach((f, i) => {
      const base = [-Math.sin(f.splay), Math.cos(f.splay), 0];
      let p = [f.x, 0.046, 0];
      let bend = 0;
      const joints = [p];
      for (let k = 0; k < 3; k++) {
        bend += pose.curl[i][k];
        const d = add(base.map((v) => v * Math.cos(bend)), [0, 0, 1], Math.sin(bend));
        p = add(p, d, f.len[k]);
        joints.push(p);
      }
      for (let k = 0; k < 3; k++) bone(joints[k], joints[k + 1], f.r[k], f.r[k + 1]);
      tips.push(add(p, norm([p[0] - joints[2][0], p[1] - joints[2][1], p[2] - joints[2][2]]), f.r[3] * 0.9));
    });
    let t = [-0.03, -0.022, 0.008];
    const tl = [0.042, 0.032, 0.026];
    const tr = [0.016, 0.0125, 0.0105, 0.0088];
    pose.thumb.forEach((dir, k) => {
      const next = add(t, norm(dir), tl[k]);
      bone(t, next, tr[k], tr[k + 1]);
      t = next;
    });
    const inside = (q, part) => {
      if (part.kind === 'e') return ((q[0] - part.c[0]) / part.r[0]) ** 2 + ((q[1] - part.c[1]) / part.r[1]) ** 2 + ((q[2] - part.c[2]) / part.r[2]) ** 2 < 0.97;
      const v = [q[0] - part.a[0], q[1] - part.a[1], q[2] - part.a[2]];
      const s = Math.max(0, Math.min(1, (v[0] * part.d[0] + v[1] * part.d[1] + v[2] * part.d[2]) / part.len));
      const r = part.ra + (part.rb - part.ra) * s;
      return Math.hypot(v[0] - part.d[0] * part.len * s, v[1] - part.d[1] * part.len * s, v[2] - part.d[2] * part.len * s) < r * 0.985;
    };
    const onSurface = (part) => {
      if (part.kind === 'e') {
        const v = norm([gauss(), gauss(), gauss()]);
        return [part.c[0] + v[0] * part.r[0], part.c[1] + v[1] * part.r[1], part.c[2] + v[2] * part.r[2]];
      }
      const side = Math.PI * (part.ra + part.rb) * part.len;
      let pick = rand() * part.area;
      if (pick < side) {
        const s = rand();
        const r = part.ra + (part.rb - part.ra) * s;
        const phi = rand() * TAU;
        const c = add(part.a, part.d, part.len * s);
        return [0, 1, 2].map((i) => c[i] + r * (Math.cos(phi) * part.e1[i] + Math.sin(phi) * part.e2[i]));
      }
      pick -= side;
      const atStart = pick < 2 * Math.PI * part.ra * part.ra;
      let v = norm([gauss(), gauss(), gauss()]);
      const sign = atStart ? -1 : 1;
      const out = (v[0] * part.d[0] + v[1] * part.d[1] + v[2] * part.d[2]) * sign;
      if (out < 0) v = v.map((x, i) => x - 2 * out * part.d[i] * sign);
      return add(atStart ? part.a : part.b, v, atStart ? part.ra : part.rb);
    };
    const total = parts.reduce((sum, part) => sum + part.area, 0);
    const sample = (count) => {
      const pts = [];
      let guard = count * 20;
      while (pts.length < count && guard-- > 0) {
        let pick = rand() * total;
        let part = parts[0];
        for (const candidate of parts) {
          if (pick < candidate.area) { part = candidate; break; }
          pick -= candidate.area;
        }
        const q = onSurface(part);
        if (parts.some((other) => other !== part && inside(q, other))) continue;
        pts.push(q);
      }
      return pts;
    };
    return { sample, indexTip: tips[0] };
  };

  // the upper hand points down, relaxed, the index finger out; the lower one points up, the
  // thumb spread, the other fingers bent – their index fingertips meet in the middle
  const upper = hand({
    curl: [[0.14, 0.18, 0.12], [0.5, 0.65, 0.4], [0.8, 0.8, 0.5], [1.0, 0.9, 0.5]],
    thumb: [[-0.55, 0.5, 0.65], [-0.2, 0.68, 0.7], [0.05, 0.75, 0.66]],
  });
  const lower = hand({
    curl: [[0.1, 0.14, 0.1], [0.95, 1.0, 0.6], [1.08, 1.02, 0.6], [1.12, 1.0, 0.6]],
    thumb: [[-0.85, 0.42, 0.3], [-0.82, 0.55, 0.15], [-0.7, 0.7, 0.1]],
  });
  const GAP = 0.011;
  const place = (h, down) => {
    // into the world: the upper hand turned upside down and a little to the side, the lower one
    // turned the other way – seen at an angle, as in a scan
    const turn = (v) => (down ? rotY(rotX(rotZ(v, Math.PI), 0.12), -0.55) : rotY(rotX(v, -0.1), 0.6));
    const tip = turn(h.indexTip);
    const shift = [-tip[0], (down ? GAP / 2 : -GAP / 2) - tip[1], -tip[2]];
    return (q) => add(turn(q), shift);
  };
  const toUpper = place(upper, true);
  const toLower = place(lower, false);

  // ---- the particles: target, start (haze), delay, kind (0 upper, 1 lower, 2 light), seed ----
  const values = [];
  const push = (t, s, delay, kind, seed) => values.push(t[0], t[1], t[2], s[0], s[1], s[2], delay, kind, seed);
  const COUNT = 46000;
  [[upper, toUpper, 0], [lower, toLower, 1]].forEach(([h, to, kind]) => {
    for (const q of h.sample(COUNT)) {
      const t = to(q);
      const fromTip = Math.min(1, Math.hypot(t[0], t[1], t[2]) / 0.32); // 0 at the fingertips
      const s = add(t, [gauss() * 0.06, gauss() * 0.06 + (kind ? -0.05 : 0.05), gauss() * 0.06]);
      push(t, s, 0.15 + (1 - fromTip) * 1.6 + rand() * 0.6, kind, rand());
    }
  });
  // (no light of its own between the fingertips: they hold the headline's full stop)
  // Veils of smoke drifting in from the left, as in the reference: thin wavy bands of faint
  // points; they appear from left to right and thin out once the hands stand.
  for (let b = 0; b < 7; b++) {
    const centre = -0.24 + 0.08 * b + gauss() * 0.01;
    const wave = 7 + rand() * 6;
    const tilt = (rand() - 0.5) * 0.5;
    for (let i = 0; i < 2600; i++) {
      const x = -0.4 + 0.8 * rand();
      const y = centre + tilt * x + 0.035 * Math.sin(x * wave + b * 1.7) + gauss() * 0.01 * (1 + 0.8 * Math.sin(x * 4 + b));
      push([x, y, gauss() * 0.04], [0, 0, 0], 0.5 * rand() + (x + 0.4) * 1.1, 2, rand());
    }
  }
  const count = values.length / 9;

  const vertex = `
    attribute vec3 aTarget;
    attribute vec3 aStart;
    attribute vec3 aInfo;      // delay, kind, seed
    uniform float uTime, uClock, uLive, uYaw, uPitch, uScale, uDpr, uGlow, uSpread;
    uniform vec2 uRes, uCentre;
    varying float vAlpha;
    varying float vRound;
    void main() {
      float kind = aInfo.y;
      float seed = aInfo.z;
      // the hands: every point is carried in on a stream of smoke from the left – neighbouring
      // points share their curve, so the streams read as wisps –, settles on the hand from the
      // forearm to the fingertip, and flashes up a little where it lands (a glittering edge)
      float p = clamp((uTime - aInfo.x) / 2.0, 0.0, 1.0);
      float e = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
      float k = 1.0 - e;
      // how far behind on its stream: the points of one height spread out along a curving trail
      float lag = k * k * (0.1 + 0.34 * seed);
      float ph = aTarget.y * 30.0 + aTarget.x * 10.0;
      vec3 flow = vec3(-lag, lag * (0.22 + 0.55 * sin(ph + lag * 20.0)), lag * 0.45 * cos(ph * 1.3 + lag * 16.0));
      vec3 pos = aTarget + flow;
      float alpha = smoothstep(0.0, 0.3, p) * mix(0.28, 1.0, e) * (1.0 + 0.9 * exp(-pow((p - 0.82) / 0.09, 2.0)));
      float grow = 1.0 + 0.5 * k;
      // the hands come towards each other over the first seconds, then float gently
      float meet = smoothstep(0.0, 4.4, uTime);
      float come = (1.0 - meet * meet * (3.0 - 2.0 * meet)) * 0.05;
      float sideA = kind < 0.5 ? 1.0 : -1.0;
      if (kind < 1.5) {
        pos.y += sideA * (come + uSpread + uLive * 0.0035 * (1.0 + sin(uClock * 0.8)));
        pos.x += sideA * uLive * 0.002 * sin(uClock * 0.53 + 1.0);
      } else {
        // the smoke: drifts slowly to the right (wrapping far outside the picture) and waves
        vec3 b = aTarget;
        float x = mod(b.x + 0.4 + uClock * 0.012, 0.8) - 0.4;
        pos = vec3(x + 0.01 * sin(uClock * 0.3 + seed * 6.0), b.y + 0.012 * sin(x * 9.0 + uClock * 0.35 + seed), b.z);
        float appear = smoothstep(aInfo.x, aInfo.x + 1.4, uTime);
        float thin = mix(1.0, 0.35, smoothstep(4.5, 7.0, uTime));
        alpha = 0.3 * appear * thin * (0.5 + 0.5 * seed);
        grow = 1.8;
      }
      // the view: turned a little (by the mouse), the camera 0.9 m in front
      vec3 v = vec3(pos.x * cos(uYaw) + pos.z * sin(uYaw), pos.y, -pos.x * sin(uYaw) + pos.z * cos(uYaw));
      v = vec3(v.x, v.y * cos(uPitch) - v.z * sin(uPitch), v.y * sin(uPitch) + v.z * cos(uPitch));
      float persp = 0.9 / (0.9 + v.z);
      vec2 screen = uCentre + vec2(v.x, -v.y) * uScale * persp;
      gl_Position = vec4(screen.x / uRes.x * 2.0 - 1.0, 1.0 - screen.y / uRes.y * 2.0, 0.0, 1.0);
      float size = grow * uDpr * persp;
      // the forearms dissolve towards the top and bottom edge, nothing ends in a cut
      float ny = screen.y / uRes.y;
      float fade = smoothstep(0.0, 0.16, ny) * smoothstep(1.0, 0.84, ny) * smoothstep(0.0, 0.22, screen.x / uRes.x) * smoothstep(1.0, 0.9, screen.x / uRes.x);
      float px = max(1.0, size * (uGlow > 0.5 ? 5.0 : 1.0));
      gl_PointSize = px;
      vRound = px > 2.5 ? 1.0 : 0.0;
      vAlpha = alpha * fade * (uGlow > 0.5 ? 0.022 : 0.3) * (size < 1.0 ? size * size : 1.0);
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    varying float vRound;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float soft = mix(1.0, 1.0 - smoothstep(0.1, 0.5, d), vRound);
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
  if (!vs || !fs) return;
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
  [['aTarget', 3, 0], ['aStart', 3, 3], ['aInfo', 3, 6]].forEach(([name, size, offset]) => {
    const loc = gl.getAttribLocation(program, name);
    if (loc < 0) return; // not used by the shader (the start is now the smoke stream)
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, offset * 4);
  });
  const u = (name) => gl.getUniformLocation(program, name);
  const uniforms = {
    time: u('uTime'), clock: u('uClock'), live: u('uLive'), yaw: u('uYaw'), pitch: u('uPitch'),
    scale: u('uScale'), dpr: u('uDpr'), glow: u('uGlow'), res: u('uRes'), centre: u('uCentre'), spread: u('uSpread'),
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  intro.append(canvas);

  // the canvas: the hero's right part (on the phone its lower part, below the text), down to the
  // hero's end; the hands keep their size in a taller hero (their forearms fade further out)
  // The canvas runs from below the fixed navigation to the hero's end; the fingertips meet exactly
  // round the headline's full stop (the brand dot). Without a dot: on the right, as before.
  const nav = document.querySelector('.site-nav');
  const layout = () => {
    const box = intro.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    // independent of the scroll position: the fixed navigation covers the hero's top by this much
    const navHeight = nav && /fixed|sticky/.test(getComputedStyle(nav).position) ? nav.offsetHeight : 0;
    const offset = Math.max(0, navHeight - (box.top + window.scrollY));
    const top = box.top + offset;
    const height = Math.max(200, box.bottom - top);
    const dot = intro.querySelector('h1 .brand-dot');
    const d = dot && dot.getBoundingClientRect();
    const width = Math.min(vw, 1000);
    let left;
    let cx;
    let cy;
    if (d && d.width) {
      const dx = d.left + d.width / 2;
      left = Math.min(Math.max(0, dx - width / 2), Math.max(0, vw - width));
      cx = dx - left;
      cy = d.top + d.height / 2 - top;
    } else {
      left = vw - width;
      cx = width / 2;
      cy = height / 2;
    }
    canvas.style.left = `${left - box.left}px`;
    canvas.style.right = 'auto';
    canvas.style.top = `${top - box.top}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform2f(uniforms.centre, cx * ratio, cy * ratio);
    // the hands' size: ±15.5 cm in up to 600 px (less on a narrow screen)
    const base = Math.min(600, height, vw * 1.15);
    const pxPerMetre = base / 2 / 0.155;
    gl.uniform1f(uniforms.scale, pxPerMetre * ratio);
    gl.uniform1f(uniforms.dpr, ratio);
    // the fingertips leave room for the dot between them
    const room = d && d.width ? d.width * 0.72 : 0;
    gl.uniform1f(uniforms.spread, Math.max(0, room / pxPerMetre - GAP / 2));
  };

  let time = 0;
  let last = 0;
  let frameId = 0;
  let visible = false;
  let started = false;
  let mouse = 0;
  let follow = 0;
  const render = (t, live) => {
    const yaw = 0.18 * Math.sin(t * 0.21) * live + follow * 0.5;
    gl.uniform1f(uniforms.time, t);
    gl.uniform1f(uniforms.clock, t);
    gl.uniform1f(uniforms.live, live);
    gl.uniform1f(uniforms.yaw, yaw);
    gl.uniform1f(uniforms.pitch, 0.05 * Math.sin(t * 0.17) * live);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.glow, 1);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.uniform1f(uniforms.glow, 0);
    gl.drawArrays(gl.POINTS, 0, count);
  };
  const tick = (now) => {
    frameId = 0;
    if (!visible) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    time += dt;
    follow += (mouse - follow) * (1 - Math.exp(-dt * 2));
    render(time, Math.min(1, Math.max(0, (time - 4.2) / 1.5)));
    frameId = requestAnimationFrame(tick);
  };
  const run = () => {
    if (still) return render(30, 0);
    if (!frameId) {
      last = 0;
      frameId = requestAnimationFrame(tick);
    }
  };
  layout();
  // the headline (and with it the dot) can still move after loading: fonts, the dust headline
  (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(layout));
  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver(() => layout());
    watch.observe(intro);
    const heading = intro.querySelector('h1');
    if (heading) watch.observe(heading);
  }
  window.addEventListener('resize', () => {
    layout();
    if (still && started) render(30, 0);
  }, { passive: true });
  if (finePointer && !still) {
    window.addEventListener('pointermove', (event) => {
      mouse = event.clientX / window.innerWidth - 0.5;
    }, { passive: true });
  }
  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) started = true;
    if (visible) run();
  }).observe(canvas);
})();
