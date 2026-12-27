// ---------------------------------------------------------------
// Twelve Boxes: the shared navigation, and links that print.
//
// Every page loads this file in its <head>. It adds the navigation bar
// at the top of the page. It also reads what a link can ask for:
//   ?sheet=filled|blank|both   which sheet to show (the page's Sheet buttons)
//   ?ink=color|black|dark      which ink to use (the page's Ink buttons). Sheets open in dark;
//                              the home page's print links ask for color, for paper handouts
//   ?level=1|2|3|4             how much of the sheet to show (the page's Level buttons); 4 is
//                              always All, and the Bible, with five levels, also has 0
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
    { slug: "revelation", name: "Revelation" },
    { slug: "church-history", name: "Church History" }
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
      { slug: "prophecies", name: "Prophecies" },
      { slug: "teachings", name: "Teachings" },
      { slug: "help", name: "Help" },
      { slug: "worship", name: "Worship" },
      { slug: "apologetics", name: "Apologetics" },
      { slug: "evangelism", name: "Evangelism" }
    ] }
  ];
  const PAGES = MAIN.concat(...MORE.map(g => g.pages));

  // The sheets that are finished. On the public site the others show as "Coming soon", and their
  // own pages send a visitor to the home page. When a sheet is ready, add its slug here and its
  // address to sitemap.xml.
  //
  // This computer (localhost, or a file opened from disk) shows the site as a visitor sees it: the
  // same home page and menus. The unfinished sheets look the same but can still be clicked, and
  // their pages open with a note that visitors cannot see them, so they can be worked on. The
  // all/ page (or ?all on the home page) shows every sheet, as the home page did before any were
  // finished. Add ?public to an address to see exactly what a visitor gets, redirects included.
  //
  // Since 2026-12-27 every sheet is public. A new sheet stays unfinished until it is added here.
  const LIVE = ["bible", "history", "gospels", "church", "revelation", "church-history",
    "tribes", "disciples", "nations", "gates", "feasts", "temple", "breastpiece", "parables",
    "prophecies", "teachings", "help", "worship", "apologetics", "evangelism"];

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

  const onThisComputer = local || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const showAll = onThisComputer && params.has("all") && !params.has("public");
  const soon = p => !LIVE.includes(p.slug) && !showAll;
  // The home page asks these: whether a card's sheet is unfinished, whether this is the view of
  // every sheet, and whether an unfinished sheet can still be opened here.
  window.twelveSoon = slug => soon({ slug });
  window.twelveShowAll = showAll;
  window.twelveOpenSoon = onThisComputer && !params.has("public");
  const here = PAGES.find(p => location.pathname.includes("/" + p.slug + "/"));
  if (here && soon(here) && !window.twelveOpenSoon) {
    location.replace(link("./"));
    return;
  }

  // ---- Visitor counts (Google Analytics) ----
  // Counted only on the public site, never on this computer, and never in the still views other
  // tools take (a shared-link picture, a poster view, a film). Visitors in Europe, where the law
  // asks for it, are counted only after they say yes in a small box (cookieBox). Everyone else is
  // counted unless they say no under "Cookie settings" (the About page, and the foot of the home
  // page). The choice is kept in this browser. Nothing is used for ads, so those settings stay off.
  const GA_ID = "G-LVEHE07NN8", OFF = "ga-disable-" + GA_ID, CHOICE = "twelve-cookies";
  const counting = !onThisComputer && !["card", "poster", "film"].some(k => params.has(k));
  const readChoice = () => { try { return localStorage.getItem(CHOICE); } catch (e) { return null; } };
  const saveChoice = v => { try { localStorage.setItem(CHOICE, v); } catch (e) { /* kept for this visit only */ } };
  // Europe is judged by the browser's time zone, since a page with no server cannot look up a country.
  const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })();
  const inEurope = /^Europe\//.test(zone) || /^Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$/.test(zone);
  let gaLoaded = false;
  const startCounting = () => {
    if (!counting) return;
    window[OFF] = false;
    if (gaLoaded) return;
    gaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    window.gtag("js", new Date());
    window.gtag("config", GA_ID);
    const tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.append(tag);
  };
  // Saying no stops the counting at once and clears the cookies it set.
  const stopCounting = () => {
    window[OFF] = true;
    const domain = location.hostname.replace(/^www\./, "");
    document.cookie.split(";").map(c => c.split("=")[0].trim()).filter(n => /^_ga/.test(n)).forEach(n => {
      document.cookie = n + "=; Max-Age=0; path=/; domain=." + domain;
      document.cookie = n + "=; Max-Age=0; path=/";
    });
  };
  // An event the reports can count, like a print (twelve.js uses it too). Nothing is sent unless
  // counting is on.
  window.twelveTrack = (name, detail) => { if (gaLoaded && !window[OFF]) window.gtag("event", name, detail || {}); };
  const sheetName = here ? here.slug : location.pathname.includes("/about/") ? "about" : "home";
  if (readChoice() === "granted" || (readChoice() === null && !inEurope)) startCounting();
  // Every print: the Print button, Ctrl+P, a print link, or a poster's Print or Save PDF.
  addEventListener("beforeprint", () => {
    const d = document.documentElement.dataset;
    window.twelveTrack("print", { sheet: sheetName, view: d.view || "", level: d.level || "", ink: d.ink || "", paper: d.poster || "letter" });
  });

  document.addEventListener("DOMContentLoaded", () => {
    // ---- The navigation bar ----
    const make = (tag, attrs, ...kids) => {
      const node = document.createElement(tag);
      for (const k in attrs) node.setAttribute(k, attrs[k]);
      node.append(...kids);
      return node;
    };
    // A sheet that is not finished yet is a grey name with no link. On this computer it looks the
    // same, but it is a link, so the sheet can still be opened and worked on.
    const pageLink = p => {
      const attrs = { href: link(p.slug + "/") };
      if (p === here) attrs["aria-current"] = "page";
      if (!soon(p)) return make("a", attrs, p.name);
      return window.twelveOpenSoon ? make("a", Object.assign(attrs, { class: "soon" }), p.name) : make("span", { class: "soon" }, p.name);
    };
    // The bar shows the finished sheets of the story. The unfinished ones move into the menu, with
    // the sheets from the other groups.
    const bar = MAIN.filter(p => !soon(p));
    const later = MAIN.filter(soon);
    const groups = (later.length ? [{ group: "The story, in order", pages: later }] : []).concat(MORE);
    const anySoon = groups.some(g => g.pages.some(soon));
    // "More" opens a small menu. On a sheet from the menu, the button shows that sheet's name.
    const inMore = here && !bar.includes(here);
    const more = make("details", { class: inMore ? "more here" : "more" },
      make("summary", {}, inMore ? here.name : "More"),
      make("div", { class: "menu" },
        ...(anySoon ? [make("p", { class: "menu-note" }, "More sheets are coming soon.")] : []),
        ...groups.map(g => make("div", { class: "group" }, make("p", {}, g.group), ...g.pages.map(pageLink))),
        // On this computer only, and only while some sheets are unfinished, a link to the page of
        // every sheet.
        ...(window.twelveOpenSoon && anySoon ? [make("a", { class: "menu-foot", href: link("all/") }, "All sheets, on this computer")] : []),
        // Under the sheets, a link to the page about the site, its sources and corrections.
        make("a", location.pathname.includes("/about/") ? { class: "menu-foot", href: link("about/"), "aria-current": "page" } : { class: "menu-foot", href: link("about/") },
          "About, sources and corrections")));
    const nav = make("nav", { class: "site-nav", "aria-label": "Twelve Boxes" },
      make("a", { class: "brand", href: link("./") }, "Twelve ", make("i", {}, "Boxes")),
      make("div", { class: "right" }, make("div", { class: "links" }, ...bar.map(pageLink)), more));
    document.body.prepend(nav);
    // On this computer, an unfinished sheet's own page says that visitors cannot see it. Not in the
    // still views other tools take (a shared-link picture, a poster view, a film), nor in print.
    if (here && soon(here) && window.twelveOpenSoon && !["card", "poster", "film"].some(k => params.has(k))) {
      const main = document.querySelector("main");
      if (main) main.prepend(make("p", { class: "local-note" }, "Not public yet. Only this computer shows this sheet."));
    }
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

    // The cookie question: asked of visitors in Europe until they answer, and of anyone who opens
    // "Cookie settings".
    if (counting && inEurope && readChoice() === null) cookieBox();
    document.addEventListener("click", e => {
      if (!e.target.closest || !e.target.closest("[data-cookie-settings]")) return;
      e.preventDefault();
      cookieBox();
    });
  });

  // ---- The cookie question ----
  // A small box in the bottom corner, with Accept and Decline given the same weight.
  function cookieBox() {
    let box = document.querySelector(".cookie-box");
    if (!box) {
      box = document.createElement("div");
      box.className = "cookie-box";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-label", "Cookies");
      const text = document.createElement("p");
      const more = document.createElement("a");
      more.href = link("about/") + "#privacy";
      more.textContent = "Privacy";
      text.append("Twelve Boxes uses Google Analytics cookies to count visits and see which sheets get printed. Nothing is used for ads. Is that all right? ", more);
      const answers = document.createElement("div");
      answers.className = "cookie-answers";
      [["Accept", "granted"], ["Decline", "denied"]].forEach(([label, value]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = label;
        btn.addEventListener("click", () => {
          saveChoice(value);
          if (value === "granted") startCounting(); else stopCounting();
          box.hidden = true;
        });
        answers.append(btn);
      });
      box.append(text, answers);
      document.body.append(box);
    }
    box.hidden = false;
  }

  // Whether the page itself is zoomed in by the browser, not just the sheet inside it.
  function pageZoomed() { return !!window.visualViewport && visualViewport.scale > 1.01; }

  // ---- The sheet zooms, and the page stays put ----
  // Only the drawing zooms, inside its frame, so the navigation and controls stay where they are.
  // On a touch screen: pinch to zoom, one finger moves around a zoomed drawing, and a double tap
  // zooms in on that spot or back out. With a mouse: Ctrl (⌘ on a Mac) and the scroll wheel zoom,
  // as on a map, and a trackpad pinch does the same. A plain scroll still scrolls the page. Drag to
  // move around, and double-click to zoom in or back out. "Whole sheet" or Esc zooms back out.
  // A shared-link picture, a poster view or a film (twelve.js) shows the sheet still, so none of
  // this is added there.
  function sheetZoom() {
    const canvases = [...document.querySelectorAll(".canvas")];
    if (!canvases.length || ["card", "poster", "film"].some(k => params.has(k))) return;
    const touch = matchMedia("(pointer: coarse)").matches;
    const hint = document.createElement("p");
    hint.className = "zoom-hint";
    // The hint's second line says what a tap or click does on the sheet on show: open a note on the
    // filled sheet, or fill in a blank on the blank one (sheet.css shows the right one).
    const either = (filledWords, blankWords) => {
      const words = document.createDocumentFragment();
      [["hint-filled", filledWords], ["hint-blank", blankWords]].forEach(([cls, text]) =>
        words.append(Object.assign(document.createElement("span"), { className: cls, textContent: text })));
      return words;
    };
    if (touch) {
      document.documentElement.classList.add("touch");
      const viewport = document.querySelector('meta[name="viewport"]');
      if (viewport) viewport.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1");
      // Safari on the iPhone ignores that setting, so its own pinch gesture on the page is stopped
      // here, and site.css stops its double tap. If the page has been zoomed anyway (and a reload
      // brings the old zoom back), a pinch is let through, so the page can always be zoomed back out.
      ["gesturestart", "gesturechange"].forEach(type => document.addEventListener(type, e => { if (!pageZoomed()) e.preventDefault(); }));
      document.addEventListener("touchmove", e => { if (e.touches.length > 1 && !pageZoomed()) e.preventDefault(); }, { passive: false });
      // While it is zoomed, the sheet lets a pinch through to the page too (site.css, zoomable).
      const markZoom = () => document.documentElement.classList.toggle("page-zoomed", pageZoomed());
      if (window.visualViewport) visualViewport.addEventListener("resize", markZoom);
      markZoom();
      hint.append("Tap the sheet to open it full screen. ", document.createElement("br"),
        either("Pinch to zoom, then tap a name for its note.", "Quiz: pinch to zoom, then tap a blank to check your answer."));
    } else {
      // The line break shows only where the hint needs two lines (site.css); a space joins them otherwise.
      const mac = /Mac|iPhone|iPad/.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform);
      hint.append((mac ? "⌘" : "Ctrl") + " + scroll or double-click to zoom. ", document.createElement("br"),
        either("Click a name to read its note.", "Quiz: click a blank to check your answer, and again to hide it."));
    }
    // In the row of controls (twelve.js) when the page has one, after the sheet's own buttons
    // (sheet.css places it beside them on a computer, and on its own line above them on a phone).
    const tools = document.querySelector(".sheet-tools");
    if (tools) (tools.querySelector(".tools-end") ? tools.querySelector(".tools-end").before(hint) : tools.append(hint));
    else canvases[0].before(hint);
    const zooms = canvases.map(zoomable);
    if (tools) fullScreen(tools, hint, canvases, zooms);
  }

  // ---- Full screen: the sheet on its own ----
  // The Full screen button (beside Replay) lays the sheet over the whole screen, so it can be
  // zoomed and explored without the page scrolling under it. There, a plain scroll zooms too, as
  // on a map. The × in the corner, Esc, or a phone's back button closes it. Where the browser
  // allows it, its own bars hide as well.
  function fullScreen(tools, hint, canvases, zooms) {
    const root = document.documentElement;
    const NS = "http://www.w3.org/2000/svg";
    const icon = document.createElementNS(NS, "svg");
    icon.setAttribute("viewBox", "0 0 16 16");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    const label = document.createElement("span");
    label.className = "label";
    label.textContent = "Full screen";
    const open = document.createElement("button");
    Object.assign(open, { type: "button", className: "fullbtn", title: "Show the sheet full screen" });
    open.setAttribute("aria-label", "Show the sheet full screen");
    open.append(icon, label);
    // At the start of the row of controls, before Replay. Find and Tour go before it (below).
    tools.prepend(open);
    const close = document.createElement("button");
    Object.assign(close, { type: "button", className: "explore-close", textContent: "×" });
    close.setAttribute("aria-label", "Close full screen");
    document.body.append(close);

    // Full screen adds a step to the browser's history, so a phone's back button closes it instead
    // of leaving the page. Every way of closing it goes back through that step, once ("leaving").
    // Closing it also closes the Find box (below), if it is open.
    let current = null, leaving = false, hideFindBar = () => {};
    const exit = () => {
      leaving = false;
      if (!current) return;
      current.exit();
      current = null;
      root.classList.remove("explore", "explore-blank");
      hideNote();
      hideFindBar();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
    const leave = () => {
      if (!current || leaving) return;
      leaving = true;
      history.back();
    };
    // Which sheet full screen shows: the one asked for ("want": a sheet tapped on a phone, or the
    // filled one for Find and the tour), or else the one on show. With only one shown, that one.
    // With both shown, whichever fills more of the screen, and the blank one, on top, if they tie.
    let want = null;
    const pick = () => {
      const asked = typeof want === "string" ? canvases.find(c => c.classList.contains(want)) : want;
      if (asked) return canvases.indexOf(asked);
      const view = root.dataset.view;
      if (view !== "both") return canvases.findIndex(c => c.classList.contains(view === "blank" ? "blank" : "filled"));
      const seen = c => { const b = c.getBoundingClientRect(); return Math.max(0, Math.min(b.bottom, innerHeight) - Math.max(b.top, 0)); };
      return canvases.reduce((best, c, k) => seen(c) > seen(canvases[best]) ? k : best, 0);
    };
    open.addEventListener("click", () => {
      const k = pick();
      want = null;
      current = zooms[Math.max(0, k)];
      root.classList.add("explore");
      // Find and the tour work on the filled sheet, so they step aside while the blank one is open
      // full screen (site.css).
      root.classList.toggle("explore-blank", !!canvases[Math.max(0, k)] && canvases[Math.max(0, k)].classList.contains("blank"));
      current.enter();
      history.pushState({ explore: true }, "");
      if (root.requestFullscreen) root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      window.twelveTrack("full_screen", { sheet: sheetName });
    });
    const openSheet = sheet => { want = sheet || null; open.click(); };
    close.addEventListener("click", leave);
    // On a phone, a tap on a sheet before it is zoomed opens that sheet full screen (zoomable).
    openFull = openSheet;
    addEventListener("popstate", exit);
    // Leaving the browser's full screen some other way (Esc, a swipe, or the back button on
    // Android) closes the sheet's full screen too.
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) leave(); });
    // Esc first zooms back out to the whole sheet, then closes full screen.
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape" || !current) return;
      if (!current.zoomOut()) leave();
    });

    // ---- Find a name ----
    // "Find" (before Full screen, and at the top left in full screen) asks for a name, like Gideon,
    // with the sheet's names offered as you type. It opens the sheet full screen, zooms to that
    // name, rings it for a moment and shows its note. It searches the filled sheet, so it is
    // hidden while only the blank sheet is shown (sheet.css).
    const lens = () => {
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("viewBox", "0 0 16 16");
      s.setAttribute("aria-hidden", "true");
      s.innerHTML = '<circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.3 10.3L14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
      return s;
    };
    const findLabel = document.createElement("span");
    findLabel.className = "label";
    findLabel.textContent = "Find";
    const findBtn = document.createElement("button");
    Object.assign(findBtn, { type: "button", className: "findbtn", title: "Find a name on the sheet" });
    findBtn.setAttribute("aria-label", "Find a name on the sheet");
    findBtn.append(lens(), findLabel);
    open.before(findBtn);
    const findFull = document.createElement("button");
    Object.assign(findFull, { type: "button", className: "explore-find", title: "Find a name" });
    findFull.setAttribute("aria-label", "Find a name");
    findFull.append(lens());
    document.body.append(findFull);
    setupTour(findBtn, () => openSheet("filled"));
    const bar = document.createElement("form");
    bar.className = "find-bar";
    bar.hidden = true;
    bar.innerHTML = '<input type="search" placeholder="Find a name, like Gideon" aria-label="Find a name on the sheet" autocomplete="off"><button type="submit">Find</button><button type="button" class="find-close" aria-label="Close">×</button><div class="find-list" hidden></div>';
    document.body.append(bar);
    const input = bar.querySelector("input"), list = bar.querySelector(".find-list");
    const filled = canvases.find(c => c.classList.contains("filled")) || canvases[0];
    // The parts of the filled sheet that carry a note, with their names. They are gathered the
    // first time Find opens, from the notes themselves, which is quick even on a phone.
    let names = null;
    const gather = () => {
      names = [...new Set([...filled.querySelectorAll("svg title, svg desc.note")].map(t => t.parentNode))]
        .filter(n => n.ownerSVGElement && n.getBBox && n.getBBox().width > 0)
        .map(n => ({ node: n, name: noteParts(n).name })).filter(e => e.name);
    };
    // The names that match what is typed: an exact name first, then a name that starts with the
    // words, then one that holds them, and shorter names before longer ones.
    const matches = q => {
      const rank = n => { n = n.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 9; };
      return names.map(e => ({ e, r: rank(e.name) })).filter(x => x.r < 9)
        .sort((a, b) => a.r - b.r || a.e.name.length - b.e.name.length || a.e.name.localeCompare(b.e.name));
    };
    // Up to six names that match are offered under the box as you type, and a tap on one finds it.
    // Nothing is offered before the first letter, so a phone has no long list to show.
    const offer = () => {
      const q = input.value.trim().toLowerCase();
      const seen = new Set(), picks = [];
      if (q) for (const { e } of matches(q)) {
        if (seen.has(e.name)) continue;
        seen.add(e.name);
        picks.push(e.name);
        if (picks.length === 6) break;
      }
      list.replaceChildren(...picks.map(name => {
        const b = Object.assign(document.createElement("button"), { type: "button", textContent: name });
        b.addEventListener("click", () => { input.value = name; find(); });
        return b;
      }));
      list.hidden = !picks.length;
    };
    const closeBar = () => { bar.hidden = true; list.hidden = true; };
    hideFindBar = closeBar;
    const openBar = () => {
      if (!names) gather();
      bar.hidden = false;
      input.value = "";
      input.setCustomValidity("");
      offer();
      input.focus();
    };
    findBtn.addEventListener("click", openBar);
    findFull.addEventListener("click", openBar);
    bar.querySelector(".find-close").addEventListener("click", closeBar);
    input.addEventListener("input", () => { input.setCustomValidity(""); offer(); });
    input.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); closeBar(); } });
    bar.addEventListener("submit", e => { e.preventDefault(); find(); });
    function find() {
      const q = input.value.trim().toLowerCase();
      if (!q) return;
      const best = matches(q)[0];
      if (!best) { input.setCustomValidity("Nothing on the sheet by that name."); input.reportValidity(); return; }
      closeBar();
      input.blur();
      // Full screen always shows the filled sheet while Find is on offer.
      const entering = !current;
      if (entering) openSheet("filled");
      // Going full screen changes the screen's size, which fits the whole sheet to it again
      // (zoomable), so the zoom to the name waits until the size has stopped changing. A phone's
      // keyboard closing changes only the height, which keeps the zoom, so there is no wait for it.
      afterResizes(entering ? 500 : 0, () => {
        current.focus(best.e.node);
        showNote(best.e.node);
        ring(best.e.node);
      });
      window.twelveTrack("find", { sheet: sheetName, item: best.e.name.slice(0, 100) });
    }
  }

  // Runs "fn" after "wait" milliseconds, or a quarter second after the screen's size last changed,
  // whichever is later.
  function afterResizes(wait, fn) {
    const start = Date.now();
    let timer = 0;
    const arm = ms => { clearTimeout(timer); timer = setTimeout(done, ms); };
    const again = () => arm(Math.max(250, start + wait - Date.now()));
    function done() { removeEventListener("resize", again); fn(); }
    addEventListener("resize", again);
    arm(wait);
  }

  // ---- The tour: the sheet a layer at a time ----
  // A sheet can carry a short tour (window.twelveTour, set by its page): steps that build the sheet
  // one layer at a time, each with a few words on what the layer is and why it is there, and a last
  // step with the whole sheet. A layer still to come is hidden and the ones already shown step back
  // (sheet.css), and in the first step the line draws itself in. The tour runs in full screen, with
  // its card at the foot of the screen and the sheet fitted above it. "Tour" (before Find) starts
  // it, and a first-time visitor is offered it once the sheet has drawn itself. Next and Back, the
  // arrow keys, Esc, the × and closing full screen work it. It shows the filled sheet, so it is
  // hidden while only the blank sheet is shown (sheet.css).
  // The layers, in order: the line, from its first big mark (Creation) to its end (the new
  // creation); the four rows; the three columns (at the top); the twelve boxes, just their frames,
  // numbers and titles; and then the sheet's own levels, 1 to 4: the big names, the story on the
  // line (with the rules that divide its shelves), the books, and the details (with the line under
  // each box's title, which comes in quietly there, so it does not pull the eye away from the
  // turning points). On the Bible, with five levels, level 0 is the frame, the words and the titles,
  // so it comes in with the twelve boxes. The title at the top shows all along.
  const TOUR_LAYERS = 8;
  const TOUR_SKIP = ".ripple, .slot, .find-hit, title, desc";
  const TOUR_PARTS = [
    [1, ".route, .branch, .link, .taper, .chev, .arrow, .end-name, .end-note"],
    [2, ".row-num, .row-word, .row-name, .row-range, .row-sub, .gap, .testament, .testament-line"],
    [4, ".tile, .tilebar, .head-band, .head-rule, .box-num, .box-title"],
    [8, ".dwell, .house, .strike"],
    [6, ".hair"]
  ];
  const TOUR_COLUMNS = ".col-word, .col-sub, .house, .strike";
  function tourParts(svg) {
    const parts = [], rows = svg.querySelectorAll(":scope > g.row"), first = rows[0] && rows[0].querySelector(".tile");
    // The first row's big mark at the start of the line, and its name.
    const startX = first ? +first.getAttribute("x") + 60 : -1;
    const atStart = e => e.parentNode.parentNode === rows[0] && e.matches(".mark, .mark-halo, .mark-name") && e.getBBox().x < startX;
    svg.querySelectorAll(":scope > g.row > g > *").forEach(e => {
      if (e.matches(TOUR_SKIP)) return;
      const hit = atStart(e) ? [1] : TOUR_PARTS.find(([, sel]) => e.matches(sel));
      parts.push({ e, step: hit ? hit[0] : (e.hasAttribute("data-lv") ? +e.getAttribute("data-lv") : 4) + 4 });
    });
    // At the top, the column heads come with the columns and the key to the marks with the details.
    svg.querySelectorAll(":scope > g.mast > *").forEach(e => {
      if (e.matches(".find-key")) parts.push({ e, step: TOUR_LAYERS });
      else if (e.matches(TOUR_COLUMNS)) parts.push({ e, step: 3 });
      else if (e.matches("g")) [...e.children].forEach(c => { if (c.matches(TOUR_COLUMNS)) parts.push({ e: c, step: 3 }); });
    });
    return parts;
  }
  function setupTour(findBtn, openFull) {
    const tour = window.twelveTour, root = document.documentElement;
    if (!tour || !tour.steps || !tour.steps.length) return;
    const steps = tour.steps;

    // The button, before Find: steps rising, for a tour in steps.
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 16 16");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = '<path d="M2 13.5h3.2v-3.4h3.4V6.7h3.4V3.3H14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    const btn = Object.assign(document.createElement("button"), { type: "button", className: "tourbtn", title: "Take a tour of the sheet" });
    btn.setAttribute("aria-label", "Take a tour of the sheet");
    btn.append(icon, Object.assign(document.createElement("span"), { className: "label", textContent: "Tour" }));
    findBtn.before(btn);

    // The card.
    const card = document.createElement("div");
    card.className = "tour-card";
    card.hidden = true;
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Tour of the sheet");
    card.innerHTML = '<p class="tour-count"></p><b class="tour-title"></b><p class="tour-text"></p><div class="tour-dots"></div>' +
      '<div class="tour-nav"><button type="button" class="tour-back">Back</button><button type="button" class="tour-next">Next</button></div>' +
      '<button type="button" class="tour-close" aria-label="Close the tour">×</button>';
    document.body.append(card);
    const $ = s => card.querySelector(s);
    // The dots: one for each step, and a click or tap on one goes straight to it.
    steps.forEach((s, n) => {
      const dot = Object.assign(document.createElement("button"), { type: "button", title: s.title });
      dot.setAttribute("aria-label", `Step ${n + 1}: ${s.title}`);
      dot.addEventListener("click", () => { step = n + 1; show(); });
      $(".tour-dots").append(dot);
    });
    const fill = n => {
      $(".tour-count").textContent = `${n} of ${steps.length}`;
      $(".tour-title").textContent = steps[n - 1].title;
      $(".tour-text").textContent = steps[n - 1].text;
    };

    // The offer to a first-time visitor, remembered in this browser once answered.
    const KEY = "twelve-tour";
    const seen = () => { try { return localStorage.getItem(KEY); } catch (e) { return "no"; } };
    const remember = v => { try { localStorage.setItem(KEY, v); } catch (e) { /* this visit only */ } };
    const offer = document.createElement("div");
    offer.className = "tour-offer";
    offer.hidden = true;
    offer.innerHTML = '<p>New here? Take a one-minute tour of the sheet.</p><div><button type="button" class="tour-yes">Take the tour</button><button type="button" class="tour-no">No thanks</button></div>';
    document.body.append(offer);

    let step = 0, parts = [], running = false, begun = false, savedLevel = null;
    const show = () => {
      const all = step > TOUR_LAYERS;
      parts.forEach(({ e, step: k }) => {
        e.classList.toggle("t-hide", !all && k > step);
        e.classList.toggle("t-dim", !all && k < step);
      });
      // The line draws itself in again each time the first step is shown.
      root.classList.remove("tour-draw");
      if (step === 1) { root.getBoundingClientRect(); root.classList.add("tour-draw"); }
      fill(step);
      [...$(".tour-dots").children].forEach((d, n) => d.classList.toggle("on", n === step - 1));
      $(".tour-back").disabled = step === 1;
      $(".tour-next").textContent = step === steps.length ? "Done" : "Next";
    };
    const go = d => {
      const n = step + d;
      if (n < 1) return;
      if (n > steps.length) { end(true); return; }
      step = n;
      show();
    };
    const begin = () => {
      const svg = document.querySelector(".canvas.exploring svg");
      if (!svg) { running = false; return; }
      begun = true;
      parts = tourParts(svg);
      parts.forEach(({ e }) => e.classList.add("t-hide"));
      root.classList.add("touring");
      card.hidden = false;
      // The card keeps one height through the tour, its tallest step's, so the sheet above it
      // stays put. The sheet is fitted again into the space left above the card.
      card.style.minHeight = "";
      const tallest = Math.max(...steps.map((s, n) => { fill(n + 1); return card.offsetHeight; }));
      card.style.minHeight = tallest + "px";
      root.style.setProperty("--tour-space", tallest + 24 + "px");
      dispatchEvent(new Event("resize"));
      root.getBoundingClientRect();
      step = 1;
      show();
      $(".tour-next").focus({ preventScroll: true });
    };
    const start = () => {
      if (running) return;
      running = true;
      begun = false;
      remember("done");
      offer.hidden = true;
      hideNote();
      // The opening drawing, if it is still going, is finished first, and every level is shown.
      root.classList.add("drawn");
      savedLevel = root.dataset.level;
      root.dataset.level = "4";
      window.twelveTrack("tour_start", { sheet: sheetName });
      if (root.classList.contains("explore")) begin();
      else { openFull(); setTimeout(begin, 550); }
    };
    function end(finished) {
      if (!running) return;
      running = false;
      parts.forEach(({ e }) => e.classList.remove("t-hide", "t-dim"));
      parts = [];
      root.classList.remove("touring", "tour-draw");
      root.style.removeProperty("--tour-space");
      if (savedLevel) root.dataset.level = savedLevel;
      card.hidden = true;
      dispatchEvent(new Event("resize"));
      window.twelveTrack(finished ? "tour_finish" : "tour_close", { sheet: sheetName, step });
    }

    btn.addEventListener("click", start);
    $(".tour-next").addEventListener("click", () => go(1));
    $(".tour-back").addEventListener("click", () => go(-1));
    $(".tour-close").addEventListener("click", () => end(false));
    offer.querySelector(".tour-yes").addEventListener("click", start);
    offer.querySelector(".tour-no").addEventListener("click", () => { remember("no"); offer.hidden = true; });
    document.addEventListener("keydown", e => {
      if (!running || !begun) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Escape") end(false);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
    // Closing full screen (the ×, Esc, or a phone's back button) ends the tour. The first-time
    // offer shows as soon as the page opens, while the sheet draws itself in, so a newcomer sees
    // straight away that there is a tour. It shows only on the filled sheet.
    const watch = () => {
      if (running && begun && !root.classList.contains("explore")) end(false);
      const offerable = !seen() && !running && root.dataset.view !== "blank" && !root.classList.contains("explore-blank");
      if (offer.hidden === offerable) offer.hidden = !offerable;
    };
    new MutationObserver(watch).observe(root, { attributes: true, attributeFilter: ["class", "data-view"] });
    watch();
  }

  // A ring around a part of the sheet for a moment, to show where a found name is.
  function ring(node) {
    const svg = node.ownerSVGElement, b = node.getBBox(), r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    [["class", "find-ring"], ["x", b.x - 5], ["y", b.y - 4], ["width", b.width + 10], ["height", b.height + 8], ["rx", 4]].forEach(([k, v]) => r.setAttribute(k, v));
    svg.append(r);
    setTimeout(() => r.remove(), 2600);
  }

  // ---- A tap or a click on a name shows its note ----
  // Each part of the sheet can carry a note (twelve.js writes it as an SVG <title>). A tap on a
  // phone, or a click on a computer, shows it in a card at the foot of the screen. The card closes
  // with its × button, with Esc, or with the next touch or click anywhere else.
  // A part's note: its <title>, or the <desc> it moves into so it gives no tooltip (zoomable).
  const NOTE = ":scope > title, :scope > desc.note";
  // Opens full screen, once the page has the button for it (fullScreen).
  let openFull = null;
  let noteCard = null;
  function showNote(node) {
    if (!noteCard) {
      noteCard = document.createElement("div");
      noteCard.className = "tap-note";
      noteCard.setAttribute("role", "status");
      noteCard.innerHTML = '<b></b><p></p><button type="button" aria-label="Close the note">×</button>';
      noteCard.querySelector("button").addEventListener("click", hideNote);
      document.body.append(noteCard);
      // Once it has been read, the next touch anywhere else closes it: a zoom, a scroll, Replay. A
      // tap on another name then opens that one's note.
      document.addEventListener("touchstart", e => {
        if (!noteCard.hidden && !noteCard.contains(e.target)) hideNote();
      }, { passive: true });
      document.addEventListener("mousedown", e => {
        if (!noteCard.hidden && !noteCard.contains(e.target)) hideNote();
      });
      // Esc closes the card first, before it zooms out or leaves full screen.
      document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !noteCard.hidden) { hideNote(); e.stopImmediatePropagation(); }
      }, true);
    }
    const { name, note } = noteParts(node);
    noteCard.querySelector("b").textContent = name;
    noteCard.querySelector("b").hidden = !name;
    linkRefs(noteCard.querySelector("p"), note);
    noteCard.hidden = false;
    window.twelveTrack("note_open", { sheet: sheetName, item: name.slice(0, 100) });
  }
  function hideNote() { if (noteCard) noteCard.hidden = true; }
  // A note card's heading and text. The heading is the name the sheet gives the part ("data-name",
  // like a covenant's), or else the words shown on it. Those are read a piece at a time, so a name
  // and a year drawn apart keep a space between them ("Joel 500"). A name in a list keeps the
  // comma after it on the sheet, so that is left off.
  function noteParts(node) {
    const words = [];
    const walk = n => n.childNodes.forEach(c => {
      if (c.nodeType === 3) words.push(c.textContent);
      else if (c.nodeType === 1 && c.nodeName !== "title" && c.nodeName !== "desc") { words.push(" "); walk(c); words.push(" "); }
    });
    walk(node);
    let name = node.getAttribute("data-name") || words.join("").replace(/\s+/g, " ").replace(/[\s,;:.]+$/, "").trim();
    let note = node.querySelector(NOTE).textContent.trim();
    // A note that starts with the name ("Joel. To Judah ...") leaves it off, since the heading
    // shows it, and the heading becomes just that name ("Joel", not "Joel 500").
    const lead = note.match(/^([^.:]{1,60})[.:]\s+/);
    if (lead && name.startsWith(lead[1])) { name = lead[1]; note = note.slice(lead[0].length); }
    return { name, note };
  }

  // ---- The blank sheet as a quiz ----
  // On the blank sheet, a tap or a click on a blank fills in its word, and another hides it again.
  // A blank is a "slot" (twelve.js) just before its hidden word, or a book, badge or numbered mark
  // whose words are hidden (sheet.css shows what is "revealed").
  // A printed blank sheet is always blank, so any words filled in on screen are hidden again first.
  addEventListener("beforeprint", () => document.querySelectorAll("svg.blank .revealed").forEach(e => e.classList.remove("revealed")));
  function revealAt(cx, cy, svg) {
    for (const [dx, dy] of [[0, 0], [0, -6], [0, 6], [-6, 0], [6, 0]]) {
      for (const hit of document.elementsFromPoint(cx + dx, cy + dy)) {
        if (!svg.contains(hit)) continue;
        const blank = hit.closest(".slot, .book, .badge, .ndot, .wmark, .lmark");
        if (blank && svg.contains(blank)) { blank.classList.toggle("revealed"); return true; }
      }
    }
    return false;
  }

  // ---- A note's Bible references open the passage ----
  // Each reference in a note, like "Judges 6 to 8" or "John 3:16", becomes a link that opens the
  // passage on esv.org in a new tab. A reference that leaves out its book after a semicolon
  // ("Genesis 1:27; 2:7-8") keeps the book before it. A list of verses in one chapter ("Luke 23:33,
  // 46") opens the whole chapter, which holds them all.
  const BOOKS = ["Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth", "1 Samuel", "2 Samuel",
    "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra", "Nehemiah", "Esther", "Job", "Psalms", "Psalm", "Proverbs",
    "Ecclesiastes", "Song of Solomon", "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
    "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi", "Matthew", "Mark", "Luke",
    "John", "Acts", "Romans", "1 Corinthians", "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians",
    "1 Thessalonians", "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James", "1 Peter",
    "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"];
  // A place in a book: a chapter, its verses, a range ("6:1-8", "18:13 to 19:36"), and more verses
  // after commas. A range never runs on into another book ("1 Kings 12 to 2 Kings 17").
  const SPOT = "\\d+(?::\\d+)?(?:[-–]\\d+(?::\\d+)?)?(?:,\\s*\\d+(?:[-–]\\d+)?)*(?:\\s+to\\s+\\d+(?::\\d+)?(?!\\s+[A-Z]))?";
  const REF = new RegExp(`\\b(${BOOKS.slice().sort((a, b) => b.length - a.length).join("|").replace(/ /g, "\\s")})\\s+(${SPOT})`, "g");
  // A reference after a semicolon with no book of its own, unless a book name follows ("; 1 Peter").
  const REF_MORE = new RegExp(`^;\\s*(${SPOT})(?![\\d:]|\\s+[A-Z])`);
  const passage = (book, spot) => {
    let s = spot.replace(/\s+to\s+/, "-").replace(/–/g, "-");
    if (s.includes(",")) s = s.split(/[:,]/)[0];
    return "https://www.esv.org/" + encodeURIComponent(book + " " + s).replace(/%20/g, "+").replace(/%3A/g, ":") + "/";
  };
  function linkRefs(p, text) {
    p.replaceChildren();
    const link = (book, spot, words) => {
      const a = document.createElement("a");
      Object.assign(a, { href: passage(book, spot), target: "_blank", rel: "noopener", textContent: words });
      a.title = "Read " + book + " " + spot.replace(/\s+to\s+/, "-") + " on esv.org";
      p.append(a);
    };
    let at = 0, m;
    REF.lastIndex = 0;
    while ((m = REF.exec(text))) {
      p.append(text.slice(at, m.index));
      link(m[1], m[2], m[0]);
      at = REF.lastIndex;
      // References after a semicolon with no book of their own belong to the same book.
      let more;
      while ((more = text.slice(at).match(REF_MORE))) {
        const lead = more[0].slice(0, more[0].length - more[1].length);
        p.append(lead);
        link(m[1], more[1], more[1]);
        at += more[0].length;
      }
      REF.lastIndex = at;
    }
    p.append(text.slice(at));
  }
  // The part of the sheet with a note at a point on the screen. A finger is wider than a word, so
  // a few points around the tap are tried too.
  function noteAt(cx, cy, svg) {
    for (const [dx, dy] of [[0, 0], [0, -8], [0, 8], [-8, 0], [8, 0], [-7, -7], [7, -7], [-7, 7], [7, 7]]) {
      for (const hit of document.elementsFromPoint(cx + dx, cy + dy)) {
        if (!svg.contains(hit)) continue;
        for (let n = hit; n && n !== svg; n = n.parentNode) if (n.querySelector(NOTE)) return n;
      }
    }
    return null;
  }

  function zoomable(canvas) {
    const svg = canvas.querySelector("svg");
    const MAX = 6;
    let s = 1, x = 0, y = 0;            // the drawing's scale, and its offset inside the frame
    let pinch = null, pan = null, lastTap = 0, tap = null, noteTimer = 0;
    // While fingers pinch, the drawing is scaled as a picture, which is quick but soft. Once they
    // let go, it is laid out again at the zoomed size ("sharp"), so every line and letter is drawn
    // crisply. The frame keeps its height either way.
    let sharp = false;
    // Full screen ("exploring"): the frame is the whole screen, and the drawing at scale 1 is sized
    // to fit inside it whole ("fit", its width), in the middle. On the page, "fit" is 0 and the
    // drawing is the frame's width.
    let fit = 0;
    const ratio = () => { const v = svg.viewBox.baseVal; return v && v.width ? v.height / v.width : 1.3; };
    const baseW = () => fit || canvas.clientWidth;
    const at = touch => {
      const b = canvas.getBoundingClientRect();
      return { px: touch.clientX - b.left, py: touch.clientY - b.top };
    };
    // The first zoom on each visit is counted, to see how many people zoom at all.
    let zoomCounted = false;
    const show = () => {
      if (s > 1 && !zoomCounted) { zoomCounted = true; window.twelveTrack("zoom", { sheet: sheetName }); }
      const moved = s > 1 || x || y;
      svg.style.transform = !moved ? "" : sharp ? `translate(${x}px, ${y}px)` : `translate(${x}px, ${y}px) scale(${s})`;
      canvas.classList.toggle("zoomed", s > 1);
    };
    const sharpen = on => {
      canvas.style.height = ""; svg.style.width = fit ? fit + "px" : "";
      sharp = on && s > 1;
      if (sharp) {
        if (!fit) canvas.style.height = canvas.clientHeight + "px";
        svg.style.width = baseW() * s + "px";
      }
      show();
    };
    // The drawing never shrinks below the frame, never grows past six times, and never leaves a
    // gap. Where it is smaller than the frame (full screen), it stays in the middle.
    const keepInside = () => {
      const fw = canvas.clientWidth, fh = canvas.clientHeight, w = baseW() * s, h = w * ratio();
      x = w > fw ? Math.min(0, Math.max(fw - w, x)) : Math.round((fw - w) / 2);
      y = h > fh ? Math.min(0, Math.max(fh - h, y)) : Math.round((fh - h) / 2);
    };
    // Zoom to scale "to", keeping the drawing's point that was at (px, py) in the frame at (qx, qy).
    // The scale is held between 1 and six times first, so pinching past the limit just stops.
    const zoomAround = (from, px, py, qx, qy, to) => {
      const cx = (px - from.x) / from.s, cy = (py - from.y) / from.s;
      s = Math.min(MAX, Math.max(1, to)); x = qx - cx * s; y = qy - cy * s;
      keepInside(); show();
    };
    // Back to the whole sheet.
    // The frame is measured with the drawing at its plain size, since a sharp zoomed drawing is
    // laid out larger.
    const whole = () => {
      s = 1; x = 0; y = 0;
      canvas.style.height = ""; svg.style.width = "";
      if (fit) fit = Math.min(canvas.clientWidth, canvas.clientHeight / ratio());
      keepInside(); sharpen(false);
    };
    // A turned phone changes the frame's width, so the drawing goes back to the whole sheet. In full
    // screen the whole sheet is fitted again to any new size, since the browser's bars may come or
    // go. A zoomed drawing in full screen stays zoomed when only the height changes, as when a
    // phone's keyboard closes after Find: it keeps its size on the screen and stays in the frame.
    let lastWidth = innerWidth;
    addEventListener("resize", () => {
      const turned = innerWidth !== lastWidth;
      lastWidth = innerWidth;
      if ((turned && s > 1) || (fit && s <= 1)) { whole(); return; }
      if (!fit) return;
      const shown = fit * s;
      fit = Math.min(canvas.clientWidth, canvas.clientHeight / ratio());
      s = Math.min(MAX, Math.max(1, shown / fit));
      keepInside(); sharpen(true);
    });

    // "Whole sheet": in the frame's corner while the drawing is zoomed, to zoom back out.
    const fitBtn = document.createElement("button");
    Object.assign(fitBtn, { type: "button", className: "fitbtn", textContent: "Whole sheet" });
    fitBtn.addEventListener("click", whole);
    canvas.append(fitBtn);
    const onFitBtn = e => e.target.closest && e.target.closest(".fitbtn");

    // ---- With a mouse ----
    // Ctrl (or ⌘) and the scroll wheel zoom around the pointer. A trackpad pinch arrives the same
    // way. In full screen there is no page to scroll, so a plain scroll zooms too. The drawing is
    // laid out sharply once the wheel stops.
    let wheelTimer = 0;
    canvas.addEventListener("wheel", e => {
      if (!(e.ctrlKey || e.metaKey) && !fit) return;
      e.preventDefault();
      // A wheel's notch moves about 100; a trackpad's small steps get a larger share each.
      const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 800 : 1);
      const k = Math.abs(dy) < 40 ? 0.012 : 0.0025;
      if (sharp) sharpen(false);
      const p = at(e);
      zoomAround({ s, x, y }, p.px, p.py, p.px, p.py, s * Math.exp(-dy * k));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { if (s > 1) sharpen(true); else whole(); }, 200);
    }, { passive: false });
    // Drag to move around a zoomed drawing.
    let drag = null;
    canvas.addEventListener("mousedown", e => {
      // On a touch screen, a finger moves the drawing (below), so the mouse events a tap also sends are left alone.
      if (e.button !== 0 || s <= 1 || onFitBtn(e) || document.documentElement.classList.contains("touch")) return;
      e.preventDefault();
      drag = { mx: e.clientX, my: e.clientY, x, y };
      canvas.classList.add("dragging");
    });
    addEventListener("mousemove", e => {
      if (!drag) return;
      x = drag.x + e.clientX - drag.mx; y = drag.y + e.clientY - drag.my;
      keepInside(); show();
    });
    addEventListener("mouseup", () => { drag = null; canvas.classList.remove("dragging"); });
    // A click on a name shows its note in the card, as a tap does on a phone. It waits a moment,
    // since a double-click zooms instead, and a drag is not a click.
    // A click or tap that hurried the sheet's drawing (twelve.js marks the frame "data-hurried")
    // only finishes the drawing: the visitor may not have seen what was under it.
    const justHurried = () => Date.now() - (+canvas.dataset.hurried || 0) < 1000;
    let downAt = null, clickTimer = 0;
    canvas.addEventListener("mousedown", e => { downAt = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener("click", e => {
      if (onFitBtn(e) || document.documentElement.classList.contains("touch") || justHurried()) return;
      if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4) return;
      clearTimeout(clickTimer);
      const { clientX, clientY } = e;
      clickTimer = setTimeout(() => {
        if (svg.classList.contains("blank")) { revealAt(clientX, clientY, svg); return; }
        const n = noteAt(clientX, clientY, svg);
        if (n) showNote(n); else hideNote();
      }, 260);
    });
    // Double-click zooms in on that spot, or back out to the whole sheet.
    canvas.addEventListener("dblclick", e => {
      if (onFitBtn(e) || matchMedia("(pointer: coarse)").matches) return;
      clearTimeout(clickTimer);
      hideNote();
      if (s > 1) { whole(); return; }
      const p = at(e);
      zoomAround({ s, x, y }, p.px, p.py, p.px, p.py, 2.5);
      sharpen(true);
    });
    // Esc on the page zooms back out (in full screen, fullScreen handles it).
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !fit && s > 1) whole(); });

    canvas.addEventListener("touchstart", e => {
      // While the page itself is zoomed, fingers zoom and move the page, so it can be zoomed back out.
      if (onFitBtn(e) || pageZoomed()) { tap = null; pinch = null; pan = null; return; }
      // A tap is one finger, down and up quickly without moving. Anything else is not a tap.
      tap = e.touches.length === 1 ? { ...at(e.touches[0]), t: Date.now() } : null;
      if (e.touches.length === 2) {
        const [a, b] = [...e.touches].map(at);
        if (sharp) sharpen(false);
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
      // With every finger lifted, the drawing is laid out sharply at its new size.
      if (!sharp && s > 1) sharpen(true);
      const now = Date.now(), wasTap = tap && now - tap.t < 300;
      tap = null;
      if (!wasTap) { lastTap = 0; return; }
      const touch = e.changedTouches[0];
      if (now - lastTap < 320) {
        // A double tap zooms in on that spot, or back out to the whole sheet.
        clearTimeout(noteTimer);
        const p = at(touch);
        if (s > 1) whole();
        else { zoomAround({ s, x, y }, p.px, p.py, p.px, p.py, 2.5); sharpen(true); }
        lastTap = 0;
      } else {
        lastTap = now;
        // One tap, once it is clear that no second tap is coming: on the page, before the sheet is
        // zoomed, it opens full screen, since the sheet is too small there to tap one name. In full
        // screen, or once zoomed, it shows the note under it, or on the blank sheet fills in a blank.
        // A tap that hurried the drawing still opens full screen, but opens no note and fills in no blank.
        const { clientX, clientY } = touch, hurriedTap = justHurried();
        noteTimer = setTimeout(() => {
          if (!fit && s <= 1 && openFull) { openFull(canvas); return; }
          if (hurriedTap) return;
          if (svg.classList.contains("blank")) { revealAt(clientX, clientY, svg); return; }
          const n = noteAt(clientX, clientY, svg);
          if (n) showNote(n); else hideNote();
        }, 320);
      }
    });

    // Printing always shows the whole sheet.
    window.addEventListener("beforeprint", () => { s = 1; x = 0; y = 0; sharpen(false); });

    // Full screen (fullScreen): the frame covers the screen, and the drawing starts whole in the middle.
    // A tap or a click shows each note in the card, so the browser's own tooltip on hover would
    // only repeat it. A <title> always gives that tooltip, so each note moves into a <desc> (class
    // "note"), which holds the same words without one. The sheet is drawn once its fonts have
    // loaded (twelve.js, "twelve:drawn"), which may be before or after this runs.
    const quietNotes = () => svg.querySelectorAll("title").forEach(t => {
      const n = document.createElementNS("http://www.w3.org/2000/svg", "desc");
      n.setAttribute("class", "note");
      n.textContent = t.textContent;
      t.replaceWith(n);
    });
    quietNotes();
    document.addEventListener("twelve:drawn", quietNotes);
    // zoomOut says whether there was anything to zoom out of.
    return {
      enter() { canvas.classList.add("exploring"); fit = 1; whole(); },
      exit() { canvas.classList.remove("exploring"); fit = 0; whole(); },
      zoomOut() { if (s <= 1) return false; whole(); return true; },
      // Zoom to a part of the sheet (Find): at least three times, with it a little above the
      // middle of the screen, clear of the note card at the foot.
      focus(node) {
        if (sharp) sharpen(false);
        const c = canvas.getBoundingClientRect(), b = node.getBoundingClientRect();
        zoomAround({ s, x, y }, b.left + b.width / 2 - c.left, b.top + b.height / 2 - c.top, canvas.clientWidth / 2, canvas.clientHeight * 0.4, Math.max(s, 3));
        sharpen(true);
      }
    };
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
