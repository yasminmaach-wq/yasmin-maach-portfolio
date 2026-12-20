/* maach.studio – services page: the hero text as 3D type. Two bodies made of the hero's words
   take turns:
   1. the headline ("Leistungen.") forms out of light dust – fine points drift together from a
      loose cloud into the letters, like the other headlines of the site –, stands flat and white
      in front, then rolls away upwards on its lying roller and fades,
   2. a cube with the services on its sides and top (Branding, UI/UX Design, Webdesign): it forms
      out of light dust while it turns – the points land on its letters in space –; then it turns
      one side flat to the front – the side with all three services – holds it, and that side
      folds away like a card to a thin line.
   Every body turns so that its text faces the viewer, readable.
   The letters are white on the outside and a dim grey where you look through the gaps at the
   inside – the bodies read as real, hollow 3D objects. With a mouse they tilt a little towards
   the pointer; out of view the animation rests.
   The hero's own text stays in the page for screen readers and search engines; it is only hidden
   while the 3D type runs (html.services-3d, set in <head>). With "reduce motion" or without WebGL
   the text simply shows. */
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('main .services-hero');
  const giveUp = () => root.classList.remove('services-3d');
  if (!hero || !root.classList.contains('services-3d')) return giveUp();
  const canvas = document.createElement('canvas');
  canvas.className = 'services-type';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false });
  if (!gl) return giveUp();
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const english = (root.lang || '').startsWith('en');
  const TEXT = english
    ? {
      title: ['SERVICES.', 'SERVICES.', 'SERVICES.'], // the same as the German "LEISTUNGEN."
      cube: ['BRANDING', 'UI/UX DESIGN', 'WEB DESIGN'],
    }
    : {
      title: ['LEISTUNGEN.', 'LEISTUNGEN.', 'LEISTUNGEN.'],
      cube: ['BRANDING', 'UI/UX DESIGN', 'WEBDESIGN'],
    };
  const TAU = Math.PI * 2;
  const BOLD = '800 100px Coda, "Arial Black", sans-serif';
  const THIN = '200 100px Manrope, Arial, sans-serif';

  // ---- textures: white letters on transparent ------------------------------------------------
  let TS = 1; // texture scale (half on small screens: less memory)
  const paper = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w * TS;
    c.height = h * TS;
    const g = c.getContext('2d');
    g.scale(TS, TS);
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    return { c, g };
  };
  // a side of the cube: the words stacked and centred, all services in the same size – the
  // longest of them (in this font) fills 90 % of the side, the others are as large, only shorter
  const face = (g, words, x, y, size, font) => {
    const rows = words.length > 1 ? words.length : 4; // one word four times, or each service once
    const rowH = size / rows;
    g.save();
    g.textAlign = 'center';
    g.font = font.replace('100px', `${Math.round((size / 4) * 0.62)}px`);
    const sx = (size * 0.9) / Math.max(...TEXT.cube.map((word) => g.measureText(word).width));
    for (let r = 0; r < rows; r++) {
      g.save();
      g.translate(x + size / 2, y + rowH * (r + 0.5));
      g.scale(sx, 1);
      g.fillText(words[r % words.length], 0, 0);
      g.restore();
    }
    g.restore();
  };
  // the lying roller of the headline (its length follows the headline, see roller())
  const ROLL = { r: 0.95, copies: TEXT.title.length, length: 6 };
  // the roller: the copies round its circumference, each as wide as the roller is long; the
  // letters keep their shape (the length of the roller is set from the widest copy). The final
  // "." of each copy is a turning sphere of light points, like the full stop of the other
  // headlines – drawn into the same picture as the letters (and redrawn as it turns), so letters
  // and sphere are one: they form, roll, squeeze and shade together.
  const DOT_SIZE = 0.5; // diameter of the sphere, × the capital height
  // the same sphere as on the home page: 700 points on a thin shell, dense towards the poles
  // with two small bright caps, sparse round the equator, upright
  const SPHERE = Array.from({ length: 700 }, () => {
    const u = Math.random() * 2 - 1;
    const y = Math.sign(u) * (Math.random() < 0.06 ? 1 - Math.random() ** 2 * 0.08 : Math.random() < 0.1 ? Math.random() : Math.random() ** (1 / 2.3));
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const a = Math.random() * TAU;
    const shell = 0.97 + Math.random() * 0.03;
    return { x: ring * Math.cos(a) * shell, y: y * shell, z: ring * Math.sin(a) * shell, size: Math.random() < 0.1 ? 1.7 : 1, alpha: 0.8 + 0.2 * Math.random() ** 0.8 };
  });
  // one sphere at its place in the picture (picture px; d.rx is wider than d.ry because the
  // picture is stretched along the roller and squeezed back by it)
  const paintSphere = (g, d, turn) => {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const unit = d.ry * 3.2 / 127; // one light point, in proportion as on the home page
    g.fillStyle = '#fff';
    for (const p of SPHERE) {
      const x = p.x * cos + p.z * sin;
      const z = -p.x * sin + p.z * cos;
      const y = p.y;
      const size = Math.max(0.6, p.size * unit);
      g.globalAlpha = p.alpha * (0.55 + 0.45 * (z + 1) / 2);
      g.fillRect(d.cx + x * d.rx - (size * d.rx) / d.ry / 2, d.cy + y * d.ry - size / 2, (size * d.rx) / d.ry, size);
    }
    g.globalAlpha = 1;
  };
  const roller = () => {
    const sheet = paper(2048, 1024);
    const g = sheet.g;
    // three copies round the roller, each a third of the way round: while one stands in front,
    // the others are behind the roller – nothing of the next word shows above or below
    const row = 1024 / ROLL.copies;
    const size = Math.round(1024 * 0.155);
    g.font = BOLD.replace('100px', `${size}px`);
    // a little air between the letters, like the other headlines (where the browser can do it)
    if ('letterSpacing' in g) g.letterSpacing = `${Math.round(size * 0.06)}px`;
    const pxPerUnit = 1024 / (TAU * ROLL.r); // around the roller
    const capital = g.measureText('H');
    const capH = capital.actualBoundingBoxAscent + capital.actualBoundingBoxDescent;
    const toBaseline = capital.actualBoundingBoxDescent; // from the middle line down to the baseline
    const D = capH * DOT_SIZE;
    const gap = size * 0.14;
    const parts = TEXT.title.map((text) => {
      const dot = text.endsWith('.');
      const body = dot ? text.slice(0, -1) : text;
      const bodyW = g.measureText(body).width;
      return { body, dot, bodyW, w: bodyW + (dot ? gap + D : 0) };
    });
    const widest = Math.max(...parts.map((part) => part.w));
    ROLL.length = widest / pxPerUnit / 0.9;
    const sx = (2048 / ROLL.length) / pxPerUnit;
    ROLL.dots = [];
    ROLL.spheres = [];
    // for the page layout: the letter size and where the (left-aligned) copies start, in roller units
    ROLL.fontUnits = size / pxPerUnit;
    ROLL.textLeft = -widest / 2 / pxPerUnit;
    ROLL.textW = widest / pxPerUnit;
    parts.forEach((part, j) => {
      g.save();
      g.translate(1024, row * (j + 0.5));
      g.scale(sx, 1);
      g.textAlign = 'left';
      g.fillText(part.body, -widest / 2, 0); // all copies start at the same left edge
      g.restore();
      if (!part.dot) return;
      // the sphere stands on the baseline right after the last letter (same mapping as rollerMesh)
      const cx = -widest / 2 + part.bodyW + gap + D / 2;
      const cy = row * (j + 0.5) + toBaseline - D / 2;
      ROLL.dots.push({ x: cx / pxPerUnit, psi: TAU * (0.5 / ROLL.copies - cy / 1024), r: D / 2 / pxPerUnit });
      const sphere = { cx: 1024 + sx * cx, cy, rx: (sx * D) / 2, ry: D / 2 };
      ROLL.spheres.push(sphere);
      paintSphere(g, sphere, 0);
    });
    return sheet.c;
  };
  let titleSheet = null;
  let cubeSheet = null;
  const textures = () => {
    const title = roller();
    titleSheet = title;
    cubeSheet = null;
    const cube = paper(2048, 2048);
    const sides = [[TEXT.cube[0]], [TEXT.cube[1]], [TEXT.cube[2]], TEXT.cube];
    sides.forEach((words, i) => face(cube.g, words, (i % 2) * 1024, Math.floor(i / 2) * 1024, 1024, i % 2 ? THIN : BOLD));
    cubeSheet = cube.c;
    return [title, cube.c];
  };

  // ---- meshes: position, normal, uv -------------------------------------------------------------
  const cubeMesh = () => {
    const out = [];
    const up = [0, 1, 0];
    [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]].forEach((n, i) => {
      const r = [up[1] * n[2] - up[2] * n[1], up[2] * n[0] - up[0] * n[2], up[0] * n[1] - up[1] * n[0]];
      const u0 = (i % 2) * 0.5;
      const v0 = Math.floor(i / 2) * 0.5;
      const corner = (s, t) => [n[0] + r[0] * s, t, n[2] + r[2] * s, ...n, u0 + (s + 1) / 4, v0 + (1 - t) / 4];
      const a = corner(-1, 1);
      const b = corner(1, 1);
      const c = corner(1, -1);
      const d = corner(-1, -1);
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    });
    // the top: UI/UX DESIGN four times (the same picture as that side), upright as seen over the
    // WEBDESIGN side – the side in front while the top shows most
    const top = (s, t) => [-s, 1, t, 0, 1, 0, 0.5 + (s + 1) / 4, (1 - t) / 4];
    out.push(...top(-1, 1), ...top(1, 1), ...top(1, -1), ...top(-1, 1), ...top(1, -1), ...top(-1, -1));
    return out;
  };
  // the lying roller: its axis is x; the copy at v = 0.5 / copies faces the viewer
  const rollerMesh = () => {
    const out = [];
    const SX = 40;
    const SV = 128;
    const vert = (s, t) => {
      const v = t / SV;
      const psi = TAU * (0.5 / ROLL.copies - v);
      return [(s / SX - 0.5) * ROLL.length, ROLL.r * Math.sin(psi), ROLL.r * Math.cos(psi), 0, Math.sin(psi), Math.cos(psi), s / SX, v];
    };
    for (let t = 0; t < SV; t++) {
      for (let s = 0; s < SX; s++) {
        const a = vert(s, t);
        const b = vert(s + 1, t);
        const c = vert(s + 1, t + 1);
        const d = vert(s, t + 1);
        out.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    return out;
  };

  const vertex = `
    attribute vec3 aPos;
    attribute vec3 aNor;
    attribute vec2 aUv;
    uniform vec3 uRot;
    uniform float uScale, uAspect, uFocal, uDist;
    uniform float uTwist, uHalf, uFlat, uSquash, uShift;
    varying vec2 vUv;
    varying float vLight;
    varying float vFacing;
    varying float vFront;
    mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
    mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
    mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
    void main() {
      // the roller twists a little while it rolls: its ends lead and trail
      mat3 T = rx(uTwist * aPos.x / uHalf);
      mat3 R = rx(uRot.x) * rz(uRot.z) * ry(uRot.y) * T;
      vec3 p = R * (aPos * uScale);
      vec3 n = R * aNor;
      vec3 eye = normalize(vec3(0.0, 0.0, uDist) - p);
      vFacing = dot(n, eye);
      vFront = n.z; // how much it faces the screen (the same along the whole word)
      vLight = clamp(dot(n, normalize(vec3(-0.35, 0.55, 1.0))), 0.0, 1.0);
      vUv = aUv;
      // the roller is seen without perspective: its letters stay upright and level while rolling
      gl_Position = vec4(p.x * uSquash * uFocal / uAspect, p.y * uFocal, 0.0, mix(uDist - p.z, uDist, uFlat));
      gl_Position.x += uShift * gl_Position.w; // the headline stands left-aligned like the others
    }`;
  const fragment = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform float uPass, uAlpha, uBack, uRoller;
    varying vec2 vUv;
    varying float vLight;
    varying float vFacing;
    varying float vFront;
    void main() {
      // pass 0: the inside, seen through the gaps (dim); pass 1: the outside (lit)
      if (uPass < 0.5 ? vFacing > 0.0 : vFacing <= 0.0) discard;
      float a = texture2D(uTex, vUv).a * uAlpha;
      // the roller: copies seen edge-on (at its top and bottom) fade out – no thin bright line
      a *= mix(1.0, smoothstep(0.12, 0.45, vFront), uRoller);
      float shade = uPass < 0.5 ? uBack : mix(0.58, 1.0, vLight);
      // the roller: grey while a copy is tilted, white when it faces you
      shade = mix(shade, mix(0.5, 1.0, smoothstep(0.55, 0.98, vFront)), uRoller);
      gl_FragColor = vec4(vec3(shade * a), a);
    }`;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, vertex);
  const fs = shader(gl.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return giveUp();
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return giveUp();
  gl.useProgram(program);
  const u = (name) => gl.getUniformLocation(program, name);
  const uniforms = {
    rot: u('uRot'), scale: u('uScale'), aspect: u('uAspect'), focal: u('uFocal'), dist: u('uDist'),
    pass: u('uPass'), alpha: u('uAlpha'),
    twist: u('uTwist'), half: u('uHalf'), flat: u('uFlat'), squash: u('uSquash'), back: u('uBack'), roller: u('uRoller'), shift: u('uShift'),
  };
  const DIST = 5.2;
  const BASE_FOCAL = 0.9 / Math.tan((30 * Math.PI) / 360); // a margin above and below
  let aspect = 1;
  gl.uniform1f(uniforms.dist, DIST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const upload = (data) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { buffer, count: data.length / 8 };
  };
  const meshes = [null, upload(cubeMesh())];
  const attribs = [['aPos', 3, 0], ['aNor', 3, 3], ['aUv', 2, 6]].map(([name, size, offset]) => ({ loc: gl.getAttribLocation(program, name), size, offset }));
  let tex = [];
  const makeTextures = () => {
    tex = textures().map((c, i) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, i === 0 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    });
    meshes[0] = upload(rollerMesh());
    makeDust(titleSheet);
    makeCubeDust(cubeSheet);
  };

  // ---- the turning full stop: its spot of the headline picture is redrawn and sent to the GPU
  const spherePatches = [];
  let sphereLast = -1;
  const turnSpheres = (now, turn) => {
    if (!ROLL.spheres || !ROLL.spheres.length || !tex[0] || now - sphereLast < 33) return;
    sphereLast = now;
    if (!spherePatches.length) {
      ROLL.spheres.forEach((d) => {
        const m = 4;
        const x0 = Math.max(0, Math.floor((d.cx - d.rx - m) * TS));
        const y0 = Math.max(0, Math.floor((d.cy - d.ry - m) * TS));
        const c = document.createElement('canvas');
        c.width = Math.ceil((2 * d.rx + 2 * m) * TS) + 2;
        c.height = Math.ceil((2 * d.ry + 2 * m) * TS) + 2;
        spherePatches.push({ d, x0, y0, c, g: c.getContext('2d') });
      });
    }
    gl.bindTexture(gl.TEXTURE_2D, tex[0]);
    spherePatches.forEach(({ d, x0, y0, c, g }) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, c.width, c.height);
      g.setTransform(TS, 0, 0, TS, -x0, -y0);
      paintSphere(g, d, turn);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, c);
    });
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  // ---- the dust the headline forms out of -------------------------------------------------------
  // Every point sits on the front copy of the headline exactly where the roller shows it (same
  // mapping as rollerMesh), and starts somewhere in a loose cloud round the word.
  const DUST_DUR = 0.95; // flight of one point, s
  const dustProgram = (() => {
    const v = `
      attribute vec2 aTarget;
      attribute vec2 aFrom;
      attribute vec2 aInfo; // delay, seed
      uniform float uTime, uFocal, uAspect, uDist, uPx, uAlpha, uShift;
      varying float vAlpha;
      void main() {
        float p = clamp((uTime - aInfo.x) / ${DUST_DUR.toFixed(2)}, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - p, 3.0);
        vec2 way = aFrom * (1.0 - e);
        vec2 side = vec2(-aFrom.y, aFrom.x) * 0.35 * sin(3.14159 * e) * (aInfo.y - 0.5); // a gentle curve
        vec2 q = aTarget + way + side;
        gl_Position = vec4(q.x * uFocal / uAspect + uShift * uDist, q.y * uFocal, 0.0, uDist);
        vec2 ndc = gl_Position.xy / gl_Position.w;
        float edge = (1.0 - smoothstep(0.78, 0.98, abs(ndc.y))) * (1.0 - smoothstep(0.97, 1.0, abs(ndc.x)));
        gl_PointSize = uPx * (1.0 + 0.6 * (1.0 - e));
        vAlpha = edge * uAlpha * smoothstep(0.0, 0.25, p) * mix(0.45, 1.0, e) * (0.75 + 0.25 * aInfo.y);
      }`;
    const f = `
      precision mediump float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = vAlpha * (1.0 - smoothstep(0.25, 0.5, d));
        gl_FragColor = vec4(vec3(a), a);
      }`;
    const vs2 = shader(gl.VERTEX_SHADER, v);
    const fs2 = shader(gl.FRAGMENT_SHADER, f);
    if (!vs2 || !fs2) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs2);
    gl.attachShader(pr, fs2);
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  })();
  const dust = { buffer: null, count: 0, last: 0 };
  const dustU = dustProgram && ['uTime', 'uFocal', 'uAspect', 'uDist', 'uPx', 'uAlpha', 'uShift'].reduce((o, n) => ({ ...o, [n]: gl.getUniformLocation(dustProgram, n) }), {});
  const dustA = dustProgram && ['aTarget', 'aFrom', 'aInfo'].map((n) => gl.getAttribLocation(dustProgram, n));
  const makeDust = (sheet) => {
    if (!dustProgram || !sheet) return;
    const W = sheet.width;
    const H = sheet.height;
    const rows = Math.round(H / ROLL.copies); // the front copy: the first row band
    const data = sheet.getContext('2d').getImageData(0, 0, W, rows).data;
    const step = Math.max(1, Math.round(3 * TS));
    const out = [];
    const wordH = ROLL.r * 0.9;
    for (let y = 0; y < rows; y += step) {
      for (let x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] < 128) continue;
        const u = (x + Math.random() * step) / W;
        const v = (y + Math.random() * step) / H;
        const tx = (u - 0.5) * ROLL.length;
        const ty = ROLL.r * Math.sin(TAU * (0.5 / ROLL.copies - v));
        // from a loose cloud round the word, wider than high; a little more from the left
        const a = Math.random() * TAU;
        const r = Math.sqrt(Math.random());
        const fx = Math.cos(a) * r * ROLL.length * 0.45 - ROLL.length * 0.06;
        const fy = Math.sin(a) * r * wordH * 2.6;
        const delay = 0.08 + 0.5 * Math.random() + 0.22 * u;
        out.push(tx, ty, fx, fy, delay, Math.random());
      }
    }
    dust.count = out.length / 6;
    dust.last = Math.max(...out.filter((_, i) => i % 6 === 4)) + DUST_DUR;
    dust.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dust.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  };
  const drawDust = (local, focal, alpha, shift) => {
    if (!dust.count || alpha <= 0) return;
    gl.useProgram(dustProgram);
    gl.uniform1f(dustU.uShift, shift);
    gl.uniform1f(dustU.uTime, local);
    gl.uniform1f(dustU.uFocal, focal);
    gl.uniform1f(dustU.uAspect, aspect);
    gl.uniform1f(dustU.uDist, DIST);
    gl.uniform1f(dustU.uPx, Math.max(1.2, 1.35 * Math.min(window.devicePixelRatio || 1, 2)));
    gl.uniform1f(dustU.uAlpha, alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, dust.buffer);
    [[0, 2, 0], [1, 2, 2], [2, 2, 4]].forEach(([i, size, offset]) => {
      if (dustA[i] < 0) return;
      gl.enableVertexAttribArray(dustA[i]);
      gl.vertexAttribPointer(dustA[i], size, gl.FLOAT, false, 24, offset * 4);
    });
    gl.drawArrays(gl.POINTS, 0, dust.count);
    gl.useProgram(program);
  };

  // ---- the full stop: a turning sphere of light points on the roller --------------------------
  const DOT_POINTS = 900; // per sphere
  const dotProgram = (() => {
    const v = `
      attribute vec3 aLocal;  // a point of the unit sphere
      attribute vec2 aInfo;   // which copy, brightness
      uniform vec3 uCentre0, uCentre1, uCentre2; // x along the roller, angle round it
      uniform float uRad, uR, uSpin, uRoll, uScale, uFocal, uAspect, uDist, uPx, uAlpha, uShift;
      varying float vAlpha;
      mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
      mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
      void main() {
        vec3 c = aInfo.x < 0.5 ? uCentre0 : (aInfo.x < 1.5 ? uCentre1 : uCentre2);
        // the turning sphere (seen from the front) is laid onto the roller like a letter: its
        // points sit on the roller's surface, so it is squeezed, tilted and shaded exactly like
        // the letters while they roll away
        vec3 q = rx(0.25) * ry(uSpin) * aLocal;
        float psi = c.y + q.y * uRad / uR;
        vec3 local = vec3(c.x + q.x * uRad, uR * sin(psi), uR * cos(psi));
        mat3 R = rx(uRoll);
        vec3 p = R * (local * uScale);
        vec3 n = R * vec3(0.0, sin(psi), cos(psi));
        float front = smoothstep(0.12, 0.45, n.z);                 // as the letters: gone edge-on
        float lit = mix(0.5, 1.0, smoothstep(0.55, 0.98, n.z));    // grey while tilted, white in front
        float near = 0.65 + 0.35 * (q.z * 0.5 + 0.5);              // the back of the sphere is a little dimmer
        gl_Position = vec4(p.x * uFocal / uAspect + uShift * uDist, p.y * uFocal, 0.0, uDist);
        gl_PointSize = uPx * (0.8 + 0.4 * near) * mix(0.6, 1.0, smoothstep(0.2, 0.9, n.z));
        vAlpha = min(1.0, uAlpha * front * lit * near * (0.35 + aInfo.y) * 1.1);
      }`;
    const f = `
      precision mediump float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = vAlpha * (1.0 - smoothstep(0.3, 0.5, d));
        gl_FragColor = vec4(vec3(a), a);
      }`;
    const vs4 = shader(gl.VERTEX_SHADER, v);
    const fs4 = shader(gl.FRAGMENT_SHADER, f);
    if (!vs4 || !fs4) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs4);
    gl.attachShader(pr, fs4);
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  })();
  const dots = { buffer: null, count: 0 };
  const dotU = dotProgram && ['uCentre0', 'uCentre1', 'uCentre2', 'uRad', 'uR', 'uSpin', 'uRoll', 'uScale', 'uFocal', 'uAspect', 'uDist', 'uPx', 'uAlpha', 'uShift']
    .reduce((o, n) => ({ ...o, [n]: gl.getUniformLocation(dotProgram, n) }), {});
  const dotA = dotProgram && ['aLocal', 'aInfo'].map((n) => gl.getAttribLocation(dotProgram, n));
  const makeDots = () => {
    if (!dotProgram || !ROLL.dots || !ROLL.dots.length) return;
    const out = [];
    ROLL.dots.forEach((_, k) => {
      for (let i = 0; i < DOT_POINTS; i++) {
        // a thin shell, a little denser towards the poles (like the sphere on the home page)
        const u = Math.random() * 2 - 1;
        const y = Math.sign(u) * Math.abs(u) ** 0.6;
        const ring = Math.sqrt(1 - y * y);
        const a = Math.random() * TAU;
        const shell = 0.9 + Math.random() * 0.1;
        out.push(ring * Math.cos(a) * shell, y * shell, ring * Math.sin(a) * shell, k, 0.45 + Math.random() * 0.55);
      }
    });
    dots.count = out.length / 5;
    dots.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dots.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  };
  const drawDots = (roll, scale, focal, alpha, spin, shift) => {
    if (!dots.count || alpha <= 0) return;
    gl.useProgram(dotProgram);
    gl.uniform1f(dotU.uShift, shift);
    const centre = (k) => {
      const d = ROLL.dots[Math.min(k, ROLL.dots.length - 1)];
      return [d.x, d.psi, 0];
    };
    gl.uniform3fv(dotU.uCentre0, centre(0));
    gl.uniform3fv(dotU.uCentre1, centre(1));
    gl.uniform3fv(dotU.uCentre2, centre(2));
    gl.uniform1f(dotU.uRad, ROLL.dots[0].r);
    gl.uniform1f(dotU.uR, ROLL.r);
    gl.uniform1f(dotU.uSpin, spin);
    gl.uniform1f(dotU.uRoll, roll);
    gl.uniform1f(dotU.uScale, scale);
    gl.uniform1f(dotU.uFocal, focal);
    gl.uniform1f(dotU.uAspect, aspect);
    gl.uniform1f(dotU.uDist, DIST);
    gl.uniform1f(dotU.uPx, Math.max(1.1, 1.15 * Math.min(window.devicePixelRatio || 1, 2)));
    gl.uniform1f(dotU.uAlpha, alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots.buffer);
    [[0, 3, 0], [1, 2, 3]].forEach(([i, size, offset]) => {
      if (dotA[i] < 0) return;
      gl.enableVertexAttribArray(dotA[i]);
      gl.vertexAttribPointer(dotA[i], size, gl.FLOAT, false, 20, offset * 4);
    });
    gl.drawArrays(gl.POINTS, 0, dots.count);
    gl.useProgram(program);
  };

  // ---- the dust the cube forms out of ---------------------------------------------------------
  // Every point sits on a letter of a cube side (or the top) exactly where cubeMesh shows it; it
  // turns with the cube and flies in from a loose cloud round it.
  const CUBE_DUST_DUR = 1.1;
  const cubeDustProgram = (() => {
    const v = `
      attribute vec3 aTarget;
      attribute vec3 aFrom;
      attribute vec3 aNormal;
      attribute vec2 aInfo; // delay, seed
      uniform vec3 uRot;
      uniform float uTime, uScale, uFocal, uAspect, uDist, uPx, uAlpha;
      varying float vAlpha;
      mat3 rx(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
      mat3 ry(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
      mat3 rz(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
      void main() {
        float p = clamp((uTime - aInfo.x) / ${CUBE_DUST_DUR.toFixed(2)}, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - p, 3.0);
        vec3 local = aTarget + aFrom * (1.0 - e);
        mat3 R = rx(uRot.x) * rz(uRot.z) * ry(uRot.y);
        vec3 q = R * (local * uScale);
        vec3 n = R * aNormal;
        float facing = dot(n, normalize(vec3(0.0, 0.0, uDist) - q));
        gl_Position = vec4(q.x * uFocal / uAspect, q.y * uFocal, 0.0, uDist - q.z);
        vec2 ndc = gl_Position.xy / gl_Position.w;
        float edge = (1.0 - smoothstep(0.78, 0.98, abs(ndc.y))) * (1.0 - smoothstep(0.86, 0.99, abs(ndc.x)));
        gl_PointSize = uPx * (1.0 + 0.6 * (1.0 - e));
        // landed points on the far sides are dim, like the inside seen through the gaps
        float side = mix(1.0, facing > 0.0 ? 1.0 : 0.3, smoothstep(0.6, 1.0, e));
        vAlpha = edge * uAlpha * smoothstep(0.0, 0.25, p) * mix(0.45, 1.0, e) * side * (0.75 + 0.25 * aInfo.y);
      }`;
    const f = `
      precision mediump float;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = vAlpha * (1.0 - smoothstep(0.25, 0.5, d));
        gl_FragColor = vec4(vec3(a), a);
      }`;
    const vs3 = shader(gl.VERTEX_SHADER, v);
    const fs3 = shader(gl.FRAGMENT_SHADER, f);
    if (!vs3 || !fs3) return null;
    const pr = gl.createProgram();
    gl.attachShader(pr, vs3);
    gl.attachShader(pr, fs3);
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  })();
  const cubeDust = { buffer: null, count: 0, last: 0 };
  const cubeDustU = cubeDustProgram && ['uRot', 'uTime', 'uScale', 'uFocal', 'uAspect', 'uDist', 'uPx', 'uAlpha'].reduce((o, n) => ({ ...o, [n]: gl.getUniformLocation(cubeDustProgram, n) }), {});
  const cubeDustA = cubeDustProgram && ['aTarget', 'aFrom', 'aNormal', 'aInfo'].map((n) => gl.getAttribLocation(cubeDustProgram, n));
  const makeCubeDust = (sheet) => {
    if (!cubeDustProgram || !sheet) return;
    const W = sheet.width;
    const data = sheet.getContext('2d').getImageData(0, 0, W, W).data;
    const step = Math.max(1, Math.round(4 * TS));
    const half = W / 2;
    const out = [];
    const take = (quadrant, place, normal) => {
      const x0 = (quadrant % 2) * half;
      const y0 = Math.floor(quadrant / 2) * half;
      for (let y = 0; y < half; y += step) {
        for (let x = 0; x < half; x += step) {
          if (data[((y0 + y) * W + x0 + x) * 4 + 3] < 128) continue;
          const s = ((x + Math.random() * step) / half) * 2 - 1;
          const t = 1 - ((y + Math.random() * step) / half) * 2;
          const pos = place(s, t);
          // from a loose cloud round the cube
          const a = Math.random() * TAU;
          const b = Math.acos(Math.random() * 2 - 1);
          const r = 0.5 + 1.1 * Math.random();
          const from = [r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * 0.55, r * Math.sin(b) * Math.sin(a)];
          const delay = 0.05 + 0.6 * Math.random() + 0.15 * (1 - t) / 2; // top first, a little
          out.push(...pos, ...from, ...normal, delay, Math.random());
        }
      }
    };
    [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]].forEach((n, i) => {
      const r = [n[2], 0, -n[0]];
      take(i, (s, t) => [n[0] + r[0] * s, t, n[2] + r[2] * s], n);
    });
    take(1, (s, t) => [-s, 1, t], [0, 1, 0]); // the top: UI/UX DESIGN
    cubeDust.count = out.length / 11;
    let last = 0;
    for (let i = 9; i < out.length; i += 11) last = Math.max(last, out[i]);
    cubeDust.last = last + CUBE_DUST_DUR;
    cubeDust.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeDust.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
  };
  const drawCubeDust = (local, rot, scale, focal, alpha) => {
    if (!cubeDust.count || alpha <= 0) return;
    gl.useProgram(cubeDustProgram);
    gl.uniform3f(cubeDustU.uRot, rot[0], rot[1], rot[2]);
    gl.uniform1f(cubeDustU.uTime, local);
    gl.uniform1f(cubeDustU.uScale, scale);
    gl.uniform1f(cubeDustU.uFocal, focal);
    gl.uniform1f(cubeDustU.uAspect, aspect);
    gl.uniform1f(cubeDustU.uDist, DIST);
    gl.uniform1f(cubeDustU.uPx, Math.max(1.2, 1.35 * Math.min(window.devicePixelRatio || 1, 2)));
    gl.uniform1f(cubeDustU.uAlpha, alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeDust.buffer);
    [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9]].forEach(([i, size, offset]) => {
      if (cubeDustA[i] < 0) return;
      gl.enableVertexAttribArray(cubeDustA[i]);
      gl.vertexAttribPointer(cubeDustA[i], size, gl.FLOAT, false, 44, offset * 4);
    });
    gl.drawArrays(gl.POINTS, 0, cubeDust.count);
    gl.useProgram(program);
  };

  // ---- the sequence ---------------------------------------------------------------------------
  // per body: how long it stays, how it is tilted, how fast it turns, its size, how wide its widest
  // turn is (so it always fits the width), and when after growing its text faces you
  const SCENES = [
    { dur: 3.7, tilt: [0, 0], turn: 0, scale: 1.0, across: 3, up: 0.95, front: 1.0, depth: 0.95 }, // headline (dust, then roller)
    { dur: 7.0, tilt: [0.5, 0.14], turn: 0.5, scale: 1.05, across: 1.62, up: 1.12, front: 1.4, depth: 1.5 },  // cube: tilted, its corners reach far up and down
  ];
  const LOOP = SCENES.reduce((sum, s) => sum + s.dur, 0);
  const IN = 1.0;
  const easeOutBack = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
  let tiltX = 0;
  let tiltY = 0;
  let rollAngle = 0;
  // The headline as large as the other page headlines (58 px, 48 px up to 1024 px, 38 px up to
  // 768 px wide windows), centred on the page; smaller only if a long (English) headline would
  // not fit the width.
  let head = null;
  const headline = () => {
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const vw = window.innerWidth;
    const px = vw <= 768 ? 38 : vw <= 1024 ? 48 : 58;
    const box = canvas.getBoundingClientRect();
    const centre = (root.clientWidth || vw) / 2 - box.left; // the middle of the page, in the canvas
    let focal = (px * 2 * DIST) / (h * ROLL.fontUnits);
    focal = Math.min(focal, ((w - 50) * 2 * aspect * DIST) / (ROLL.textW * w));
    const shift = (2 * centre) / w - 1 - ((ROLL.textLeft + ROLL.textW / 2) * focal) / (aspect * DIST);
    return { focal, shift };
  };
  const draw = (index, local) => {
    const s = SCENES[index];
    const grow = local < IN ? easeOutBack(Math.min(1, local / IN)) : 1;
    let twist = 0;
    let dustAlpha = 0;
    let cubeRot = [0, 0, 0];
    let faceOn = 0;
    let squash = 1;
    let alpha = Math.min(1, grow * 1.4);
    let scale = s.scale * grow;
    if (index === 0) {
      // the headline: out of light dust (the points land on the letters, then the solid word takes
      // over); a hold; then it speeds up and rolls away upwards – straight and level all the way
      const formed = dust.count ? dust.last : 0.4;     // all points have landed
      const SPIN_FROM = Math.max(formed + 0.45, 2.45); // the word stands still until here
      const step = TAU / ROLL.copies;
      let angle = 0;
      rollAngle = 0;
      if (local > SPIN_FROM) {
        const f = (local - SPIN_FROM) / (s.dur - SPIN_FROM);
        angle = 2.5 * step * f ** 2; // gets going quickly, then speeds up
      }
      rollAngle = angle;
      const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      twist = 0;
      alpha = smooth(formed - 0.35, formed + 0.15, local) * Math.min(1, (s.dur - local) / 0.4);
      dustAlpha = 1 - smooth(formed - 0.1, formed + 0.35, local);
      scale = s.scale;
      gl.uniform3f(uniforms.rot, -angle, 0, 0);
    } else {
      // the cube: grows and turns; then it turns the side with all three services flat to the
      // front (yaw π/2 − 2π, no tilt) – slowing down into it, no turning back –, holds it, and
      // that side folds away like a card (squeezed sideways to a thin line)
      const T1 = 3.9;            // from here it turns into the front view …
      const T2 = 4.9;            // … which it reaches here
      const T3 = 6.2;            // the flat side holds until here, then folds away
      const L = T2 - T1;
      const YAW_END = Math.PI / 2 - TAU;
      const g = local < T1 ? (T2 - local) - L / 2 : local < T2 ? (L / 2) * (1 - (local - T1) / L) ** 2 : 0;
      const k = local < T1 ? 0 : Math.min(1, (local - T1) / L);
      const flat = k * k * (3 - 2 * k); // 0 → 1: the tilt and the mouse fade out
      // while it forms out of dust it turns a little faster, slowing down
      const formed = cubeDust.count ? cubeDust.last : 0.6;
      const yaw = YAW_END + s.turn * g - (1 - Math.min(1, local / formed)) ** 2 * 1.6;
      cubeRot = [(s.tilt[0] + tiltY * 0.25) * (1 - flat), yaw + tiltX * 0.5 * (1 - flat), s.tilt[1] * (1 - flat)];
      gl.uniform3f(uniforms.rot, cubeRot[0], cubeRot[1], cubeRot[2]);
      const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
      faceOn = flat;
      const fold = local > T3 ? Math.min(1, (local - T3) / (s.dur - T3)) : 0;
      squash = Math.cos((fold * Math.PI) / 2); // like a card turning to its edge
      alpha = (cubeDust.count ? smooth(formed - 0.4, formed + 0.15, local) : Math.min(1, grow * 1.4)) * (1 - fold ** 4);
      dustAlpha = cubeDust.count ? 1 - smooth(formed - 0.1, formed + 0.35, local) : 0;
      scale = cubeDust.count ? s.scale : s.scale * grow; // out of dust at full size; no shrinking: it folds away
    }
    gl.uniform1f(uniforms.twist, twist);
    gl.uniform1f(uniforms.flat, index === 0 ? 1 : 0);
    gl.uniform1f(uniforms.half, ROLL.length / 2);
    gl.uniform1f(uniforms.back, index === 0 ? 0.07 : 0.24 * (1 - faceOn)); // flat in front: no mirrored text behind
    gl.uniform1f(uniforms.squash, squash);
    gl.uniform1f(uniforms.roller, index === 0 ? 1 : 0);
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform1f(uniforms.alpha, alpha);
    const across = (index === 0 ? ROLL.length / 2 / (aspect > 1.4 ? 0.66 : 0.9) : s.across) * s.scale;
    // it fits the width and the height of the box (with a margin): nothing is cut off
    // the roller is drawn flat: its word takes 62 % of a wide box (as on the reference), 90 % of a
    // narrow one
    const fitW = index === 0
      ? ((aspect > 1.4 ? 0.62 : 0.9) * aspect * DIST) / (ROLL.length / 2)
      : (0.94 * (DIST - s.depth) * aspect) / across;
    const fitH = (0.94 * (DIST - s.depth)) / (s.up * s.scale);
    if (index === 0 && !head && ROLL.fontUnits) head = headline();
    // on a desktop screen the cube stays clearly smaller than the space it could fill (the fit
    // above would otherwise grow it back to the full height of the box)
    const roomy = index === 1 && window.innerWidth >= 992 ? 0.61 : 1;
    const focal = index === 0 && head ? head.focal : Math.min(BASE_FOCAL, fitW, fitH) * roomy;
    const shift = index === 0 && head ? head.shift : 0;
    gl.uniform1f(uniforms.focal, focal);
    gl.uniform1f(uniforms.shift, shift);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshes[index].buffer);
    attribs.forEach((a) => {
      gl.enableVertexAttribArray(a.loc);
      gl.vertexAttribPointer(a.loc, a.size, gl.FLOAT, false, 32, a.offset * 4);
    });
    gl.bindTexture(gl.TEXTURE_2D, tex[index]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const pass of index === 0 ? [1] : [0, 1]) { // the roller: no mirrored copies behind
      gl.uniform1f(uniforms.pass, pass);
      gl.drawArrays(gl.TRIANGLES, 0, meshes[index].count);
    }
    if (index === 0) {
      drawDust(local, focal, dustAlpha, shift);
      // (the full stop is part of the headline picture: turnSpheres keeps it turning)
    }
    else drawCubeDust(local, cubeRot, scale, focal, dustAlpha);
  };

  const layout = () => {
    gl.useProgram(program);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    aspect = w / h;
    gl.uniform1f(uniforms.aspect, aspect);
    head = null; // placed again for the new size
  };

  let time = 0;
  let last = 0;
  let frameId = 0;
  let visible = false;
  let mouseX = 0;
  let mouseY = 0;
  const tick = (now) => {
    frameId = 0;
    if (!visible) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    time += dt;
    tiltX += (mouseX - tiltX) * (1 - Math.exp(-dt * 2.5));
    tiltY += (mouseY - tiltY) * (1 - Math.exp(-dt * 2.5));
    if (!meshes[0]) { frameId = requestAnimationFrame(tick); return; }
    let local = time % LOOP;
    let index = 0;
    while (local >= SCENES[index].dur) local -= SCENES[index++].dur;
    if (index === 0) turnSpheres(now, time * 0.28); // the full stop turns as slowly as on the other pages
    draw(index, local);
    frameId = requestAnimationFrame(tick);
  };
  const run = () => {
    if (!frameId) {
      last = 0;
      frameId = requestAnimationFrame(tick);
    }
  };

  hero.append(canvas);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frameId);
    canvas.remove();
    giveUp();
  }, { once: true });
  const fonts = document.fonts
    ? Promise.race([Promise.all([document.fonts.load(BOLD), document.fonts.load(THIN)]), new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve();
  fonts.then(() => {
    layout();
    TS = canvas.width < 1100 ? 0.5 : 1;
    makeTextures();
    window.addEventListener('resize', layout, { passive: true });
    // the hero can still grow after loading (fonts, the navigation): the drawing follows its box
    if ('ResizeObserver' in window) new ResizeObserver(() => layout()).observe(canvas);
    if (finePointer) {
      window.addEventListener('pointermove', (event) => {
        mouseX = event.clientX / window.innerWidth - 0.5;
        mouseY = event.clientY / window.innerHeight - 0.5;
      }, { passive: true });
    }
    new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) run();
    }).observe(canvas);
  });
})();
