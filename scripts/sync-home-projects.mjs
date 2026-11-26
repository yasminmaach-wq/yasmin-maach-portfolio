// Übernimmt die ersten Projektkarten von work.html auf die Startseite (index.html),
// für Deutsch (work.html → index.html) und Englisch (en/work.html → en/index.html).
// Aufruf:  node scripts/sync-home-projects.mjs
// Synchronisiert Hauptordner und dist/ in einem Durchgang.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Anzahl der Projekte, die auf der Startseite erscheinen (die neuesten zuerst, wie auf /work).
const HOME_PROJECT_COUNT = 7;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const START = '<div class="work-page home-project-gallery">';
const END = '<a class="home-projects-more"';

async function sync(dir) {
  const work = await readFile(path.join(dir, 'work.html'), 'utf8');
  const listStart = work.indexOf('<div class="projects-list">');
  const listEnd = work.indexOf('<section class="cta-content', listStart);
  if (listStart < 0 || listEnd < 0) throw new Error(`${dir}/work.html: Projektliste nicht gefunden`);

  const articles = [...work.slice(listStart, listEnd).matchAll(/^([ \t]*)<article[\s\S]*?<\/article>/gm)]
    .slice(0, HOME_PROJECT_COUNT)
    .map(([block, indent]) =>
      block
        .split('\n')
        .map(line => line.replace(new RegExp(`^${indent}`), ''))
        .filter(line => line.trim() !== '')
        .map(line => ' '.repeat(12) + line)
        .join('\n'),
    );

  const indexFile = path.join(dir, 'index.html');
  const index = await readFile(indexFile, 'utf8');
  const start = index.indexOf(START);
  const end = index.indexOf(END, start);
  if (start < 0 || end < 0) throw new Error(`${indexFile}: Projektbereich nicht gefunden`);

  const gallery =
    `${START}\n          <div class="projects-list">\n` +
    articles.join('\n\n') +
    `\n          </div>\n        </div>\n        `;
  const updated = index.slice(0, start) + gallery + index.slice(end);
  if (updated !== index) await writeFile(indexFile, updated);
  console.log(`${path.relative(root, indexFile) || 'index.html'}: ${articles.length} Projekte ${updated !== index ? 'aktualisiert' : 'bereits aktuell'}`);
}

// Deutsch (/) und Englisch (/en), jeweils im Hauptordner und in dist/.
for (const base of [root, path.join(root, 'dist')]) {
  for (const lang of ['', 'en']) await sync(path.join(base, lang));
}
