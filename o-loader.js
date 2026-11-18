/* maach.studio – the O as a page-change indicator: when an internal page takes a moment to
   load, the small shimmering O turns in the bottom right corner (styled in main.css).
   Only appears after a short delay, so fast page changes show nothing. */
(() => {
  const mark = document.createElement('div');
  mark.className = 'o-loader';
  mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<img src="/images/o-mark.webp" width="240" height="240" alt="" loading="eager" decoding="async" />';
  let timer = null;

  const hide = () => {
    window.clearTimeout(timer);
    mark.classList.remove('is-visible');
    mark.remove();
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download')) return;
    if (link.target && link.target !== '_self') return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    // Jumps within the same page (anchors) are not page changes.
    if (url.pathname === window.location.pathname && url.search === window.location.search) return;

    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      document.body.append(mark);
      window.requestAnimationFrame(() => mark.classList.add('is-visible'));
    }, 180);
  });

  // Back/forward cache: never come back with the O still turning.
  window.addEventListener('pageshow', hide);
  window.addEventListener('pagehide', () => window.clearTimeout(timer));
})();
