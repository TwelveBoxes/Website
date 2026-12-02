// ---------------------------------------------------------------
// Twelve Boxes: the shared navigation, and links that print.
//
// Every page loads this file in its <head>. It adds the navigation bar
// at the top of the page. It also reads what a link can ask for:
//   ?sheet=filled|blank|both   which sheet to show (the page's Sheet buttons)
//   ?ink=color|black|dark      which ink to use (the page's Ink buttons). Sheets open in dark;
//                              the home page's print links ask for color, for paper handouts
//   ?level=1|2|3|4             how much of the sheet to show (the page's Level buttons)
//   ?keep=1,2                  on a blank sheet, the earlier levels that stay filled in
//   ?print                     open the print dialog once the sheet is drawn
// ---------------------------------------------------------------
(function () {
  // The sheets in the navigation. The story, in order, is always shown. The rest are under
  // "More", in the same groups as on the home page.
  const MAIN = [
    { slug: "bible", name: "Bible" },
    { slug: "history", name: "History" },
    { slug: "gospels", name: "Gospels" },
    { slug: "church", name: "Church" },
    { slug: "revelation", name: "Revelation" }
  ];
  const MORE = [
    { group: "People and places", pages: [
      { slug: "tribes", name: "Tribes" },
      { slug: "disciples", name: "Disciples" },
      { slug: "nations", name: "Nations" },
      { slug: "gates", name: "Gates" }
    ] },
    { group: "Worship and teaching", pages: [
      { slug: "feasts", name: "Feasts" },
      { slug: "temple", name: "Temple" },
      { slug: "breastpiece", name: "Breastpiece" },
      { slug: "parables", name: "Parables" },
      { slug: "prophecies", name: "Prophecies" }
    ] }
  ];
  const PAGES = MAIN.concat(...MORE.map(g => g.pages));

  // The site's root folder, worked out from where this file lives (assets/site.js).
  const root = new URL("..", document.currentScript.src);
  // On the web a folder address such as bible/ opens its index.html. A file opened from disk
  // does not, so there the address needs index.html spelled out.
  const local = location.protocol === "file:";
  const withIndex = href => href.replace(/\/(?=\?|#|$)/, "/index.html");
  const link = path => {
    const url = new URL(path, root).href;
    return local ? withIndex(url) : url;
  };

  const params = new URLSearchParams(location.search);

  document.addEventListener("DOMContentLoaded", () => {
    // ---- The navigation bar ----
    const here = PAGES.find(p => location.pathname.includes("/" + p.slug + "/"));
    const make = (tag, attrs, ...kids) => {
      const node = document.createElement(tag);
      for (const k in attrs) node.setAttribute(k, attrs[k]);
      node.append(...kids);
      return node;
    };
    const pageLink = p => make("a", p === here ? { href: link(p.slug + "/"), "aria-current": "page" } : { href: link(p.slug + "/") }, p.name);
    // "More" opens a small menu. On a sheet from the menu, the button shows that sheet's name.
    const inMore = here && !MAIN.includes(here);
    const more = make("details", { class: inMore ? "more here" : "more" },
      make("summary", {}, inMore ? here.name : "More"),
      make("div", { class: "menu" }, ...MORE.map(g =>
        make("div", { class: "group" }, make("p", {}, g.group), ...g.pages.map(pageLink))),
        // Under the sheets, a link to the page about the site, its sources and corrections.
        make("a", location.pathname.includes("/about/") ? { class: "menu-foot", href: link("about/"), "aria-current": "page" } : { class: "menu-foot", href: link("about/") },
          "About, sources and corrections")));
    const nav = make("nav", { class: "site-nav", "aria-label": "Twelve Boxes" },
      make("a", { class: "brand", href: link("./") }, "Twelve ", make("i", {}, "Boxes")),
      make("div", { class: "right" }, make("div", { class: "links" }, ...MAIN.map(pageLink)), more));
    document.body.prepend(nav);
    // The menu closes on a click anywhere else, or on Escape.
    document.addEventListener("click", e => { if (more.open && !more.contains(e.target)) more.open = false; });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && more.open) { more.open = false; more.querySelector("summary").focus(); }
    });
    // On a narrow screen the links scroll sideways, so bring the current sheet's link into view.
    const links = nav.querySelector(".links"), current = links.querySelector("[aria-current]");
    if (current && links.scrollWidth > links.clientWidth) {
      links.scrollLeft = current.offsetLeft - links.offsetLeft - (links.clientWidth - current.offsetWidth) / 2;
    }

    // Folder links written into a page (the home page cards) also need index.html from disk.
    if (local) {
      document.querySelectorAll("a[href]").forEach(a => {
        const href = a.getAttribute("href");
        if (!/^[a-z]+:/i.test(href) && !href.startsWith("#")) a.setAttribute("href", withIndex(href));
      });
    }

    // The sheet, ink, level and keep choices in a link are read by twelve.js once the sheet is drawn.

    sheetZoom();
  });

  // ---- Phones: the page stays put, and only the sheet zooms ----
  // On a touch screen, pinching on a sheet page zooms only the drawing, inside its frame. One finger
  // moves around a zoomed drawing, and a double tap zooms in on that spot or back out. The page
  // around the drawing keeps its size, so the navigation and controls stay where they are.
  function sheetZoom() {
    const canvases = [...document.querySelectorAll(".canvas")];
    if (!canvases.length || !matchMedia("(pointer: coarse)").matches) return;
    document.documentElement.classList.add("touch");
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) viewport.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1");
    // Safari on the iPhone ignores that setting, so its own pinch gesture on the page is stopped here.
    ["gesturestart", "gesturechange"].forEach(type => document.addEventListener(type, e => e.preventDefault()));
    document.addEventListener("touchmove", e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    const hint = document.createElement("p");
    hint.className = "zoom-hint";
    hint.textContent = "Pinch the sheet to zoom. Double-tap to zoom in or out.";
    canvases[0].before(hint);
    canvases.forEach(zoomable);
  }

  function zoomable(canvas) {
    const svg = canvas.querySelector("svg");
    let s = 1, x = 0, y = 0;            // the drawing's scale, and its offset inside the frame
    let pinch = null, pan = null, lastTap = 0, tap = null;
    const at = touch => {
      const b = canvas.getBoundingClientRect();
      return { px: touch.clientX - b.left, py: touch.clientY - b.top };
    };
    const show = () => {
      svg.style.transform = s > 1 ? `translate(${x}px, ${y}px) scale(${s})` : "";
      canvas.classList.toggle("zoomed", s > 1);
    };
    // The drawing never shrinks below the frame, never grows past six times, and never leaves a gap.
    const keepInside = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      s = Math.min(6, Math.max(1, s));
      x = Math.min(0, Math.max(w - w * s, x));
      y = Math.min(0, Math.max(h - h * s, y));
    };
    // Zoom to scale "to", keeping the drawing's point that was at (px, py) in the frame at (qx, qy).
    const zoomAround = (from, px, py, qx, qy, to) => {
      const cx = (px - from.x) / from.s, cy = (py - from.y) / from.s;
      s = to; x = qx - cx * s; y = qy - cy * s;
      keepInside(); show();
    };

    canvas.addEventListener("touchstart", e => {
      // A tap is one finger, down and up quickly without moving. Anything else is not a tap.
      tap = e.touches.length === 1 ? { ...at(e.touches[0]), t: Date.now() } : null;
      if (e.touches.length === 2) {
        const [a, b] = [...e.touches].map(at);
        pinch = { d: Math.hypot(a.px - b.px, a.py - b.py), mx: (a.px + b.px) / 2, my: (a.py + b.py) / 2, s, x, y };
        pan = null;
      } else if (e.touches.length === 1 && s > 1) {
        const p = at(e.touches[0]);
        pan = { px: p.px, py: p.py, x, y };
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (tap && (e.touches.length > 1 || Math.hypot(at(e.touches[0]).px - tap.px, at(e.touches[0]).py - tap.py) > 10)) tap = null;
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        const [a, b] = [...e.touches].map(at);
        const d = Math.hypot(a.px - b.px, a.py - b.py);
        zoomAround(pinch, pinch.mx, pinch.my, (a.px + b.px) / 2, (a.py + b.py) / 2, pinch.s * d / pinch.d);
      } else if (pan && e.touches.length === 1) {
        // One finger moves a zoomed drawing. On an unzoomed drawing it scrolls the page as usual.
        e.preventDefault();
        const p = at(e.touches[0]);
        x = pan.x + p.px - pan.px; y = pan.y + p.py - pan.py;
        keepInside(); show();
      }
    }, { passive: false });

    canvas.addEventListener("touchend", e => {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length === 1 && s > 1) {
        const p = at(e.touches[0]);
        pan = { px: p.px, py: p.py, x, y };
      }
      if (e.touches.length > 0) return;
      pan = null;
      // A double tap zooms in on that spot, or back out to the whole sheet.
      const now = Date.now(), wasTap = tap && now - tap.t < 300;
      tap = null;
      if (!wasTap) { lastTap = 0; return; }
      if (now - lastTap < 320) {
        const p = at(e.changedTouches[0]);
        if (s > 1) { s = 1; x = 0; y = 0; show(); }
        else zoomAround({ s, x, y }, p.px, p.py, p.px, p.py, 2.5);
        lastTap = 0;
      } else {
        lastTap = now;
      }
    });

    // Printing always shows the whole sheet.
    window.addEventListener("beforeprint", () => { s = 1; x = 0; y = 0; show(); });
  }

  // ---- Print from the link ----
  // Wait until the sheet is drawn with its fonts (twelve.js says so with "twelve:drawn"), then open
  // the print dialog. The ?print is then taken out of the address, so reloading does not print again.
  if (params.has("print")) {
    document.addEventListener("twelve:drawn", () => setTimeout(() => {
      params.delete("print");
      const query = params.toString();
      history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + location.hash);
      window.print();
    }, 250), { once: true });
  }
})();
