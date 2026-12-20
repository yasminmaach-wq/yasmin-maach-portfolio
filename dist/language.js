(() => {
  const preferenceKey = "maach-studio-language";
  // Keep language URLs stable for visitors and crawlers. Language changes are explicit links.

  document.querySelectorAll("[data-language]").forEach((link) => {
    link.addEventListener("click", () => {
      try {
        window.localStorage.setItem(preferenceKey, link.dataset.language);
      } catch (_) {
        // The language link still works if browser storage is unavailable.
      }
    });
  });

  const brandName = document.querySelector(".potrait-img-link > span");
  if (brandName && !brandName.classList.contains("brand-wordmark")) {
    const brandText = brandName.textContent.trim().toUpperCase();
    brandName.classList.add("brand-wordmark");
    brandName.setAttribute("aria-label", brandText);
    brandName.textContent = "";

    Array.from(brandText).forEach((character, index) => {
      const letter = document.createElement("span");
      letter.className = "brand-letter";
      letter.setAttribute("aria-hidden", "true");
      letter.style.setProperty("--letter-index", index);
      letter.textContent = character;
      brandName.append(letter);
    });
  }

  const siteNavigation = document.querySelector(".site-nav");
  const languageSwitcher = siteNavigation?.querySelector(".language-switcher");

  const navActionReference = languageSwitcher || siteNavigation?.querySelector(".site-nav-toggle");

  if (siteNavigation && navActionReference && !siteNavigation.querySelector(".nav-cta")) {
    const navCta = document.createElement("a");
    navCta.className = "nav-cta";
    navCta.href = document.documentElement.lang.startsWith("en") ? "/en/contact" : "/contact";
    navCta.textContent = document.documentElement.lang.startsWith("en") ? "Get in touch" : "Projekt anfragen";
    navActionReference.before(navCta);
  }

  const navigation = document.querySelector("#main-navigation");
  const navigationToggle = document.querySelector(".site-nav-toggle");

  if (navigation && navigationToggle) {
    const isEnglishNavigation = document.documentElement.lang.toLowerCase().startsWith("en");

    const updateNavigationState = (isOpen) => {
      document.body.classList.toggle("menu-open", isOpen);
      navigationToggle.setAttribute(
        "aria-label",
        isOpen
          ? (isEnglishNavigation ? "Close navigation" : "Navigation schließen")
          : (isEnglishNavigation ? "Open navigation" : "Navigation öffnen"),
      );
    };

    const closeNavigation = () => {
      if (!navigation.classList.contains("show")) return;

      if (window.bootstrap?.Collapse) {
        window.bootstrap.Collapse.getOrCreateInstance(navigation, { toggle: false }).hide();
      } else {
        navigation.classList.remove("show");
        navigationToggle.setAttribute("aria-expanded", "false");
        updateNavigationState(false);
      }
    };

    navigation.addEventListener("show.bs.collapse", () => updateNavigationState(true));
    navigation.addEventListener("hidden.bs.collapse", () => updateNavigationState(false));
    updateNavigationState(navigation.classList.contains("show"));

    navigation.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNavigation);
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".site-nav")) closeNavigation();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeNavigation();
        navigationToggle.focus();
      }
    });
  }

  const verticalMessage = document.querySelector(".vertical-message");
  const heroHeading = document.querySelector("body > header.row.g-3 > h1");
  const heroHeader = heroHeading?.closest("header");

  const alignVerticalMessageWithMenu = () => {
    if (!verticalMessage || !navigationToggle || !heroHeader) return;

    const toggleBounds = navigationToggle.getBoundingClientRect();
    const headerBounds = heroHeader.getBoundingClientRect();
    let toggleCenter = toggleBounds.left + toggleBounds.width / 2;
    if (!toggleBounds.width && siteNavigation) {
      // Wide screens show the menu items instead of the (hidden) menu button: keep the message
      // where the button's centre was – 22 px in from the right end of the header controls.
      const rightEdge = Math.max(
        ...[...siteNavigation.children].map((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.width ? bounds.right : -Infinity;
        }),
      );
      if (Number.isFinite(rightEdge)) toggleCenter = rightEdge - 22;
    }
    verticalMessage.style.setProperty(
      "--vertical-message-center",
      `${toggleCenter - headerBounds.left}px`
    );

  };

  window.addEventListener("resize", alignVerticalMessageWithMenu);
  requestAnimationFrame(alignVerticalMessageWithMenu);

  const lockVerticalMessageToHeading = () => {
    if (!verticalMessage || !heroHeading) return;

    const headingBounds = heroHeading.getBoundingClientRect();
    const messageBounds = verticalMessage.getBoundingClientRect();
    const currentTop = parseFloat(getComputedStyle(verticalMessage).top);
    const alignedTop = currentTop + (
      headingBounds.top + headingBounds.height / 2 -
      (messageBounds.top + messageBounds.height / 2)
    );

    verticalMessage.style.setProperty("--vertical-message-top", `${alignedTop}px`);
  };

  window.addEventListener("resize", lockVerticalMessageToHeading);
  requestAnimationFrame(lockVerticalMessageToHeading);
  document.fonts?.ready.then(lockVerticalMessageToHeading);

  document.querySelectorAll(".service-card").forEach((card) => {
    const details = card.querySelector(".service-card-details");
    if (!details) return;

    details.addEventListener("mouseleave", () => {
      if (details.closest(".shows-details")) return;
      details.open = false;
    });
  });

  // Services page, desktop: the scope of each service stands open in its card (no "Mehr
  // erfahren" to click); on smaller screens the cards fold again. Styled in main.css.
  const serviceSections = [...document.querySelectorAll(".services-section:not(.home-services-section)")];
  if (serviceSections.length) {
    const wide = window.matchMedia("(min-width: 992px)");
    const showServiceDetails = () => {
      serviceSections.forEach((section) => {
        section.classList.toggle("shows-details", wide.matches);
        section.querySelectorAll(".service-card-details").forEach((details) => {
          details.open = wide.matches;
        });
      });
    };
    showServiceDetails();
    wide.addEventListener("change", showServiceDetails);
  }

  const createHeroContrastFragment = (text) => {
    const fragment = document.createDocumentFragment();

    // Split on ordinary whitespace only, so a non-breaking space keeps "Webdesign ·" together.
    text.split(/([ \t\n\r]+)/).forEach((part) => {
      if (!part) return;
      if (/^[ \t\n\r]+$/.test(part)) {
        fragment.append(document.createTextNode(part));
        return;
      }

      const word = document.createElement("span");
      word.className = "hero-contrast-word";
      Array.from(part).forEach((character) => {
        const characterSpan = document.createElement("span");
        characterSpan.className = "hero-contrast-char";
        // Coda's middle dot sits high: it gets its own class to centre it on the capitals.
        if (character === "\u00b7") characterSpan.classList.add("hero-contrast-char--mid");
        characterSpan.textContent = character;
        word.append(characterSpan);
      });
      fragment.append(word);
    });

    return fragment;
  };

  const renderHeroContrastText = (element, text) => {
    element.replaceChildren(createHeroContrastFragment(text));
  };

  const heroSignatureMeta = document.querySelector(".hero-signature-meta");
  if (heroSignatureMeta) {
    renderHeroContrastText(heroSignatureMeta, heroSignatureMeta.textContent.trim());
  }

  const updateHeroTextContrast = (canvas) => {
    const characters = document.querySelectorAll(".hero-contrast-char");
    if (!canvas || !characters.length || !canvas.width || !canvas.height) return;

    const context = canvas.getContext("2d", { willReadFrequently: true });
    const canvasStyle = getComputedStyle(canvas);
    const canvasBounds = canvas.getBoundingClientRect();
    const localWidth = canvas.offsetWidth || canvasBounds.width;
    const localHeight = canvas.offsetHeight || canvasBounds.height;
    const [originX = localWidth / 2, originY = localHeight / 2] = canvasStyle.transformOrigin
      .split(" ")
      .map(Number.parseFloat);
    const matrix = new DOMMatrixReadOnly(
      canvasStyle.transform === "none" ? undefined : canvasStyle.transform,
    );
    const determinant = matrix.a * matrix.d - matrix.b * matrix.c;

    if (!determinant) return;

    const transformedCorners = [
      [0, 0],
      [localWidth, 0],
      [localWidth, localHeight],
      [0, localHeight],
    ].map(([x, y]) => ({
      x: originX + matrix.a * (x - originX) + matrix.c * (y - originY) + matrix.e,
      y: originY + matrix.b * (x - originX) + matrix.d * (y - originY) + matrix.f,
    }));
    const layoutLeft = canvasBounds.left - Math.min(...transformedCorners.map(({ x }) => x));
    const layoutTop = canvasBounds.top - Math.min(...transformedCorners.map(({ y }) => y));

    let pixels;
    try {
      pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    } catch (_) {
      return;
    }

    const animationCoversPoint = (screenX, screenY) => {
      const transformedX = screenX - layoutLeft - originX - matrix.e;
      const transformedY = screenY - layoutTop - originY - matrix.f;
      const localX = originX + (matrix.d * transformedX - matrix.c * transformedY) / determinant;
      const localY = originY + (-matrix.b * transformedX + matrix.a * transformedY) / determinant;

      if (localX < 0 || localY < 0 || localX >= localWidth || localY >= localHeight) {
        return false;
      }

      const pixelX = Math.min(canvas.width - 1, Math.floor((localX / localWidth) * canvas.width));
      const pixelY = Math.min(canvas.height - 1, Math.floor((localY / localHeight) * canvas.height));
      return pixels[(pixelY * canvas.width + pixelX) * 4 + 3] > 32;
    };

    characters.forEach((character) => {
      const bounds = character.getBoundingClientRect();
      const samplePoints = [
        [0.25, 0.3],
        [0.5, 0.3],
        [0.75, 0.3],
        [0.25, 0.65],
        [0.5, 0.65],
        [0.75, 0.65],
      ];
      const isCovered = samplePoints.some(([x, y]) =>
        animationCoversPoint(bounds.left + bounds.width * x, bounds.top + bounds.height * y),
      );
      character.classList.toggle("is-over-animation", isCovered);
    });
  };

  window.updateHeroTextContrast = updateHeroTextContrast;

  const heroScramble = document.querySelector(".hero-scramble");

  if (heroScramble) {
    let scrambleItems = [heroScramble.textContent.trim()];
    // The first line is shown as characters right away, so its middle dots are centred too.
    renderHeroContrastText(heroScramble, scrambleItems[0]);
    try {
      const parsedItems = JSON.parse(heroScramble.dataset.scrambleItems || "[]");
      if (Array.isArray(parsedItems) && parsedItems.length) {
        scrambleItems = parsedItems.filter((item) => typeof item === "string" && item.trim());
      }
    } catch (_) {
      // The visible fallback text remains available if the data is malformed.
    }

    const scrambleCharacters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%—·";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scrambleTimer = null;
    let repeatTimer = null;
    let activeItem = 0;

    // Phones: every line of the subtitle fits on at most three lines – a long one gets a
    // slightly smaller font (only as much as needed); the box keeps a fixed three-line height.
    const phone = window.matchMedia("(max-width: 767.98px)");
    const MAX_LINES = 3;
    const fitScramble = (text) => {
      heroScramble.style.fontSize = "";
      heroScramble.style.minHeight = "";
      if (!phone.matches || !heroScramble.clientWidth) return;
      const style = getComputedStyle(heroScramble);
      const base = parseFloat(style.fontSize);
      const ratio = parseFloat(style.lineHeight) / base || 1.2;
      const probe = heroScramble.cloneNode(false);
      probe.className = heroScramble.className.replace("hero-scramble", "");
      probe.removeAttribute("data-scramble-items");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;min-height:0;width:${heroScramble.clientWidth}px`;
      probe.textContent = text;
      heroScramble.parentElement.appendChild(probe);
      let size = base;
      const lines = () => Math.round(probe.getBoundingClientRect().height / (size * ratio));
      while (size > 12 && lines() > MAX_LINES) {
        size -= 0.5;
        probe.style.fontSize = `${size}px`;
      }
      probe.remove();
      heroScramble.style.minHeight = `${base * ratio * MAX_LINES}px`; // = main.css 3.6em at the normal size, not rounded: no jump, also when a long line gets a smaller font
      if (size < base) heroScramble.style.fontSize = `${size}px`;
    };
    window.addEventListener("resize", () => fitScramble(scrambleItems[activeItem]), { passive: true });

    const playScramble = ({ duration = 700, delay = 0 } = {}) => {
      window.clearTimeout(scrambleTimer);
      window.clearTimeout(repeatTimer);

      if (reducedMotion.matches) {
        renderHeroContrastText(heroScramble, scrambleItems.join(" "));
        return;
      }

      scrambleTimer = window.setTimeout(() => {
        const targetText = scrambleItems[activeItem];
        fitScramble(targetText);
        const letters = Array.from(targetText);
        const steps = Math.ceil(duration / 35);
        const revealed = new Array(letters.length).fill(false);
        let frame = 0;

        // The final text is laid out first and every character keeps the width of its final
        // glyph while it is scrambled: the line breaks stay where they will be, so nothing jumps
        // when the text has formed (the wider random capitals used to re-wrap the lines).
        renderHeroContrastText(heroScramble, targetText);
        const cells = [...heroScramble.querySelectorAll(".hero-contrast-char")];
        const finals = cells.map((cell) => cell.textContent);
        const widths = cells.map((cell) => cell.getBoundingClientRect().width);
        cells.forEach((cell, index) => {
          cell.style.display = "inline-block";
          cell.style.width = `${widths[index]}px`;
          cell.style.textAlign = "center";
          cell.style.whiteSpace = "nowrap";
        });
        // which cell belongs to which character (white space has no cell)
        const cellOf = [];
        let next = 0;
        letters.forEach((character, index) => {
          cellOf[index] = /[ \t\n\r]/.test(character) ? -1 : next++;
        });
        const settle = () => cells.forEach((cell, index) => {
          cell.textContent = finals[index];
          cell.style.removeProperty("display");
          cell.style.removeProperty("width");
          cell.style.removeProperty("text-align");
          cell.style.removeProperty("white-space");
        });

        const tick = window.setInterval(() => {
          const progress = frame / steps;
          letters.forEach((character, index) => {
            const cell = cells[cellOf[index]];
            if (!cell) return;
            if (!revealed[index] && progress > (index / letters.length) * 0.65) revealed[index] = true;
            // spaces (also non-breaking) and the middle dot stay as they are
            const keep = revealed[index] || /\s/.test(character) || character === "\u00b7";
            cell.textContent = keep
              ? character
              : scrambleCharacters[Math.floor(Math.random() * scrambleCharacters.length)];
          });

          frame += 1;
          if (frame > steps) {
            window.clearInterval(tick);
            settle();
            repeatTimer = window.setTimeout(() => {
              activeItem = (activeItem + 1) % scrambleItems.length;
              playScramble();
            }, 3500);
          }
        }, 35);
      }, delay);
    };

    // On the home page the subtitle only starts changing once the big wordmark stands
    // (hero-wordmark.js dispatches "maach:wordmark-entered"), so two effects never run at once.
    if (document.documentElement.classList.contains("js-entrance")) {
      let started = false;
      const start = () => {
        if (started) return;
        started = true;
        playScramble({ delay: 900 });
      };
      window.addEventListener("maach:wordmark-entered", start, { once: true });
      window.setTimeout(start, 13000);
    } else {
      playScramble({ delay: 300 });
    }
    reducedMotion.addEventListener("change", () => playScramble());
  }

  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const isLightSurface = (target) => {
    let element = target instanceof Element ? target : document.body;

    // The home hero uses a dark pseudo-element, so its transparent header needs an explicit dark surface.
    if (element.closest("body.home-page > header")) return false;

    while (element) {
      const values = window.getComputedStyle(element).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (values && values.length >= 3 && (values[3] ?? 1) > 0.05) {
        const brightness = values[0] * 0.299 + values[1] * 0.587 + values[2] * 0.114;
        return brightness > 150;
      }
      // The navigation is see-through: what counts is the page under it (measured below as
      // nav-on-dark / nav-on-light), not the body behind it – else the dot was black on a dark
      // navigation and disappeared between its buttons.
      if (element.classList?.contains("site-nav")) {
        const root = document.documentElement;
        if (root.classList.contains("nav-on-dark")) return false;
        if (root.classList.contains("nav-on-light")) return true;
      }
      element = element.parentElement;
    }

    return false;
  };

  if (finePointer.matches && !document.querySelector(".site-cursor")) {
    const cursor = document.createElement("div");
    const interactiveSelector = [
      "a",
      "button",
      "summary",
      "[role='button']",
      "input[type='button']",
      "input[type='submit']",
    ].join(",");

    cursor.className = "site-cursor";
    cursor.setAttribute("aria-hidden", "true");
    document.body.append(cursor);

    const updateCursorState = (target) => {
      const interactiveElement = target instanceof Element ? target.closest(interactiveSelector) : null;
      cursor.classList.toggle("is-active", Boolean(interactiveElement));
      cursor.classList.toggle("is-on-light", isLightSurface(target));
    };

    document.addEventListener("pointermove", (event) => {
      cursor.style.left = `${event.clientX}px`;
      cursor.style.top = `${event.clientY}px`;
      cursor.classList.add("is-visible");
      updateCursorState(event.target);
    });

    document.addEventListener("pointerover", (event) => updateCursorState(event.target));
    document.addEventListener("pointerout", (event) => updateCursorState(event.relatedTarget));
    document.documentElement.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"));
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (finePointer.matches && !reducedMotion.matches && !document.querySelector(".cursor-trail-dot")) {
    const trail = [];
    const trailLength = 9;
    const interactiveSelector = "a, button, summary, [role='button'], input[type='button'], input[type='submit']";
    let pointerX = 0;
    let pointerY = 0;
    let hasPointerPosition = false;

    for (let index = 0; index < trailLength; index += 1) {
      const dot = document.createElement("span");
      dot.className = "cursor-trail-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.style.setProperty("--cursor-trail-scale", String(1 - index * 0.085));
      dot.style.setProperty("--cursor-trail-opacity", String(0.64 - index * 0.06));
      document.body.append(dot);
      trail.push({ element: dot, x: 0, y: 0 });
    }

    const renderTrail = () => {
      if (hasPointerPosition) {
        trail.forEach((dot, index) => {
          const target = index === 0 ? { x: pointerX, y: pointerY } : trail[index - 1];
          const ease = Math.max(0.12, 0.34 - index * 0.022);
          dot.x += (target.x - dot.x) * ease;
          dot.y += (target.y - dot.y) * ease;
          dot.element.style.left = `${dot.x}px`;
          dot.element.style.top = `${dot.y}px`;
        });
      }

      window.requestAnimationFrame(renderTrail);
    };

    window.addEventListener("pointermove", (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      const isInteractive = event.target instanceof Element && Boolean(event.target.closest(interactiveSelector));
      const isOnLightSurface = isLightSurface(event.target);

      trail.forEach((dot) => {
        dot.element.classList.toggle("is-suppressed", isInteractive);
        dot.element.classList.toggle("is-on-light", isOnLightSurface);
      });

      if (!hasPointerPosition) {
        trail.forEach((dot) => {
          dot.x = pointerX;
          dot.y = pointerY;
          dot.element.classList.add("is-visible");
        });
        hasPointerPosition = true;
      }
    }, { passive: true });

    document.documentElement.addEventListener("mouseleave", () => {
      trail.forEach((dot) => dot.element.classList.remove("is-visible"));
    });

    document.documentElement.addEventListener("mouseenter", () => {
      if (hasPointerPosition) trail.forEach((dot) => dot.element.classList.add("is-visible"));
    });

    renderTrail();
  }
})();

/* Transparent header: logo, links and buttons turn dark over light surfaces and light over dark
   ones (html.nav-on-light, styled in main.css). The surface is read at the logo, in the middle of
   the header: the topmost element there with an opaque background (or a large painted
   ::before/::after), skipping images and films. The strip above the first section (body padding)
   uses --nav-top-fill. html.nav-adaptive is set by a tiny inline script in the page head; until
   this runs, main.css picks the likely colours from the page type (light pages: dark header). */
(() => {
  const root = document.documentElement;
  const nav = document.querySelector(".site-nav");
  if (!nav || !root.classList.contains("nav-adaptive")) return;

  const rgb = (value) => {
    const parts = (value || "").match(/[\d.]+/g);
    if (!parts || parts.length < 3) return null;
    const [r, g, b, a = 1] = parts.map(Number);
    return a < 0.5 ? null : [r, g, b];
  };
  const media = /^(img|video|canvas|picture|svg|iframe)$/i;
  const bodyColour = () => rgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255];

  // The surface colour and the element that paints it.
  let surface = null;
  const surfaceAt = (x, y) => {
    surface = null;
    for (const element of document.elementsFromPoint(x, y)) {
      if (element === root || element === document.body) break;
      if (nav.contains(element) || media.test(element.tagName)) continue;
      const own = rgb(getComputedStyle(element).backgroundColor);
      if (own) {
        surface = element;
        return own;
      }
      for (const pseudo of ["::before", "::after"]) {
        const style = getComputedStyle(element, pseudo);
        if (style.content === "none" || style.display === "none") continue;
        if (parseFloat(style.width) < element.clientWidth * 0.6 || parseFloat(style.height) < 40) continue;
        const painted = rgb(style.backgroundColor);
        if (painted) {
          surface = element;
          return painted;
        }
      }
    }
    return bodyColour();
  };

  let frame = 0;
  const update = () => {
    frame = 0;
    const box = nav.getBoundingClientRect();
    const logo = nav.querySelector(".potrait-img-link")?.getBoundingClientRect();
    const x = logo && logo.width ? logo.left + logo.width / 2 : box.left + 40;
    const y = box.top + box.height / 2;
    const strip = parseFloat(getComputedStyle(document.body).paddingTop) || 0;
    const atTop = window.scrollY + y < strip;
    const isLight = ([cr, cg, cb]) => (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255 > 0.55;
    // Where a dark and a light section meet under the header, a veil in one colour would show
    // as a blurred band over the other – so check just above and just below the header too.
    const edgeColours = atTop
      ? []
      : [surfaceAt(x, box.top + 4), surfaceAt(x, Math.min(window.innerHeight - 1, box.bottom + 14))];
    const colour = atTop
      ? rgb(getComputedStyle(document.body).getPropertyValue("--nav-top-fill")) || bodyColour()
      : surfaceAt(x, y);
    const [r, g, b] = colour;
    const light = isLight(colour);
    const atBoundary = edgeColours.some((edge) => isLight(edge) !== light);
    // Veil in the colour of the surface underneath, only while content runs under the header.
    // No veil over the grainy home hero (its film grain runs under the header; a flat veil
    // would show as a band there), nor at a dark/light boundary.
    const grainy = !atTop && surface?.querySelector(":scope > .hero-ambient");
    const scrolled = !grainy && !atBoundary && window.scrollY > Math.max(strip, 1) - box.height / 2;
    nav.style.setProperty("--nav-veil", scrolled ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / 0)`);
    root.classList.toggle("nav-on-light", light);
    root.classList.toggle("nav-on-dark", !light);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  setTimeout(schedule, 400);
})();

