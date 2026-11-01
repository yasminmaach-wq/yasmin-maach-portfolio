import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(process.argv[2] || 'dist');
const origin = 'https://maach-studio.com';
const files = [
  ...(await readdir(root)).filter(file => file.endsWith('.html')),
  ...(await readdir(path.join(root, 'en'))).filter(file => file.endsWith('.html')).map(file => `en/${file}`),
];
const routeFor = file => file.replace(/index\.html$/, '').replace(/\.html$/, '');
const fileFor = urlPath => urlPath.endsWith('/') ? `${urlPath}index.html` : /\.[a-z\d]+$/i.test(urlPath) ? urlPath : `${urlPath}.html`;
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(match => [match[1], match[2]]));
const pages = new Map();
const titles = new Set();
const descriptions = new Set();

for (const file of files) {
  const html = await readFile(path.join(root, file), 'utf8');
  const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/g)].map(match => attrs(match[0]));
  const one = predicate => {
    const found = tags.filter(predicate);
    assert.equal(found.length, 1, `${file}: expected exactly one matching metadata tag`);
    return found[0];
  };
  const canonical = `${origin}/${routeFor(file)}`;
  const title = [...html.matchAll(/<title>([^<]+)<\/title>/g)];
  assert.equal(title.length, 1, `${file}: title`);
  assert(!titles.has(title[0][1]), `${file}: duplicate title`);
  titles.add(title[0][1]);
  const description = one(tag => tag.name === 'description').content;
  assert(description.length >= 70 && description.length <= 180, `${file}: description length`);
  assert(!descriptions.has(description), `${file}: duplicate description`);
  descriptions.add(description);
  assert.equal(one(tag => tag.rel === 'canonical').href, canonical, `${file}: canonical URL`);
  assert.equal(one(tag => tag.property === 'og:url').content, canonical, `${file}: sharing URL`);
  assert.equal(one(tag => tag.property === 'og:title').content, title[0][1], `${file}: sharing title`);
  assert.equal(one(tag => tag.name === 'twitter:description').content, description, `${file}: sharing description`);
  assert.equal(one(tag => tag.property === 'og:locale').content, file.startsWith('en/') ? 'en_US' : 'de_AT', `${file}: locale`);
  assert(!html.includes('https://maach.studio.com'), `${file}: incorrect domain`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, `${file}: one main heading`);

  const errorPage = /(?:^|\/)404\.html$/.test(file);
  const robots = one(tag => tag.name === 'robots').content;
  assert.equal(robots.includes('noindex'), errorPage, `${file}: indexing directive`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
  assert.equal(schemas.length, errorPage ? 0 : 1, `${file}: structured data`);
  if (!errorPage) {
    const graph = schemas[0]['@graph'];
    assert.equal(schemas[0]['@context'], 'https://schema.org');
    assert(graph.some(item => item.url === canonical && item['@id'] === `${canonical}#webpage`), `${file}: page schema`);
    if (/project\d/.test(file)) assert(graph.some(item => item['@type'] === 'CreativeWork'), `${file}: project schema`);
  }

  for (const tag of tags.filter(tag => tag.property === 'og:image' || tag.name === 'twitter:image')) {
    const image = new URL(tag.content);
    assert.equal(image.origin, origin, `${file}: image host`);
    await access(path.join(root, image.pathname));
  }
  for (const match of html.matchAll(/<img\b[^>]*>/g)) assert(/\balt=/.test(match[0]), `${file}: image alt text`);
  for (const match of html.matchAll(/<(?:a|img|script|source|video)\b[^>]*(?:href|src|poster)="([^"]+)"/g)) {
    const target = match[1];
    if (/^(?:#|[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) continue;
    const url = new URL(target, canonical);
    await access(path.join(root, decodeURIComponent(fileFor(url.pathname))));
  }
  pages.set(canonical, { file, tags, errorPage });
}

const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, 'Duplicate sitemap URLs');
assert.equal(sitemapUrls.length, files.length - 2, 'All indexable pages belong in sitemap');
for (const url of sitemapUrls) assert(pages.has(url) && !pages.get(url).errorPage, `Invalid sitemap URL: ${url}`);
for (const [url, page] of pages) {
  for (const alternate of page.tags.filter(tag => tag.hreflang && tag.hreflang !== 'x-default')) {
    const counterpart = pages.get(alternate.href);
    assert(counterpart, `${url}: missing language version`);
    assert(counterpart.tags.some(tag => tag.hreflang && tag.href === url), `${url}: language references are not reciprocal`);
  }
}
const robots = await readFile(path.join(root, 'robots.txt'), 'utf8');
assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`), 'Sitemap discovery');
assert(!/^Disallow:\s*\/\s*$/m.test(robots), 'Crawling must not be blocked');
const language = await readFile(path.join(root, 'language.js'), 'utf8');
assert(!language.includes('location.replace'), 'Language URLs must not redirect automatically');
console.log(`SEO checks passed: ${files.length} pages, ${sitemapUrls.length} sitemap URLs, metadata, structured data, language references, images and internal links.`);
