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
let imageCount = 0;
let serviceCount = 0;

for (const file of files) {
  const html = await readFile(path.join(root, file), 'utf8');
  const tags = [...html.matchAll(/<(?:meta|link)\b[^>]*>/g)].map(match => attrs(match[0]));
  const one = predicate => {
    const found = tags.filter(predicate);
    assert.equal(found.length, 1, `${file}: expected exactly one matching metadata tag`);
    return found[0];
  };
  const canonical = `${origin}/${routeFor(file)}`;
  const favicon = one(tag => tag.rel === 'icon' && tag.type === 'image/png');
  assert.equal(favicon.href, '/favicon.png', `${file}: stable crawlable brand favicon`);
  assert.equal(favicon.sizes, '96x96', `${file}: high-resolution search favicon`);
  assert.equal(one(tag => tag.rel === 'icon' && tag.type === 'image/x-icon').href, '/favicon.ico', `${file}: stable ICO fallback`);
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
  for (const dimension of ['width', 'height']) assert(Number(one(tag => tag.property === `og:image:${dimension}`).content) > 0, `${file}: sharing image ${dimension}`);
  assert.equal(one(tag => tag.property === 'og:image:type').content, 'image/png', `${file}: sharing image type`);
  assert(!html.includes('https://maach.studio.com'), `${file}: incorrect domain`);
  assert.equal((html.match(/<h1\b/g) || []).length, 1, `${file}: one main heading`);

  const errorPage = /(?:^|\/)404\.html$/.test(file);
  const ids = [...html.matchAll(/(?:^|\s)id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, `${file}: duplicate element IDs`);
  const robots = one(tag => tag.name === 'robots').content;
  assert.equal(robots.includes('noindex'), errorPage, `${file}: indexing directive`);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
  assert.equal(schemas.length, errorPage ? 0 : 1, `${file}: structured data`);
  if (!errorPage) {
    const graph = schemas[0]['@graph'];
    if (['index.html', 'work.html', 'services.html', 'en/index.html', 'en/work.html', 'en/services.html'].includes(file)) {
      const pageEntity = graph.find(item => item['@id'] === `${canonical}#webpage`);
      assert.equal(pageEntity?.name, title[0][1].replace(/&amp;/g, '&'), `${file}: customer-focused title matches page schema`);
      assert.equal(pageEntity?.description, description, `${file}: customer-focused description matches page schema`);
      assert.equal(one(tag => tag.property === 'og:description').content, description, `${file}: sharing description matches search copy`);
    }
    assert.equal(schemas[0]['@context'], 'https://schema.org');
    assert(graph.some(item => item.url === canonical && item['@id'] === `${canonical}#webpage`), `${file}: page schema`);
    if (/project\d/.test(file)) assert(graph.some(item => item['@type'] === 'CreativeWork'), `${file}: project schema`);
    const studio = graph.find(item => item['@type'] === 'Organization');
    assert.equal(studio.address.addressLocality, 'Innsbruck', `${file}: business location`);
    assert(Number(studio.logo.width) > 0 && Number(studio.logo.height) > 0, `${file}: logo dimensions`);
    if (/(?:^|\/)services\.html$/.test(file)) {
      const services = graph.filter(item => item['@type'] === 'Service');
      const expected = 3; // UI/UX Design, Web Design, Branding – the same on both languages
      assert.equal(services.length, expected, `${file}: all visible services described`);
      const catalog = graph.find(item => item['@type'] === 'OfferCatalog');
      assert.equal(catalog.numberOfItems, expected, `${file}: service catalog size`);
      assert.equal(catalog.itemListElement.length, expected, `${file}: service offers`);
      for (const service of services) {
        const fragment = new URL(service.url).hash.slice(1);
        assert(ids.includes(fragment), `${file}: service anchor ${fragment}`);
        assert.equal(service.provider['@id'], `${origin}/#studio`, `${file}: service provider`);
        assert(service.description.length > 20, `${file}: service description`);
      }
      serviceCount += services.length;
    }
    if (/(?:^|\/)work\.html$/.test(file)) {
      assert(/<body class="work-page">/.test(html), `${file}: shared project gallery layout`);
      const list = graph.find(item => item['@type'] === 'ItemList');
      const targets = [...new Set([...html.matchAll(/<div class="project-content\b[^"]*">([\s\S]*?)<\/div>/g)].flatMap(match => {
        const href = match[1].match(/<a href="([^"]+)">\s*<h2>/)?.[1];
        return href ? [new URL(href, canonical).href] : [];
      }))];
      assert.deepEqual(list.itemListElement.map(item => item.item.url), targets, `${file}: portfolio data matches visible projects`);
      assert.equal(list.numberOfItems, targets.length, `${file}: project count`);
      list.itemListElement.forEach((item, index) => assert.equal(item.position, index + 1, `${file}: project order`));
      const firstCard = html.match(/<article\b[^>]*class="project-item\b[^"]*"[^>]*>[\s\S]*?<\/article>/)?.[0];
      assert(firstCard?.includes('id="pfeil-toepferei"'), `${file}: Pfeil Töpferei is the first project card`);
      const wabenwerkCard = html.match(/<article\b[^>]*id="wabenwerk"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(wabenwerkCard.includes('project-item--wabenwerk'), `${file}: Wabenwerk card follows`);
      const cloudlineCard = html.match(/<article\b[^>]*id="cloudline"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(cloudlineCard.includes('project-item--cloudline'), `${file}: Cloudline Suites card follows`);
      const bohemeCard = html.match(/<article\b[^>]*id="boheme"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(bohemeCard.includes('project-item--boheme'), `${file}: Bohème card follows`);
      const knackCard = html.match(/<article\b[^>]*id="knack"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(knackCard.includes('project-item--knack'), `${file}: Knack card follows`);
      const everyPeakCard = html.match(/<article\b[^>]*id="every-peak"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(everyPeakCard.includes('project-item--every-peak-app'), `${file}: isolated EveryPeak app preview styles`);
      assert.equal((everyPeakCard.match(/class="project-phone project-phone--/g) || []).length, 2, `${file}: both EveryPeak phones remain present`);
      const rightPhone = everyPeakCard.match(/<span class="project-phone project-phone--right">[\s\S]*?<\/video>/)?.[0] || '';
      const mapVideoSource = rightPhone.match(/data-src="([^"]+every-peak-map-demo-20261111(?:-c)?\.mp4(?:\?[^"]*)?)"/)?.[1];
      assert(mapVideoSource, `${file}: new EveryPeak map recording in the right phone`);
      await access(path.join(root, new URL(mapVideoSource, canonical).pathname));
      const mapPoster = rightPhone.match(/poster="([^"]+every-peak-map-demo-20261111\.(?:jpg|webp))"/)?.[1];
      assert(mapPoster, `${file}: clean first-frame poster for the new map recording`);
      await access(path.join(root, new URL(mapPoster, canonical).pathname));
      for (const attribute of ['autoplay', 'muted', 'loop', 'playsinline']) {
        assert(new RegExp(`\\b${attribute}\\b`).test(rightPhone), `${file}: map preview ${attribute}`);
      }
      assert(/every-peak-demo-one(?:-c)?\.mp4/.test(everyPeakCard), `${file}: left phone recording remains unchanged`);
      const everyPeakWebCard = html.match(/<article\b[^>]*id="every-peak-duplicate"[^>]*>[\s\S]*?<\/article>/)?.[0] || '';
      assert(everyPeakWebCard.includes('project-item--every-peak-web'), `${file}: isolated EveryPeak web preview styles`);
      const whiteLaptopSource = everyPeakWebCard.match(/data-src="([^"]+every-peak-laptop-mockup-white(?:-c)?\.mp4(?:\?[^"]*)?)"/)?.[1];
      assert(whiteLaptopSource, `${file}: white-background EveryPeak laptop film`);
      await access(path.join(root, new URL(whiteLaptopSource, canonical).pathname));
      // The film cards (Wabenwerk first, then Cloudline Suites, Bohème and Knack): silent, lightweight previews.
      for (const [card, name, film] of [[firstCard, 'Pfeil Töpferei', 'pfeil-toepferei'], [wabenwerkCard, 'Wabenwerk', 'wabenwerk'], [cloudlineCard, 'Cloudline Suites', 'cloudline'], [bohemeCard, 'Bohème', 'boheme'], [knackCard, 'Knack', 'knack']]) {
        assert(card.includes(`<h2>${name}</h2>`) && card.includes('2026'), `${file}: ${name} title and year`);
        const preview = card.match(/<video\b[^>]*>/)?.[0] || '';
        for (const attribute of ['autoplay', 'muted', 'loop', 'playsinline', 'data-reduced-motion-poster']) {
          assert(new RegExp(`\\b${attribute}\\b`).test(preview), `${file}: ${name} preview ${attribute}`);
        }
        assert(preview.includes('poster=') && preview.includes('preload="none"'), `${file}: ${name} lightweight poster preview`);
        const previewSource = card.match(new RegExp(`data-src="([^"]+${film}-preview\\.mp4(?:\\?v=[^"]+)?)"`))?.[1];
        assert(previewSource, `${file}: ${name} preview video source`);
        await access(path.join(root, new URL(previewSource, canonical).pathname));
        const poster = preview.match(/poster="([^"]+)"/)?.[1];
        await access(path.join(root, new URL(poster, canonical).pathname));
      }
    }
    // Film project pages: playable video, sound only on request, full aspect ratio, film present.
    for (const [page, id, film, name] of [['project8', 'boheme-video', 'boheme', 'Bohème'], ['project9', 'cloudline-video', 'cloudline', 'Cloudline Suites'], ['project11', 'wabenwerk-video', 'wabenwerk', 'Wabenwerk'], ['project13', 'pfeil-toepferei-video', 'pfeil-toepferei', 'Pfeil Töpferei']]) {
      if (!new RegExp(`(?:^|/)${page}\\.html$`).test(file)) continue;
      const video = html.match(new RegExp(`<video\\b[^>]*id="${id}"[^>]*>`))?.[0] || '';
      assert(/\bcontrols\b/.test(video) && /\bplaysinline\b/.test(video), `${file}: playable ${name} video`);
      assert(!/\b(?:autoplay|muted)\b/.test(video), `${file}: ${name} sound is visitor-controlled, not automatic`);
      assert(video.includes('width="1920"') && video.includes('height="1080"'), `${file}: full ${name} video aspect ratio`);
      const source = html.match(new RegExp(`<source src="([^"]+${film}-project\\.mp4(?:\\?v=[^"]+)?)"`))?.[1];
      assert(source, `${file}: ${name} film with sound`);
      await access(path.join(root, new URL(source, canonical).pathname));
      assert(graph.some(item => item['@type'] === 'CreativeWork' && item.name === name), `${file}: ${name} project data`);
    }
    if (/(?:^|\/)project7\.html$/.test(file)) {
      const video = html.match(/<video\b[^>]*id="knack-video"[^>]*>/)?.[0] || '';
      assert(/\bcontrols\b/.test(video) && /\bplaysinline\b/.test(video), `${file}: playable Knack video`);
      assert(!/\b(?:autoplay|muted)\b/.test(video), `${file}: sound is visitor-controlled, not automatic`);
      assert(video.includes('width="1920"') && video.includes('height="1080"'), `${file}: full video aspect ratio`);
      assert(graph.some(item => item['@type'] === 'CreativeWork' && item.name === 'Knack'), `${file}: Knack project data`);
    }
  }

  for (const tag of tags.filter(tag => tag.property === 'og:image' || tag.name === 'twitter:image')) {
    const image = new URL(tag.content);
    assert.equal(image.origin, origin, `${file}: image host`);
    await access(path.join(root, image.pathname));
  }
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const image = attrs(match[0]);
    assert('alt' in image, `${file}: image alt text`);
    assert(Number(image.width) > 0 && Number(image.height) > 0, `${file}: intrinsic image dimensions`);
    assert.equal(image.decoding, 'async', `${file}: image decoding`);
    assert(['lazy', 'eager'].includes(image.loading), `${file}: image loading strategy`);
    imageCount++;
  }
  for (const match of html.matchAll(/<(?:a|img|script|source|video)\b[^>]*(?:href|src|poster)="([^"]+)"/g)) {
    const target = match[1];
    if (/^(?:#|[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) continue;
    const url = new URL(target, canonical);
    await access(path.join(root, decodeURIComponent(fileFor(url.pathname))));
  }
  pages.set(canonical, { file, tags, errorPage, html, ids });
}

const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
assert.equal(new Set(sitemapUrls).size, sitemapUrls.length, 'Duplicate sitemap URLs');
assert.equal(sitemapUrls.length, files.length - 2, 'All indexable pages belong in sitemap');
for (const url of sitemapUrls) assert(pages.has(url) && !pages.get(url).errorPage, `Invalid sitemap URL: ${url}`);
for (const [url, page] of pages) {
  for (const match of page.html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    const target = new URL(match[1], url);
    if (target.origin !== origin || !target.hash) continue;
    const targetPage = pages.get(`${origin}${target.pathname}`);
    assert(targetPage, `${url}: anchor page exists ${target.href}`);
    assert(targetPage.ids.includes(decodeURIComponent(target.hash.slice(1))), `${url}: anchor target exists ${target.href}`);
  }
  for (const alternate of page.tags.filter(tag => tag.hreflang && tag.hreflang !== 'x-default')) {
    const counterpart = pages.get(alternate.href);
    assert(counterpart, `${url}: missing language version`);
    assert(counterpart.tags.some(tag => tag.hreflang && tag.href === url), `${url}: language references are not reciprocal`);
  }
}
assert(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'), 'Image sitemap namespace');
let sitemapImageCount = 0;
for (const match of sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const url = match[1].match(/<loc>([^<]+)<\/loc>/)[1];
  const page = pages.get(url);
  const actual = [
    ...page.html.matchAll(/<img\b[^>]*src="([^"]+)"/g),
    ...page.html.matchAll(/<video\b[^>]*poster="([^"]+)"/g),
  ].map(image => new URL(image[1], url).href);
  for (const image of match[1].matchAll(/<image:loc>([^<]+)<\/image:loc>/g)) {
    assert(actual.includes(image[1]), `${url}: sitemap image appears on page`);
    sitemapImageCount++;
  }
}
const robots = await readFile(path.join(root, 'robots.txt'), 'utf8');
const faviconBytes = await readFile(path.join(root, 'favicon.png'));
assert.equal(faviconBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Search favicon is a valid PNG');
assert.equal(faviconBytes.readUInt32BE(16), 96, 'Search favicon width matches HTML dimensions');
assert.equal(faviconBytes.readUInt32BE(20), 96, 'Search favicon is square');
assert(robots.includes(`Sitemap: ${origin}/sitemap.xml`), 'Sitemap discovery');
assert(!/^Disallow:\s*\/\s*$/m.test(robots), 'Crawling must not be blocked');
const language = await readFile(path.join(root, 'language.js'), 'utf8');
assert(!language.includes('location.replace'), 'Language URLs must not redirect automatically');
const stylesheet = await readFile(path.join(root, 'main.css'), 'utf8');
assert(/\.work-page \.project-item--every-peak-app \.project-phone-preview\s*\{\s*background:\s*#fff;/.test(stylesheet), 'EveryPeak preview has a white background');
assert(stylesheet.includes('height: calc(100% - 128px)'), 'EveryPeak preview reserves space for its caption');
assert(/\.work-page \.project-item--every-peak-web \.project-preview-video\s*\{\s*background:\s*#fff;/.test(stylesheet), 'EveryPeak laptop card has a white background');
assert(/\.work-page \.project-item--every-peak-app \.project-phone\s*\{[^}]*box-shadow:\s*none;/.test(stylesheet), 'EveryPeak devices have no outer shadow');
assert(/\.work-page \.project-item--knack \.project-image > a\s*\{\s*background:\s*#fff;/.test(stylesheet), 'Knack card has a white background');
assert(!/\.work-page \.project-item--knack(?::hover|::after)/.test(stylesheet), 'Knack inherits the shared overlay and caption hover effect');
assert(!/\.work-page \.project-item--knack \.project-image > a > video\s*\{[^}]*transform:/.test(stylesheet), 'Knack inherits the shared video hover zoom');
assert(/\.project-detail--knack \.project-detail-media\s*\{[^}]*background:\s*#fff;/.test(stylesheet), 'Knack project video has a white background');
console.log(`SEO checks passed: ${files.length} pages, ${sitemapUrls.length} sitemap URLs, ${imageCount} images with dimensions, ${sitemapImageCount} sitemap images, ${serviceCount} services, portfolio data, metadata, language references and internal anchor links.`);