/* The ring round the round portrait (".cta-portrait-wrap"): a comet of fine light points circles
   the photo, as in the first particle version – densest and darkest at its head, its tail
   thinning out – but its points move organically:
   - its outline stays exactly as before (a third of a turn, in the band round the photo);
   - inside it the points stream: in at the front, through the dense part, back along the tail
     and out, carried by slow eddies that move neighbours together, each with a swirl of its own.
   Only while the ring is in view; with "reduce motion" the comet stands still. */
(() => {
  const wraps = [...document.querySelectorAll(".cta-portrait-wrap")];
  if (!wraps.length) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const PERIOD = 3.4; // seconds per turn, on average
  const MARGIN = 22;  // room round the wrap for the tail drifting out, px

  const surface = (start) => {
    let element = start;
    while (element) {
      const v = getComputedStyle(element).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (v && v.length >= 3 && (v[3] ?? 1) > 0.05) return v[0] * 0.299 + v[1] * 0.587 + v[2] * 0.114 > 150;
      element = element.parentElement;
    }
    return true;
  };

  wraps.forEach((wrap) => {
    const canvas = document.createElement("canvas");
    canvas.className = "cta-portrait-orbit";
    canvas.setAttribute("aria-hidden", "true");
    const context = canvas.getContext("2d");
    if (!context) return;
    wrap.prepend(canvas);
    wrap.classList.add("has-particle-orbit");

    // Each point streams through the comet on its own: it enters at the front, passes the dense
    // head and drifts back along the tail, spreading out, until it fades at the end – then it
    // starts at the front again. Meanwhile it is carried by slow eddies that move neighbouring
    // points together (like smoke), plus a little swirl of its own.
    const points = Array.from({ length: 2400 }, () => ({
      start: Math.random(),                 // where in its stream it begins
      rate: 0.1 + Math.random() * 0.22,     // how fast it streams back (share of the comet per s)
      out: Math.random(),                   // how far out in the band
      size: 0.5 + Math.random() * 1.0,
      f: 0.7 + Math.random() * 1.6,         // its own swirl
      phase: Math.random() * TAU,
      reach: 0.6 + Math.random() * 2.2,     // px of its own swirl
      smoke: Math.random(),                 // how far it drifts out in the tail
      keep: Math.random(),                  // thinning: which points stay in the thin ends
    }));

    let size = 0;
    let ratio = 1;
    let ink = "0, 0, 0";
    const layout = () => {
      size = wrap.clientWidth;
      ratio = Math.min(window.devicePixelRatio || 1, 3);
      canvas.style.inset = `${-MARGIN}px`;
      canvas.style.width = `${size + MARGIN * 2}px`;
      canvas.style.height = `${size + MARGIN * 2}px`;
      canvas.width = Math.round((size + MARGIN * 2) * ratio);
      canvas.height = Math.round((size + MARGIN * 2) * ratio);
      ink = surface(wrap) ? "0, 0, 0" : "255, 255, 255";
    };

    const draw = (now) => {
      if (!size) return;
      const t = still ? 0 : now / 1000;
      const c = size / 2 + MARGIN;
      const photo = wrap.querySelector(".cta-portrait");
      const inner = photo ? photo.offsetWidth / 2 + 1 : size * 0.45;
      const outer = size / 2 - 1;
      const band = outer - inner;
      // the same arc as the first particle version: a third of a turn, turning evenly
      const head = t / PERIOD;
      const length = 0.32;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, size + MARGIN * 2, size + MARGIN * 2);

      for (const p of points) {
        // along: 1 = the front of the arc, 0 = the end of its tail; densest at 0.44 (as before)
        const along = 1 - ((p.start + t * p.rate) % 1);
        const strength = along > 0.44 ? (1 - along) / 0.56 : along / 0.44;
        if (p.keep > 0.25 + 0.75 * strength) continue; // thinner towards the ends
        // slow eddies (neighbours move together) and a swirl of its own – all inside the band,
        // so the outline of the arc stays exactly as it was
        const e1 = Math.sin(along * 11 - t * 1.4 + p.out * 2.2);
        const e2 = Math.sin(along * 23 + t * 0.9 - p.out * 3.1);
        const own = Math.sin(t * p.f + p.phase);
        const ownB = Math.cos(t * p.f * 0.8 + p.phase);
        const out = Math.min(1, Math.max(0, p.out + e1 * 0.22 + e2 * 0.12 + own * 0.12));
        const a = (head - (1 - along) * length + (e1 * 0.006 + e2 * 0.003) + ownB * 0.004) * TAU - Math.PI / 2;
        const r = inner + band * out;
        const alpha = 0.95 * Math.pow(Math.max(0, strength), 1.3) * (0.72 + 0.28 * own);
        if (alpha <= 0.01) continue;
        context.fillStyle = `rgba(${ink}, ${alpha.toFixed(3)})`;
        context.beginPath();
        context.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, p.size / 2 + 0.2, 0, TAU);
        context.fill();
      }
    };

    let visible = false;
    let frame = 0;
    const tick = (now) => {
      frame = 0;
      draw(now);
      if (visible && !still) frame = requestAnimationFrame(tick);
    };
    layout();
    window.addEventListener("resize", () => { layout(); draw(performance.now()); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible && !frame) frame = requestAnimationFrame(tick);
      }).observe(wrap);
    } else {
      visible = true;
      frame = requestAnimationFrame(tick);
    }
  });
})();
