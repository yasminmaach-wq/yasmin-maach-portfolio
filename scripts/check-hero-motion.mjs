import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Since 2026-11-20 only the home pages have the hero sphere (work/services dropped it).
const files = ['index.html', 'en/index.html'];
for (const file of files) {
  const html = await readFile(`dist/${file}`, 'utf8');
  for (const [, attributes, source] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (!attributes.includes('application/ld+json')) new vm.Script(source, { filename: file });
  }
  const start = html.indexOf("        if (hero && window.matchMedia('(prefers-reduced-motion: no-preference)').matches)");
  const end = html.indexOf("        const context = canvas.getContext", start);
  assert(start >= 0 && end > start, `${file}: motion block`);
  const source = html.slice(start, end);
  const simulate = ({ reduced = false, fine = true } = {}) => {
    const events = new Map();
    const styles = new Map();
    const frames = [];
    const listen = (type, callback) => events.set(type, callback);
    const bounds = { left: 0, right: 1280, top: 112, bottom: 880, width: 1280, height: 768 };
    const context = {
      hero: { getBoundingClientRect: () => bounds },
      canvas: { style: { setProperty: (name, value) => styles.set(name, parseFloat(value)) } },
      document: { documentElement: { addEventListener: listen } },
      window: {
        innerHeight: 880,
        matchMedia: query => ({ matches: query.includes('no-preference') ? !reduced : fine }),
        addEventListener: listen,
      },
      requestAnimationFrame: callback => frames.push(callback),
    };
    vm.runInNewContext(source, context);
    const advance = (count = 70) => { for (let i = 0; i < count; i++) frames.shift()?.(); };
    const position = () => [styles.get('--service-motion-x'), styles.get('--service-motion-y')];
    return { events, frames, advance, position };
  };
  const motion = simulate();
  motion.advance();
  const baselineY = motion.position()[1];
  motion.events.get('pointermove')({ clientX: 64, clientY: 150 });
  motion.advance();
  const [leftX, upY] = motion.position();
  assert(leftX < -95 && leftX >= -112, `${file}: stronger left tracking`);
  assert(upY < baselineY - 60 && upY >= baselineY - 72, `${file}: upward tracking`);
  motion.events.get('pointermove')({ clientX: 1216, clientY: 840 });
  motion.advance();
  const [rightX, downY] = motion.position();
  assert(rightX > 95 && rightX <= 112, `${file}: stronger right tracking`);
  assert(downY > baselineY + 60 && downY <= baselineY + 72, `${file}: downward tracking`);
  motion.events.get('pointerleave')();
  motion.advance();
  assert(Math.abs(motion.position()[0]) < 0.1 && Math.abs(motion.position()[1] - baselineY) < 0.1, `${file}: smooth reset`);
  motion.events.get('pointermove')({ clientX: 1300, clientY: 900 });
  motion.advance();
  assert(Math.abs(motion.position()[0]) < 0.1, `${file}: outside hero`);
  assert(!simulate({ fine: false }).events.has('pointermove'), `${file}: no touch tracking`);
  assert.equal(simulate({ reduced: true }).frames.length, 0, `${file}: reduced motion respected`);
}
console.log(`Hero motion checks passed: ${files.length} pages, both axes, movement limits, pointer exit, touch devices and reduced motion.`);
