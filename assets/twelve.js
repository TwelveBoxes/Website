// ---------------------------------------------------------------
// Twelve Boxes: the drawing engine every sheet shares.
//
// A page loads this file, then calls TwelveBoxes.draw(config) with its own
// data. The engine builds the controls above the sheet, draws the filled
// sheet and the blank sheet, and remembers the reader's Sheet and Ink choice.
//
// config
//   version   only to override the sheet's entry in VERSIONS below; pages leave it out
//   name      the page's heading for screen readers, like "The Bible in twelve boxes"
//   title     the masthead title as [plain part, italic part]
//   meta      the small lines at the top right of the masthead
//   deck      short lines beside the title on how to read the sheet; "deckKeep" is how many of them
//             the blank sheet keeps, 1 unless set, since the later ones name the columns
//   path      the page's path on the site, like "bible"; the masthead prints twelveboxes.com/bible
//   verse     a verse printed under the grid on a poster only, { text, ref }, in ESV wording
//   label     what the drawing shows, for screen readers
//   cols      the three columns: { word, sub, house }
//   rows      the four rows (see "Rows" below)
//   books     every book the sheet should place; window.missingBooks() lists any left out
//   storyLabel  the margin label of the story shelf, "STORY BOOKS" unless set; false leaves it out
//   lineLabel   a margin label for the line itself, { text, dy }, dy below the line
//   datesLabel  the margin label of the line of dates, "DATES" unless set, for a sheet whose line
//               carries something else under its dots, like verse references
//   squareBadges  the kinds of tag drawn with square corners, like ["seven"]
//   headBand  true sets each box heading apart as a header: a faint band behind it and a rule
//             across the whole box under it, in place of the short colored bar
//   plain     true is the Bible sheet's quieter look: larger small type in three sizes, small labels
//             in ordinary letters instead of spaced capitals, and two kinds of label only, a grey bar
//             for a book and an outlined pill for a group of 3 or 12 (".plain" in sheet.css)
//   opens     the level the sheet opens at, like "2", instead of All. The page then has a button
//             between that level and All, and remembers its own level apart from the other sheets
//   placed    books the page shows some other way, counted as placed by missingBooks()
//   rowExtra  a function that draws what only this page has, called once per row after the
//             shelves and before the big marks. It gets one object with: svg, r (the row),
//             i (its index), top, h and l (the line's high and low heights), mid, the three
//             layers base, route and over, and the helpers add, T, el, titled, measure(cls,
//             label), X, tileL, tileR, lineY(x), listY(n), laneTop(n), GX0, GX1 and PX.
//
//   layout    "roster" draws one person or tribe to a box, with no line through the boxes, from
//             each row's "boxes". The roster section near the end of this file describes it.
//
// TwelveBoxes also offers b() and yr() for writing row data, and typo() for the page's own text.
//
// Geometry
//   The page is 1000 wide. The left margin, up to x = 112, holds the row
//   numerals and names, and the labels for each shelf. The grid runs from
//   x = 112 to x = 972 and has three columns with a small gap between the
//   boxes. Each row has its own height ("rh"), set by how much it holds,
//   with an 18 tall gap between rows where the line returns to the left.
//   The sheet's height follows from the rows.
//
//   Row data is written on an older grid that ran from x = 110 to x = 890,
//   with column lines at 370 and 630. X() converts it.
//
// Rows
//   Every row has the same shelves, top to bottom:
//     title      box number, title, house, and the twelve and trio tags
//     timeline   the line, the marks, people, dates, and under them the places
//     story      books that carry the story, and books set in the same years
//     other      poetry, prophets, letters
//   "y" gives each row's heights, measured down from the top of the row.
//   Everything else a row can hold is optional, and is described where it is drawn.
// ---------------------------------------------------------------
(function () {
  const NS = "http://www.w3.org/2000/svg";
  // Each sheet's version, printed in its masthead: the date it last changed, year.month.day.
  // Every sheet has its own, so a printed sheet only shows a new version when that sheet changed. They are kept here
  // together so they are easy to find.
  // RAISE A SHEET'S VERSION WHENEVER WHAT IT PRINTS CHANGES: its own data, or a change to this file
  // or sheet.css that changes how that sheet looks. Set it to today's date. An older entry still has
  // a fourth part, a number for the day; leave that off when the sheet next changes.
  const VERSIONS = {
    bible: "2026.12.22",
    history: "2026.12.1.1",
    gospels: "2026.12.21.1",
    church: "2026.12.21.1",
    revelation: "2026.12.21.1",
    "church-history": "2026.12.21.1",
    teachings: "2026.12.21.1",
    help: "2026.12.21.1",
    worship: "2026.12.21.1",
    apologetics: "2026.12.16.1",
    evangelism: "2026.12.27",
    tribes: "2026.12.1.1",
    disciples: "2026.12.1.1",
    nations: "2026.12.1.1",
    gates: "2026.12.1.1",
    feasts: "2026.12.1.1",
    temple: "2026.12.1.1",
    breastpiece: "2026.12.1.1",
    parables: "2026.12.1.1",
    prophecies: "2026.12.1.1"
  };
  // The site's address, printed in each sheet's masthead with the page's own path.
  const SITE = "twelveboxes.com";
  // The terms of use, printed small at the foot of every sheet.
  const USAGE = "FREE TO PRINT, COPY AND SHARE  ·  NOT FOR SALE  ·  © 2026 TWELVE BOXES";
  // On a plain sheet ("plain") the small labels are in ordinary letters: these words, and "caps", which
  // turns a label into capitals on every other sheet.
  const PLAIN_USAGE = "Free to print, copy and share  ·  Not for sale  ·  © 2026 Twelve Boxes";
  const caps = (cfg, s) => cfg.plain ? s : s.toUpperCase();
  // The credit for the Bible text, printed small at the foot of a sheet that quotes whole verses in
  // ESV wording: the roster sheets (their key verses). The other sheets quote only short phrases,
  // which need no credit. A poster's own verse has "(ESV)" after its reference instead.
  const ESV = "SCRIPTURE QUOTATIONS ARE FROM THE ESV® BIBLE, © 2001 BY CROSSWAY. USED BY PERMISSION.";
  // The names of the four levels, unless a page names its own ("levels"). The last level is always
  // 4, so All means the same on every sheet, in saved choices and in links (?level=4). A page with
  // five levels starts at 0 (fiveLevels, below).
  const LEVELS = ["Outline", "Story", "Books", "All"];
  const firstLevel = cfg => 5 - (cfg.levels || LEVELS).length;
  // The poster sizes, in inches, portrait, with the smallest margin on each side ("m"), and a short
  // note in the Print menu on what each is for, so a reader can tell which to choose. Photo-printing
  // services usually print up to 24 x 36; the two larger sizes are for print shops.
  const POSTERS = [
    // "print": the Print menu offers Print for this size too, since office copiers take it.
    { w: 11, h: 17, m: 0.5, print: true, note: "Tabloid. Many office copiers print it." },
    { w: 18, h: 24, m: 0.75, note: "Medium poster. A common frame size." },
    { w: 24, h: 36, m: 1, note: "Large poster. Frames are easy to find." },
    { w: 27, h: 40, m: 1, note: "Movie poster frame. Print shops." },
    { w: 36, h: 48, m: 1.25, note: "Extra large, for a hall or classroom. Print shops." }
  ];
  // On a poster the title, the lines beside it and the rule under it move up this far, for more
  // room above the grid, and the poster's drawing starts this far above the sheet's.
  const POSTER_TOP = 16;
  // How far before the grid's right edge a row's line turns down to return to the next row, and
  // how far straight on either side of that curve the line narrows to the return's width (LEAD).
  const TURN = 12, LEAD = 14;
  // The length of the short colored bar under each box's heading on a timeline sheet.
  const ACCENT = 56;
  // Shapes on a sheet have one of two kinds of corner: this small rounding (books, prophets' years,
  // square tags and marks), or fully round ends (pills: round tags). The boxes
  // themselves keep square corners.
  const RADIUS = 2;

  // A filled outline that follows a line through points, each with its own width ("w"). It draws a
  // line that changes width along its length, which a stroke cannot do.
  function ribbon(pts) {
    const left = [], right = [];
    pts.forEach((p, n) => {
      const a = pts[Math.max(0, n - 1)], b = pts[Math.min(pts.length - 1, n + 1)];
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      left.push([p.x + nx * p.w / 2, p.y + ny * p.w / 2]);
      right.push([p.x - nx * p.w / 2, p.y - ny * p.w / 2]);
    });
    const f = ([x, y]) => x.toFixed(2) + " " + y.toFixed(2);
    return "M" + [...left, ...right.reverse()].map(f).join(" L") + " Z";
  }
  // Where a sheet sits on a poster, in inches. It is as large as the margins allow, centered across.
  // Any height to spare goes 45% above the sheet and 55% below it, so it sits a little above the
  // middle of the page. "ratio" is the sheet's height over its width.
  const posterFit = (p, ratio) => {
    const w = Math.min(p.w - 2 * p.m, (p.h - 2 * p.m) / ratio), h = w * ratio;
    return { w, h, x: (p.w - w) / 2, y: p.m + (p.h - 2 * p.m - h) * 0.45 };
  };
  const PX = 16, GX0 = 112, GX1 = 972, W = GX1 - GX0, CW = W / 3, GUT = 8;
  const X = x => GX0 + (x - 110) * W / 780;
  // The drawing runs from PX to GX1. The page's view starts a little left of 0 (VX), so the space
  // left of PX and right of GX1 is the same on both sides.
  const VX = PX - (1000 - (GX1 - PX)) / 2;
  const TOPG = 104, GAP = 18, HEAD = 48;
  // The height of one lane of books, and the room for the line of small print at the foot. Both are
  // a little more on a plain sheet, whose small type is larger.
  const barOf = cfg => cfg.plain ? 19 : 18, footOf = cfg => cfg.plain ? 16 : 14;
  const tileL = k => GX0 + k * CW + (k ? GUT / 2 : 0);
  const tileR = k => GX0 + (k + 1) * CW - (k < 2 ? GUT / 2 : 0);
  const ROMAN = ["I", "II", "III", "IV"];

  // Helpers for writing row data: a book with its hover note, and a prophet's years.
  const b = (label, when, books) => ({ label, when, books });
  const yr = (year, item) => ({ ...item, yr: year });
  const booksOf = item => item.books || [item.label];
  // A hover note: the item's name, then what is said about it. An item with nothing said has none.
  const tip = item => item.when ? item.label + ". " + item.when : "";

  // Printer's punctuation: an en dash in a range of numbers (with spaces around it when the range
  // is written with spaces, like the chapter range "3 - 4:11", or runs from BC into AD, like
  // "5 BC-95 AD"), curly quotes, and a curly apostrophe.
  const typo = s => String(s)
    .replace(/(\d) - (\d)/g, "$1 – $2")
    .replace(/(\d)-(\d)/g, "$1–$2")
    .replace(/BC-AD/g, "BC–AD")
    .replace(/\b(BC|AD)-(\d)/g, "$1–$2")
    .replace(/"([^"]*)"/g, "“$1”")
    .replace(/'/g, "’");

  // In the drawing's words, BC and AD are set as small capitals ("era" in sheet.css), as fine
  // editions set them. Hover notes and the page around the sheet keep ordinary capitals.
  function el(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) {
      const s = typo(text);
      if ((tag === "text" || tag === "tspan") && /\b(BC|AD)\b/.test(s)) {
        s.split(/\b(BC|AD)\b/).forEach((part, n) => {
          if (!part) return;
          if (n % 2) {
            const era = document.createElementNS(NS, "tspan");
            era.setAttribute("class", "era");
            era.textContent = part;
            e.appendChild(era);
          } else e.appendChild(document.createTextNode(part));
        });
      } else e.textContent = s;
    }
    return e;
  }

  const widths = new Map();
  function measure(svg, cls, label) {
    const text = typo(label), key = cls + "|" + text;
    if (widths.has(key)) return widths.get(key);
    const t = svg.appendChild(el("text", { class: cls, x: 0, y: -50 }, text));
    let w = 0;
    try { w = t.getComputedTextLength(); } catch (e) { w = 0; }
    t.remove();
    if (!w) return text.length * 6;
    widths.set(key, w);
    return w;
  }

  // Height of the valley line at x (on the older grid), for a row whose top is at "top".
  function lineY(r, top, x) {
    const h = top + r.y.high, l = top + r.y.low;
    const s = u => u * u * (3 - 2 * u);
    if (x <= 350) return h;
    if (x < 390) return h + (l - h) * s((x - 350) / 40);
    if (x <= 610) return l;
    if (x < 650) return l + (h - l) * s((x - 610) / 40);
    return h;
  }

  // ---------------------------------------------------------------
  // The page around the sheet: the controls, and a canvas for the filled
  // sheet and one for the blank sheet. They go at the start of <main>,
  // so a page can add more after them (the Gospels page adds its tables).
  // ---------------------------------------------------------------
  function shell(cfg) {
    const main = document.querySelector("main");
    const html = (tag, attrs, ...kids) => {
      const node = document.createElement(tag);
      for (const k in attrs) node.setAttribute(k, attrs[k]);
      node.append(...kids);
      return node;
    };
    const svgIcon = inner => {
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("viewBox", "0 0 16 16");
      s.setAttribute("aria-hidden", "true");
      s.innerHTML = inner;
      return s;
    };
    const opts = (set, label, vals) => html("div", { class: "opts", role: "group", "aria-label": label },
      html("span", { class: "optlab", "aria-hidden": "true" }, label),
      ...vals.map(([val, text]) => html("button", { type: "button", "data-set": set, "data-val": val }, text)));
    // Print: one button that prints the sheet on letter paper, as shown, and beside it a menu
    // ("printmore") for the rest of the printed copy: the ink, the paper (letter or a poster size),
    // and for a poster, whether to save it as an image or a PDF. Ink is in the View menu too (the
    // two switches are one choice), so someone about to print a dark sheet can change it right there.
    const print = html("button", { type: "button", class: "printbtn" }, "Print");
    print.addEventListener("click", () => window.print());
    const sizeLabel = p => `${p.w} × ${p.h}`;
    const inkOpts = () => opts("ink", "Ink", [["dark", "Dark"], ["color", "Color"], ["black", "B&W"]]);
    const printMore = html("details", { class: "printmore" },
      html("summary", { "aria-label": "Print options" }),
      html("div", { class: "printmenu" },
        // B&W is still "black" in links and saved choices (?ink=black), so older links keep working.
        html("div", { class: "menurow" }, html("p", { class: "menulab" }, "Ink"), inkOpts()),
        html("p", { class: "menulab" }, "Paper"),
        // Each paper is a row: its page drawn small, its size, and a note on what it is for.
        html("div", { class: "papers", role: "group", "aria-label": "Paper" },
          html("button", { type: "button", "data-paper": "letter", "aria-pressed": "true" },
            html("span", { class: "thumb", "aria-hidden": "true" }), html("span", { class: "psize" }, "Letter"),
            html("span", { class: "pnote" }, "8.5 × 11. Home and office printers.")),
          ...POSTERS.map((p, k) => html("button", { type: "button", "data-paper": String(k), "aria-pressed": "false", "aria-label": `${p.w} by ${p.h} inch poster. ${p.note}` },
            html("span", { class: "thumb", "aria-hidden": "true" }), html("span", { class: "psize" }, sizeLabel(p)),
            html("span", { class: "pnote" }, p.note)))),
        html("p", { class: "paperinfo" }),
        html("div", { class: "actions" }),
        html("p", { class: "printhow" })));
    // Level shows the sheet up to one level. A blank sheet is always blank, unless "Keep filled"
    // asks for some earlier levels to stay written in, so a class can learn one level at a time.
    // Keep filled has a button for each level before the one shown, each on or off, and it shows
    // only for a blank sheet past the first level.
    const names = cfg.levels || LEVELS, first = firstLevel(cfg);
    const keep = html("div", { class: "opts keep", role: "group", "aria-label": "Keep filled" },
      ...names.slice(0, -1).map((n, k) => html("button", { type: "button", "data-keep": String(k + first), "aria-pressed": "false" }, n)));
    // View: one button for how the sheet looks, with the choice made shown on it ("View · All"),
    // and a menu ("viewmore") with Level, Sheet, Keep filled (only for a blank sheet past the first
    // level) and Ink. Ink is here and not under Print, since it changes the sheet on screen too.
    const viewMore = html("details", { class: "viewmore" },
      html("summary", { "aria-label": "View options" },
        svgIcon('<path d="M2 4.5h12M2 11.5h12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10.5" cy="4.5" r="1.9" fill="var(--desk)" stroke="currentColor" stroke-width="1.6"/><circle cx="5.5" cy="11.5" r="1.9" fill="var(--desk)" stroke="currentColor" stroke-width="1.6"/>'),
        html("span", { class: "label" }, "View"), html("span", { class: "viewnow" })),
      // The levels are called "Detail" here: how much of the sheet to show. "Level" read too much
      // like the rows. Links and saved choices still say level (?level=1-4, or 0-4 on a page with
      // five levels).
      // Reset, at the top right, puts every choice back as a sheet first opens and hides any quiz
      // answers shown (controls). Under Sheet, a line says Blank is a quiz too, before it is chosen.
      html("div", { class: "viewmenu" },
        html("button", { type: "button", class: "viewreset", title: "Put every choice back as it was" }, "Reset"),
        html("p", { class: "menulab" }, "Detail"),
        opts("level", "Detail", names.map((n, k) => [String(k + first), n])),
        html("p", { class: "menulab" }, "Sheet"),
        opts("view", "Sheet", [["filled", "Filled"], ["blank", "Blank"], ["both", "Both"]]),
        html("p", { class: "menunote" }, "Blank is also a quiz: tap or click any blank to see its answer."),
        html("div", { class: "keeprow" }, html("p", { class: "menulab" }, "Keep filled"), keep),
        html("p", { class: "menulab" }, "Ink"),
        inkOpts()));
    // A click outside the menu, or Esc, closes it.
    document.addEventListener("click", e => { if (viewMore.open && !viewMore.contains(e.target)) viewMore.open = false; });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && viewMore.open) { viewMore.open = false; viewMore.querySelector("summary").focus(); }
    });
    const bar = html("div", { class: "bar" }, html("h1", {}, cfg.name));
    const svg = (attrs) => {
      const s = document.createElementNS(NS, "svg");
      for (const k in attrs) s.setAttribute(k, attrs[k]);
      return s;
    };
    // The one row of controls above the sheet: Replay, which draws the sheet in again (draw), with
    // Tour, Find and Full screen before it (site.js), and at the right View and Print. site.js puts
    // its hint on a line of its own under the row.
    const icon = svgIcon('<path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M3.6 1.4v3.2h3.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>');
    const tools = html("div", { class: "sheet-tools" },
      html("button", { type: "button", class: "replay", title: "Draw the sheet again", "aria-label": "Replay the drawing" }, icon, html("span", { class: "label" }, "Replay")),
      // View and Print stay together at the right, and wrap together where the row is too narrow.
      // A sheet that opens at an earlier level has one button between that level and All ("morebtn").
      html("div", { class: "tools-end" }, ...(cfg.opens ? [html("button", { type: "button", class: "morebtn" }, "Show everything")] : []), viewMore, html("div", { class: "printing" }, print, printMore)));
    const filled = svg({ id: "sheet", viewBox: "0 0 1000 1300", role: "img", "aria-label": cfg.label });
    const blank = svg({ id: "sheetBlank", class: "blank", viewBox: "0 0 1000 1300", role: "img", "aria-label": "The same grid with the words left out, to fill in from memory" });
    // With both sheets shown, the blank sheet comes first, so a stack of printed pairs has the sheet
    // to fill in on top and its answers under it. A page number sits above each one (sheet.css
    // shows it only then).
    main.prepend(bar, tools,
      html("p", { class: "pagelab p1" }, "Page 1 of 2, blank"), html("div", { class: "canvas blank" }, blank),
      html("p", { class: "pagelab p2" }, "Page 2 of 2, filled"), html("div", { class: "canvas filled" }, filled));
    printMenu(printMore, filled, blank, cfg);
    return [filled, blank];
  }

  // ---------------------------------------------------------------
  // The Print menu. Ink is the same choice as before, moved here. Paper is letter or a poster size,
  // each shown as a small picture of the page, drawn to one scale so the sizes compare, with the
  // sheet in place on it. The buttons under them change with the paper: letter prints the sheet as
  // shown above it, or saves it as an image or a PDF; a poster is saved as an image or a PDF, and
  // 11 x 17 can also be printed.
  //
  // A poster draws a little more than the sheet: the masthead moves up and a verse and the credits
  // go under the grid. masthead() draws those parts (sheet.css shows them only for a poster) and
  // stores the poster's drawing area as "posterBox". "Save image" draws the poster at full size in
  // the browser and saves it as a JPG, which a photo-printing service takes. "Save PDF" sets the
  // page size and the sheet's width and top for printing (sheet.css reads them), opens the print
  // dialog, and puts letter paper back after.
  // ---------------------------------------------------------------
  const LETTER = { w: 8.5, h: 11, note: "Prints the sheet as shown above: filled, blank or both." };
  const PAPER_NOTE = "A poster shows the filled sheet, with room around it.";
  const HOW = "The image is a full-size JPG for a photo-printing service or a print shop. Save PDF opens the print dialog, where you choose “Save as PDF”. It works best in Chrome or Edge on a computer.";
  const LETTER_HOW = "Save image makes a JPG of each sheet shown. Save PDF opens the print dialog, where you choose “Save as PDF”.";
  function printMenu(menu, filled, blank, cfg) {
    const box = () => filled.dataset.posterBox || filled.getAttribute("viewBox");
    const ratio = () => { const b = box().split(" ").map(Number); return b[3] / b[2]; };
    const PX_PER_IN = 0.9;
    const root = document.documentElement;
    const actions = menu.querySelector(".actions"), info = menu.querySelector(".paperinfo"), how = menu.querySelector(".printhow");
    const act = (text, alt, onClick) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "act" + (alt ? " alt" : "");
      b.textContent = text;
      b.addEventListener("click", onClick);
      return b;
    };
    // Where the sheet sits on letter paper: as wide and as far down as the page's print settings say.
    const letterFit = () => {
      const cs = getComputedStyle(root), vb = filled.viewBox.baseVal;
      const w = parseFloat(cs.getPropertyValue("--print-width")) || 7.8, y = parseFloat(cs.getPropertyValue("--print-top")) || 0.28;
      return { w, h: w * vb.height / vb.width, x: (LETTER.w - w) / 2, y };
    };
    const thumbs = () => menu.querySelectorAll("[data-paper]").forEach(btn => {
      const letter = btn.dataset.paper === "letter", p = letter ? LETTER : POSTERS[+btn.dataset.paper];
      const f = letter ? letterFit() : posterFit(p, ratio());
      const s = document.createElementNS(NS, "svg");
      s.setAttribute("viewBox", `0 0 ${p.w} ${p.h}`);
      s.setAttribute("style", `width:${(p.w * PX_PER_IN).toFixed(1)}px;height:${(p.h * PX_PER_IN).toFixed(1)}px;min-width:0`);
      s.append(el("rect", { class: "page", x: 0, y: 0, width: p.w, height: p.h }),
        el("rect", { class: "art", x: f.x, y: f.y, width: f.w, height: f.h }));
      btn.querySelector(".thumb").replaceChildren(s);
    });
    let busy = false;
    // The Save image button, for letter or a poster. "save" makes the image or images, and "note"
    // is the text under the buttons.
    const imageButton = (alt, save, note) => {
      const image = act("Save image", alt, async () => {
        if (busy) return;
        busy = true;
        image.textContent = "Making…";
        image.setAttribute("aria-busy", "true");
        try {
          await save();
          how.textContent = note;
        } catch (e) {
          how.textContent = "The image could not be made in this browser. Try Save PDF.";
        }
        image.textContent = "Save image";
        image.removeAttribute("aria-busy");
        busy = false;
      });
      return image;
    };
    const choose = paper => {
      menu.querySelectorAll("[data-paper]").forEach(btn => btn.setAttribute("aria-pressed", String(btn.dataset.paper === paper)));
      actions.classList.toggle("three", paper === "letter" || !!POSTERS[+paper].print);
      if (paper === "letter") {
        // Letter has three buttons, in the same style as a poster's two. Print and Save PDF both open
        // the print dialog, which prints every sheet shown; Save PDF is there so it is easy to find.
        // Save image saves one image for each sheet shown, so "Both" saves two, the blank sheet first.
        // A plain sheet past its opening level is full, and its type small on letter paper, so say
        // what reads better.
        info.textContent = cfg.opens && +root.dataset.level > +cfg.opens
          ? "This view is full, so its type is small on letter paper. It reads better on 11 × 17 or a poster. For letter, choose Story under View." : LETTER.note;
        how.textContent = LETTER_HOW;
        const print = () => { menu.open = false; window.print(); };
        const image = imageButton(true, async () => {
          const view = root.dataset.view;
          for (const sheet of view === "both" ? [blank, filled] : view === "blank" ? [blank] : [filled]) await saveImage(LETTER, sheet);
        }, LETTER_HOW);
        actions.replaceChildren(act("Print", false, print), image, act("Save PDF", true, print));
        return;
      }
      const p = POSTERS[+paper];
      info.textContent = PAPER_NOTE;
      how.textContent = HOW;
      // A size marked "print" (11 x 17) also gets Print first. It opens the same print dialog as
      // Save PDF, with the page set to the poster's size.
      const save = [imageButton(!!p.print, () => saveImage(p), HOW), act("Save PDF", true, () => printPoster(p))];
      actions.replaceChildren(...(p.print ? [act("Print", false, () => printPoster(p))] : []), ...save);
    };
    menu.querySelectorAll("[data-paper]").forEach(btn => btn.addEventListener("click", () => choose(btn.dataset.paper)));
    choose("letter");
    // The pictures are drawn once the sheet is drawn and its height is known, and again on opening.
    setTimeout(thumbs, 0);
    menu.addEventListener("toggle", () => { if (menu.open) thumbs(); });
    // The note under Letter depends on the level, so it is written again when the level changes.
    if (cfg.opens) document.addEventListener("twelve:level", () => {
      if (menu.querySelector('[data-paper="letter"]').getAttribute("aria-pressed") === "true") choose("letter");
    });
    // The menu closes on a click outside it, or on Escape.
    document.addEventListener("click", e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
    });
    let pageStyle = null, sheetBox = null;
    const printPoster = p => {
      const f = posterFit(p, ratio());
      pageStyle = pageStyle || document.head.appendChild(document.createElement("style"));
      pageStyle.textContent = `@page { size: ${p.w}in ${p.h}in; margin: 0; }\n` +
        `:root { --poster-w: ${f.w.toFixed(3)}in; --poster-top: ${f.y.toFixed(3)}in; --poster-h: ${p.h}in; }`;
      sheetBox = sheetBox || filled.getAttribute("viewBox");
      filled.setAttribute("viewBox", box());
      root.dataset.poster = p.w + "x" + p.h;
      menu.open = false;
      window.print();
    };
    window.addEventListener("afterprint", () => {
      if (pageStyle) { pageStyle.remove(); pageStyle = null; }
      if (sheetBox) { filled.setAttribute("viewBox", sheetBox); sheetBox = null; }
      delete root.dataset.poster;
    });

    // A copy of the filled sheet as it looks on a poster, with each part's finished style written
    // on it (see saveImage). For a style a part takes from the part around it ("inherited"), it is
    // written only where it differs from that part's. Any other style is written only where it is
    // not the default. Parts the poster hides are left out, except inside <defs>, where the line's
    // gradient is kept. The line is copied whole, without the dashes that draw it in on screen.
    const STYLE_PROPS = {
      visibility: ["visible", true], opacity: ["1"], fill: ["rgb(0, 0, 0)", true], "fill-opacity": ["1", true],
      "fill-rule": ["nonzero", true], stroke: ["none", true], "stroke-width": ["1px", true], "stroke-opacity": ["1", true],
      "stroke-dasharray": ["none", true], "stroke-dashoffset": ["0px", true], "stroke-linecap": ["butt", true],
      "stroke-linejoin": ["miter", true], "stroke-miterlimit": ["4", true], "paint-order": ["normal", true],
      "vector-effect": ["none"], "font-family": ["", true], "font-size": ["16px", true], "font-style": ["normal", true],
      "font-weight": ["400", true], "font-stretch": ["100%", true], "font-variant-numeric": ["normal", true],
      "font-variation-settings": ["normal", true],
      "letter-spacing": ["normal", true], "word-spacing": ["0px", true], "text-anchor": ["start", true],
      "dominant-baseline": ["auto", true], "stop-color": ["rgb(0, 0, 0)"], "stop-opacity": ["1"], transform: ["none"]
    };
    const HIDDEN_OK = new Set(["defs", "linearGradient", "radialGradient", "stop"]);
    // "sheet" is the filled or the blank sheet. A poster is always the filled sheet, as a poster
    // draws it; a letter page is either sheet as it prints on letter paper.
    function sheetCopy(sheet, poster) {
      const root = document.documentElement, had = root.dataset.poster, sheetVB = sheet.getAttribute("viewBox");
      // The sheet may still be drawing itself in; the copy takes the finished sheet.
      document.getAnimations().forEach(a => a.finish());
      if (poster) {
        root.dataset.poster = "image";
        sheet.setAttribute("viewBox", box());
      }
      try {
        const copy = sheet.cloneNode(true);
        const from = [sheet, ...sheet.querySelectorAll("*")], to = [copy, ...copy.querySelectorAll("*")];
        const styles = new Map(from.map(n => [n, getComputedStyle(n)]));
        const drop = [];
        from.forEach((node, k) => {
          const cs = styles.get(node), out = to[k];
          // Notes are left out: a <title>, or the <desc> site.js moves each one into.
          if (node.tagName === "title" || node.tagName === "desc" || (cs.display === "none" && !HIDDEN_OK.has(node.tagName))) { drop.push(out); return; }
          const parent = node === sheet ? null : styles.get(node.parentNode);
          const drawIn = node.matches(".route, .branch, .link");
          let s = "";
          for (const p in STYLE_PROPS) {
            const [initial, inherited] = STYLE_PROPS[p];
            if (drawIn && p.startsWith("stroke-dash")) continue;
            if (p === "transform" && !parent) continue;
            const v = cs.getPropertyValue(p);
            if (parent && inherited ? parent.getPropertyValue(p) === v : v === initial) continue;
            // A link to the line's gradient is written as the page's address plus #id. In the
            // copy it must point to the gradient inside the copy itself.
            s += `${p}:${v.replace(/url\(["']?[^"')]*#([^"')]+)["']?\)/g, "url(#$1)")};`;
          }
          out.setAttribute("style", s);
        });
        drop.forEach(n => n.remove());
        // The paper color the image is drawn on, read while the poster's colors are in force.
        copy.paperColor = styles.get(sheet).getPropertyValue("--paper").trim();
        return copy;
      } finally {
        if (had == null) delete root.dataset.poster; else root.dataset.poster = had;
        sheet.setAttribute("viewBox", sheetVB);
      }
    }

    // A page as a JPG: a poster (the filled sheet as a poster draws it), or a letter page with the
    // filled or the blank sheet as it prints. The sheet is copied, and each part of the copy is
    // given the finished style the browser worked out for it, at the level and ink chosen. The copy
    // does not need the page's style sheets, which a browser may not let a script read (Chrome does
    // not, for a page opened as a file from disk). Parts the page hides are left out. The copy is
    // drawn onto a canvas the size of the page, which is filled with the sheet's paper color first.
    // The resolution is 300 dots per inch, or less where the canvas would grow too large for the
    // device (phones allow less). The JPG records its dots per inch, so it opens at the page's size.
    // An image drawn from a copy of the sheet cannot load fonts from the site, so the site's fonts
    // go into the copy itself, the same fonts the sheet was measured with. They come from
    // assets/fonts/font-data.js, the font files written out as text, which loads the first time an
    // image is saved. A script loads even on a page opened from disk, where reading the font files
    // directly is blocked. If the script cannot load, the font files are read directly instead.
    let fontRules = null;
    const fontData = siteHref => window.TWELVE_FONT_DATA ? Promise.resolve(window.TWELVE_FONT_DATA) : new Promise((done, fail) => {
      const s = document.createElement("script");
      s.src = new URL("fonts/font-data.js", siteHref).href;
      s.onload = () => window.TWELVE_FONT_DATA ? done(window.TWELVE_FONT_DATA) : fail(new Error("no font data"));
      s.onerror = fail;
      document.head.appendChild(s);
    });
    const fromFile = async (siteHref, file) => {
      const bytes = new Uint8Array(await (await fetch(new URL(`fonts/${file}.woff2`, siteHref))).arrayBuffer());
      let bin = "";
      for (let n = 0; n < bytes.length; n += 0x8000) bin += String.fromCharCode(...bytes.subarray(n, n + 0x8000));
      return btoa(bin);
    };
    const FONT_FILES = [["Bodoni Moda", "normal", "400 600", "bodoni-moda"], ["Bodoni Moda", "italic", "400 600", "bodoni-moda-italic"],
      ["Newsreader", "normal", 400, "newsreader"], ["Newsreader", "italic", 400, "newsreader-italic"],
      ["Barlow Semi Condensed", "normal", 400, "barlow-semi-condensed-400"], ["Barlow Semi Condensed", "normal", 500, "barlow-semi-condensed-500"],
      ["Barlow Semi Condensed", "normal", 600, "barlow-semi-condensed-600"], ["Barlow Semi Condensed", "normal", 700, "barlow-semi-condensed-700"]];
    const embeddedFonts = async () => {
      if (fontRules != null) return fontRules;
      const site = [...document.querySelectorAll("link[rel=stylesheet]")].find(l => /site\.css/.test(l.href));
      let data = null;
      try { data = await fontData(site.href); } catch (e) { /* fall back to the files */ }
      try {
        const rules = await Promise.all(FONT_FILES.map(async ([family, style, weight, file]) => {
          const b64 = data && data[file] ? data[file] : await fromFile(site.href, file);
          return `@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; src: url(data:font/woff2;base64,${b64}) format("woff2"); }`;
        }));
        fontRules = rules.join("\n");
      } catch (e) { fontRules = ""; }
      return fontRules;
    };

    async function saveImage(p, sheet = filled) {
      const poster = p !== LETTER;
      const f = poster ? posterFit(p, ratio()) : letterFit();
      const cap = matchMedia("(pointer: coarse)").matches ? 16e6 : 40e6;
      const dpi = Math.floor(Math.min(300, Math.sqrt(cap / (p.w * p.h))));
      const root = document.documentElement;
      const w = Math.round(f.w * dpi), h = Math.round(f.h * dpi);
      const copy = sheetCopy(sheet, poster);
      const fonts = await embeddedFonts();
      if (fonts) {
        const style = document.createElementNS(NS, "style");
        style.textContent = fonts;
        copy.prepend(style);
      }
      copy.setAttribute("xmlns", NS);
      copy.setAttribute("viewBox", poster ? box() : sheet.getAttribute("viewBox"));
      copy.setAttribute("width", w);
      copy.setAttribute("height", h);
      copy.setAttribute("style", copy.getAttribute("style") + `width:${w}px;height:${h}px;`);
      const xml = new XMLSerializer().serializeToString(copy);
      // The drawing is loaded as an image from a blob, which has no size limit. A browser that will
      // not let a canvas holding that image be saved gets the same drawing from a data address.
      const draw = async src => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(p.w * dpi);
        canvas.height = Math.round(p.h * dpi);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = copy.paperColor || "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, Math.round(f.x * dpi), Math.round(f.y * dpi), w, h);
        return new Promise(done => canvas.toBlob(done, "image/jpeg", 0.92));
      };
      const svgUrl = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
      let blob;
      try { blob = await draw(svgUrl); }
      catch (e) { blob = await draw("data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml)); }
      finally { URL.revokeObjectURL(svgUrl); }
      if (!blob) throw new Error("no image");
      // A JPG from a canvas starts with a JFIF header that says 72 dots per inch, or gives no
      // unit. Bytes 13 to 17 hold the unit (1 for inches) and the dots per inch across and down.
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (bytes[2] === 0xFF && bytes[3] === 0xE0 && String.fromCharCode(...bytes.slice(6, 10)) === "JFIF") {
        bytes[13] = 1;
        bytes[14] = dpi >> 8; bytes[15] = dpi & 255;
        bytes[16] = dpi >> 8; bytes[17] = dpi & 255;
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
      const a = document.createElement("a");
      a.href = url;
      const size = poster ? `${p.w}x${p.h}` : "letter" + (sheet === filled ? "" : "-blank");
      a.download = `twelve-boxes-${cfg.path || "sheet"}-${size}${root.dataset.ink === "dark" ? "-dark" : ""}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      // Counted in the site's visitor reports (site.js).
      if (window.twelveTrack) window.twelveTrack("save_image", { sheet: cfg.path || "", paper: size, ink: root.dataset.ink || "" });
    }
  }

  // ---------------------------------------------------------------
  // The two choices above the sheet. The browser remembers them when it is allowed to.
  // ---------------------------------------------------------------
  // A sheet opens in dark ink, which looks best on screen. The choices are saved under STORE; the
  // name changed when dark became the default, so choices saved before then are set aside once.
  const STORE = "twelve-boxes-choices";
  function controls(blank, cfg) {
    // The levels are the page's own: 1 to 4, or 0 to 4 on a page with five (shell, "level").
    const levels = [...document.querySelectorAll('.opts button[data-set="level"]')].map(b => b.dataset.val);
    const first = +levels[0];
    const CHOICES = { view: ["filled", "blank", "both"], ink: ["color", "black", "dark"], level: levels };
    // A page can open at a level of its own ("opens"). It then keeps its level under a name of its
    // own (OWN), so choosing the story there does not change how much the other sheets show, and the
    // level they share stays as it was ("shared").
    const opens = cfg.opens || "4", OWN = cfg.opens ? STORE + "-" + cfg.path : null;
    const settings = { view: "filled", ink: "dark", level: opens };
    let shared;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (OWN) {
        shared = saved.level;
        saved.level = localStorage.getItem(OWN);
      }
      for (const key in CHOICES) if (CHOICES[key].includes(saved[key])) settings[key] = saved[key];
    } catch (e) { /* nothing saved, or storage is blocked */ }
    // A link can ask for choices: ?sheet=filled|blank|both, ?ink=color|black|dark, ?level=1-4 (0-4), and
    // ?keep=1,2 for the earlier levels a blank sheet keeps filled. They are read here, once the
    // sheet is drawn, and saved like choices made with the buttons.
    const params = new URLSearchParams(location.search);
    [["view", params.get("sheet")], ["ink", params.get("ink")], ["level", params.get("level")]].forEach(([key, val]) => {
      if (CHOICES[key].includes(val)) settings[key] = val;
    });
    // ?card shows the sheet as the picture for a shared link (sheet.css, "card"): the whole filled
    // sheet in dark ink, without saving those choices.
    const card = params.has("card");
    // A link that prints (?print, on the home page) sets the choices for that print only. They are
    // not saved, so printing the outline does not leave the sheet at the outline on the next visit.
    // A choice made on the page after that is saved as usual.
    let printLink = params.has("print");
    if (card) {
      Object.assign(settings, { view: "filled", ink: "dark", level: "4" });
      document.documentElement.classList.add("card");
    }
    // ?poster shows the whole filled sheet as a 24 × 36 poster, on its own paper and in the place a
    // poster prints it, with the poster's verse and credits (sheet.css, "posterview"). The ink comes
    // from the link (?ink=dark or ?ink=color). It does not save the choices. It is for seeing a set
    // of posters side by side (tools/poster-wall.html) and for a picture of a whole poster.
    const posterView = !card && params.has("poster");
    if (posterView) {
      Object.assign(settings, { view: "filled", level: "4" });
      const root = document.documentElement, filled = document.getElementById("sheet"), p = POSTERS[2];
      filled.setAttribute("viewBox", filled.dataset.posterBox);
      const b = filled.viewBox.baseVal, fit = posterFit(p, b.height / b.width);
      root.classList.add("posterview");
      root.dataset.poster = "view";
      // Padding in percent is a share of the width, for the top as well as the sides.
      root.style.setProperty("--pv-pad", `${(fit.y / p.w * 100).toFixed(3)}% ${(fit.x / p.w * 100).toFixed(3)}% 0`);
    }
    // ?film shows the filled sheet alone, filling the window, in dark ink (sheet.css, "film"), for
    // tools/film.html, which plays it as a video: it moves a view over the sheet and sets the time
    // of every movement itself. It does not save the choices.
    const film = !card && !posterView && params.has("film");
    if (film) {
      Object.assign(settings, { view: "filled", ink: "dark", level: "4" });
      document.documentElement.classList.add("film");
    }
    // The levels to keep filled on the blank sheet. Not remembered, so a blank sheet starts blank.
    const kept = new Set((params.get("keep") || "").split(",").filter(n => /^[0-3]$/.test(n)).map(Number));
    // On the blank sheet, what belongs to a kept level before the one shown stays filled in ("kept").
    const keep = () => {
      blank.querySelectorAll("[data-lv]").forEach(e =>
        e.classList.toggle("kept", kept.has(+e.dataset.lv) && +e.dataset.lv < +settings.level));
      document.querySelectorAll(".opts.keep button").forEach(btn => {
        btn.hidden = +btn.dataset.keep >= +settings.level;
        btn.setAttribute("aria-pressed", String(kept.has(+btn.dataset.keep)));
      });
    };
    document.querySelectorAll(".opts.keep button").forEach(btn => btn.addEventListener("click", () => {
      const n = +btn.dataset.keep;
      if (kept.has(n)) kept.delete(n); else kept.add(n);
      keep();
    }));
    // The button between the opening level and All.
    const more = document.querySelector(".morebtn");
    if (more) more.addEventListener("click", () => {
      printLink = false;
      settings.level = settings.level === "4" ? opens : "4";
      applySettings();
    });
    function applySettings() {
      for (const key in settings) document.documentElement.dataset[key] = settings[key];
      // Keep filled shows only past the page's first level (sheet.css, "keepable").
      document.documentElement.classList.toggle("keepable", +settings.level > first);
      keep();
      document.querySelectorAll(".opts button[data-set]").forEach(btn =>
        btn.setAttribute("aria-pressed", String(settings[btn.dataset.set] === btn.dataset.val)));
      // The View button shows the level, and the sheet unless it is the filled one ("All, Blank").
      const now = document.querySelector(".viewnow");
      if (now) {
        const lvl = document.querySelector(`.opts button[data-set="level"][data-val="${settings.level}"]`);
        now.textContent = [lvl && lvl.textContent, { blank: "Blank", both: "Both" }[settings.view]].filter(Boolean).join(", ");
      }
      if (!card && !posterView && !film && !printLink) try {
        localStorage.setItem(STORE, JSON.stringify(OWN ? { ...settings, level: shared } : settings));
        if (OWN) localStorage.setItem(OWN, settings.level);
      } catch (e) { /* storage is blocked */ }
      if (typeof resetState === "function") resetState();
      if (more) more.textContent = settings.level === "4" ? "Show the story" : "Show everything";
      document.dispatchEvent(new Event("twelve:level"));
    }
    document.querySelectorAll(".opts button[data-set]").forEach(btn => btn.addEventListener("click", () => {
      printLink = false;
      settings[btn.dataset.set] = btn.dataset.val;
      applySettings();
    }));
    // Reset (the View menu): every choice back as a sheet first opens, nothing kept filled, and the
    // quiz answers shown on the blank sheet hidden again. It is greyed out while there is nothing
    // to reset.
    const DEFAULTS = { view: "filled", ink: "dark", level: opens };
    const reset = document.querySelector(".viewreset");
    const resetState = () => {
      if (reset) reset.disabled = Object.keys(DEFAULTS).every(k => settings[k] === DEFAULTS[k]) && !kept.size && !blank.querySelector(".revealed");
    };
    if (reset) reset.addEventListener("click", () => {
      printLink = false;
      Object.assign(settings, DEFAULTS);
      kept.clear();
      blank.querySelectorAll(".revealed").forEach(e => e.classList.remove("revealed"));
      applySettings();
    });
    document.addEventListener("click", resetState);
    applySettings();
  }

  // ---------------------------------------------------------------
  // The masthead and the column heads, the same on every sheet
  // ---------------------------------------------------------------
  function masthead(svg, cfg, mast, add, T, house) {
    const H = svg.viewBox.baseVal.height, FOOT = footOf(cfg), usage = cfg.plain ? PLAIN_USAGE : USAGE;
    // The title, the small lines beside it and the rule under them. A poster moves them up
    // ("mast-head", in sheet.css).
    const head = add(mast, "g", { class: "mast-head" });
    const title = T(head, "mast-title", PX, 49, cfg.title[0]);
    title.appendChild(el("tspan", { class: "it" }, cfg.title[1]));
    // A short note on how to read the sheet ("deck"), just after the title, with its last line
    // level with the title's foot.
    if (cfg.deck) {
      let tw = 0;
      try { tw = title.getComputedTextLength(); } catch (e) { tw = 0; }
      const dx = PX + (tw || 500) + 26;
      // The blank sheet keeps the first line ("deckKeep"), and leaves out the lines that name
      // the columns, since those are answers to write in.
      const keepLines = cfg.deckKeep == null ? 1 : cfg.deckKeep;
      cfg.deck.forEach((line, n) => T(head, n < keepLines ? "deck" : "deck deck-answer", dx, 49 - (cfg.deck.length - 1 - n) * 16, line, "start"));
    }
    // The small lines at the top right, ending level with the title: what the sheet covers, then
    // the page's web address ("path"), so a printed copy says where to find it, then the version.
    // A poster keeps only what the sheet covers there, and gives the rest under the grid.
    const where = [...(cfg.path ? [SITE + "/" + cfg.path] : []), (cfg.plain ? "Version " : "VERSION ") + (cfg.version || VERSIONS[cfg.path] || "")];
    const metaLines = [...cfg.meta, ...where];
    metaLines.forEach((line, n) => T(head, "mast-meta sheet-only", GX1, 49 - (metaLines.length - 1 - n) * (cfg.plain ? 12.5 : 11.5), line));
    cfg.meta.forEach((line, n) => T(head, "mast-meta poster-only", GX1, 49 - (cfg.meta.length - 1 - n) * 11.5, line));
    add(head, "path", { class: "mast-rule", d: `M${PX} 63 H${GX1}` });
    // The foot of the sheet, under the last row: the credit for the Bible text on the left, where it
    // is needed (see ESV), and the terms of use on the right.
    const verses = cfg.layout === "roster";
    if (verses) T(mast, "mast-meta sheet-only", PX, H - 3.5, ESV, "start");
    T(mast, "mast-meta sheet-only", GX1, H - 3.5, usage);
    // The foot of a poster, centered: the sheet's verse, if it has one, then one line with the web
    // address, the version and the terms of use, then the credit for the Bible text on a roster sheet.
    const CX = (PX + GX1) / 2;
    let y = H - FOOT;
    if (cfg.verse) {
      y += 30;
      const v = T(mast, "epigraph poster-only", CX, y, `"${cfg.verse.text}"`, "middle");
      v.appendChild(el("tspan", { class: "epiref", dx: 12 }, caps(cfg, cfg.verse.ref) + " (ESV)"));
      y += 26;
    } else y += 22;
    T(mast, "mast-meta poster-only", CX, y, [...where, usage].join("  ·  "), "middle");
    if (verses) {
      y += 11.5;
      T(mast, "mast-meta poster-only", CX, y, ESV, "middle");
    }
    svg.dataset.posterBox = `${VX} ${-POSTER_TOP} 1000 ${y + 5 + POSTER_TOP}`;
    // A column with a "house" shows it before its word. A column without one starts with the word.
    // A column's hover note ("tip") goes on its word and the line after it.
    const tipped = (node, text) => { if (text) node.appendChild(el("title", {}, text)); return node; };
    cfg.cols.forEach((c, k) => {
      const x = tileL(k) + 10, wx = c.house ? x + 21 : x;
      if (c.house) house(mast, x, 91, c.house);
      tipped(T(mast, "col-word k" + (k + 1), wx, 93, c.word), c.tip);
      tipped(T(mast, "col-sub", wx + measure(svg, "col-word", c.word) + 7, 93, c.sub), c.tip);
    });
  }

  // ---------------------------------------------------------------
  // Drawing one sheet
  // ---------------------------------------------------------------
  function render(svg, cfg) {
    const rows = cfg.rows, COLS = cfg.cols, plain = !!cfg.plain, BAR = barOf(cfg), FOOT = footOf(cfg);
    if (plain) svg.classList.add("plain");
    const rowTop = i => TOPG + rows.slice(0, i).reduce((sum, r) => sum + r.rh + GAP, 0);
    svg.setAttribute("viewBox", `${VX} 0 1000 ${rowTop(rows.length) - GAP + FOOT}`);
    const gid = svg.id + "-route";
    const group = (cls, parent) => (parent || svg).appendChild(el("g", { class: cls }));
    // Levels: every part of the drawing belongs to one of four levels, so a teacher can show the
    // sheet one level at a time. On a timeline sheet, 1 is the outline (the boxes, titles, the line
    // and the big names), 2 the story on the line (people, events, dates, places, tags), 3 the books,
    // and 4 the details (captions, roles, notes, lists). "LV" is the level of what is drawn next, and
    // each thing added straight to a layer carries it as data-lv.
    let LV = 1;
    const layer = (cls, parent) => { const g = group(cls, parent); g.setAttribute("data-layer", ""); return g; };
    const add = (g, tag, attrs, text) => {
      const e = g.appendChild(el(tag, attrs, text));
      if (g.hasAttribute("data-layer")) e.setAttribute("data-lv", LV);
      return e;
    };
    // A word that sits on a line hides the line behind it with an outline in the paper's color
    // (sheet.css). The browser paints a word in pieces when part of it is set apart, like BC and AD
    // in small capitals, and zoomed far in on a phone it can paint a word a letter at a time, so a
    // later piece's outline covered the edge of the letter before it ("931 BC" read "931 EC"). The
    // words that sit on lines, and any word with BC or AD, carry their outline in a copy of their
    // own drawn just before them ("halo"), under all of their letters, and the word has none.
    const HALO = /^(gap|legend|emp)\b/;
    // A word whose style has no edge at all, like a row's years, needs no copy.
    const T = (g, cls, x, y, text, anchor) => {
      const attrs = { class: cls, x, y };
      if (anchor) attrs.style = "text-anchor:" + anchor;
      if (HALO.test(cls) || /\b(BC|AD)\b/.test(typo(text))) {
        const halo = add(g, "text", { ...attrs, class: cls + " halo" }, text);
        if (getComputedStyle(halo).stroke === "none") halo.remove();
      }
      return add(g, "text", attrs, text);
    };
    const titled = (node, text) => { if (text) node.appendChild(el("title", {}, text)); return node; };

    // The house of each column: filled, struck out, or empty.
    const house = (g, x, baseY, kind) => {
      add(g, "path", { class: "house " + kind, d: `M${x} ${baseY} v-6.5 l6 -5 l6 5 v6.5 z` });
      if (kind === "loss") add(g, "path", { class: "strike", d: `M${x - 2} ${baseY + 1.5} L${x + 14} ${baseY - 12}` });
    };
    // A covenant's star, centered on (cx, cy). A hollow star is a covenant that is promised and not yet made.
    const star = (g, cx, cy, open, tip) => {
      const pts = [];
      for (let n = 0; n < 10; n++) {
        const a = -Math.PI / 2 + n * Math.PI / 5, rr = n % 2 ? 2 : 4.8;
        pts.push((cx + rr * Math.cos(a)).toFixed(2) + " " + (cy + rr * Math.sin(a)).toFixed(2));
      }
      titled(add(g, "path", { class: "covstar" + (open ? " open" : ""), d: "M" + pts.join(" L") + " Z" }), tip);
    };
    // A find outside the Bible: a small spade centered on (cx, cy), with a note headed by the
    // find's name ("data-name", read by site.js).
    const spade = (g, cx, cy, name, tip) => {
      const s = titled(add(g, "g", name ? { class: "find", "data-name": name } : { class: "find" }), tip);
      // The spade is small, so a find with a note gets a larger, unseen area to tap or click
      // ("find-hit"). It stops just short of the name before it, and is left out of a print.
      if (name) s.appendChild(el("rect", { class: "find-hit", x: cx - 5, y: cy - 8, width: 12, height: 16 }));
      s.appendChild(el("path", { class: "find-handle", d: `M${cx - 2.2} ${cy - 4.6} H${cx + 2.2} M${cx} ${cy - 4.6} V${cy - 0.6}` }));
      s.appendChild(el("path", { class: "find-blade", d: `M${cx - 2.7} ${cy - 0.9} H${cx + 2.7} V${cy + 2} Q${cx + 2.7} ${cy + 4.4} ${cx} ${cy + 5.2} Q${cx - 2.7} ${cy + 4.4} ${cx - 2.7} ${cy + 2} Z` }));
      return s;
    };
    // A picture of Jesus: a small cross centered on (cx, cy), the same size as a spade.
    const crossMark = (g, cx, cy, name, tip) => {
      const s = titled(add(g, "g", name ? { class: "pic", "data-name": name } : { class: "pic" }), tip);
      if (name) s.appendChild(el("rect", { class: "find-hit", x: cx - 5, y: cy - 8, width: 12, height: 16 }));
      s.appendChild(el("path", { class: "pic-cross", d: `M${cx} ${cy - 4.9} V${cy + 4.9} M${cx - 3} ${cy - 1.8} H${cx + 3}` }));
      return s;
    };
    // The kinds of small mark a row can put after a name, each with its words in the key and a
    // note on what the mark means. The key is kept short, with no counts.
    const MARKS = [
      ["finds", spade, "Archaeology", "A spade marks a find from archaeology that names that person or event, like an inscription, a seal or a scroll. Tap or click one to read what was found and where it is kept."],
      ["pictures", crossMark, "Points to Jesus", "A cross marks a person, event or thing the New Testament says points ahead to Jesus. Tap or click one to read the verse that makes the link."]
    ];
    // A covenant is one group with one note, so its star, its name and its sign all show the same
    // note, headed with the covenant's name ("data-name", read by site.js). The group moves as one
    // as the sheet draws itself in (".covenant" in RISE).
    const covGroup = (g, name, tip) => titled(add(g, "g", { class: "covenant", "data-name": name }), tip);
    // A covenant after a big name: a star, then the covenant's name.
    const covenant = (g, x, y, text, open, tip) => {
      const c = covGroup(g, text, tip);
      star(c, x + 4.5, y - 3.6, open);
      T(c, "cov", x + 12, y, text, "start");
    };
    // A small numbered circle on the line: one member of a trio.
    const ndot = (g, x, y, n, tipText) => {
      const d = titled(add(g, "g", { class: "ndot" }), tipText);
      d.appendChild(el("circle", { cx: x, cy: y, r: 7 }));
      d.appendChild(el("text", { x, y: y + 3.2 }, String(n)));
    };
    // A letter mark. Round and numbered for one of Paul's groups, square with initials for another writer.
    const wmark = (g, cx, cy, wm) => {
      const m = titled(add(g, "g", { class: "wmark " + (wm.paul ? "paul" : "other") }), wm.tip);
      if (wm.paul) m.appendChild(el("circle", { cx, cy, r: 6.3 }));
      else m.appendChild(el("rect", { x: cx - 7, y: cy - 6.3, width: 14, height: 12.6, rx: RADIUS }));
      m.appendChild(el("text", { x: cx, y: cy + 3 }, wm.t));
    };

    // The line's color: gold, then crimson, then blue, changing where the line dips and rises.
    const defs = add(svg, "defs", {});
    const grad = add(defs, "linearGradient", { id: gid, gradientUnits: "userSpaceOnUse", x1: GX0, y1: 0, x2: GX1, y2: 0 });
    [[110, 1], [352, 1], [388, 2], [612, 2], [648, 3], [890, 3]].forEach(([x, k]) =>
      add(grad, "stop", { offset: ((x - 110) / 780).toFixed(4), class: "s" + k }));
    const routeStroke = `url(#${gid})`;
    // The return to the next row has the same colors, faded to about half across the middle of the
    // page. It is full strength only near each edge ("FADE" from it), where it leaves one row and
    // where it comes into the next.
    const FADE = 120, FAINT = 0.55;
    const linkGrad = add(defs, "linearGradient", { id: gid + "-link", gradientUnits: "userSpaceOnUse", x1: GX0, y1: 0, x2: GX1, y2: 0 });
    [[GX0, 1, 1], [GX0 + FADE, 1, FAINT], [X(352), 1, FAINT], [X(388), 2, FAINT], [X(612), 2, FAINT], [X(648), 3, FAINT], [GX1 - FADE, 3, FAINT], [GX1, 3, 1]]
      .forEach(([x, k, o]) => add(linkGrad, "stop", { offset: ((x - GX0) / W).toFixed(4), class: "s" + k, "stop-opacity": o }));
    const linkStroke = `url(#${gid}-link)`;

    // ---- The masthead and the column heads ----
    const mast = layer("mast");
    masthead(svg, cfg, mast, add, T, house);

    const pieces = [];
    rows.forEach((r, i) => {
      LV = 1;
      const top = rowTop(i);
      const h = top + r.y.high, l = top + r.y.low, mid = (h + l) / 2;
      const pitch = r.pitch || 15, lanePitch = r.lanePitch || 14;
      // "listRule" is the first line of a second shelf of lists. A hairline separates the two
      // shelves, and the lines below it move down a little to make room. It is one number for the
      // box named by "listRuleBox" (or for all three), or a list with one entry per box, where
      // each box can start its second shelf at its own line (null for none).
      // "listTop" is how far the first line sits below the shelf's hairline, and "listGap" is the
      // extra room a second shelf gets above its hairline.
      const ruleAt = k => Array.isArray(r.listRule) ? (k == null ? null : r.listRule[k])
        : (k == null || r.listRuleBox == null || r.listRuleBox === k ? r.listRule : null);
      const listY = (n, k) => {
        const at = ruleAt(k);
        return top + r.y.writ + (r.listTop || 13) + n * pitch + (at != null && n >= at ? (r.listGap || 7) : 0);
      };
      const ruleY = k => (listY(ruleAt(k) - 1, k) + listY(ruleAt(k), k)) / 2 - 1.4;
      const laneTop = n => top + r.y.writ + 4 + n * lanePitch;
      const rowG = group("row");
      rowG.style.setProperty("--i", i);
      const base = layer("layer-base", rowG), route = layer("layer-route", rowG), over = layer("layer-over", rowG);
      // The pieces of the line in this row, for drawing it in on screen (see the end of render).
      const piece = { branches: [], chevs: [] };
      pieces.push(piece);

      // ---- The three boxes ----
      [0, 1, 2].forEach(k => {
        const L = tileL(k), R = tileR(k);
        // A page can set its box headings apart as a header ("headBand"): a faint band behind the
        // heading and a rule in the frame's color across the whole box under it, with no colored bar.
        if (cfg.headBand) add(base, "rect", { class: "head-band", x: L, y: top, width: R - L, height: HEAD });
        add(base, "rect", { class: "tile", x: L, y: top, width: R - L, height: r.rh });
        // Otherwise, under the box's heading: a hairline across the box, and on its first part a short
        // bar in the column's color, the same length in every box. Both start where the title starts,
        // with the box number standing to their left, clear of the line's return, which comes down the
        // left edge of the box. The color is kept short so it marks the box without competing with
        // the line, and the color between the rows is the line's return alone.
        const ruleX = 10 + measure(svg, "box-num", "12") + 12;
        if (cfg.headBand) add(base, "path", { class: "head-rule", d: `M${L} ${top + HEAD} H${R}` });
        else {
          add(base, "path", { class: "hair", d: `M${L + ruleX} ${top + HEAD} H${R - 10}` });
          add(base, "rect", { class: "tilebar k" + (k + 1), x: L + ruleX, y: top + HEAD - 1.25, width: ACCENT, height: 2.5 });
        }
        // The shelves' hairlines come with the books (level 3), so an earlier level has open boxes
        // to draw and write in, not empty shelves.
        // A plain sheet has one, between the story and the books.
        const rules = plain ? [r.y.story] : [r.y.story, r.y.writ];
        const shelves = (dys, level) => {
          LV = level;
          add(base, "path", { class: "hair", d: dys.map(dy => `M${L + 0.5} ${top + dy} H${R - 0.5}`).join(" ") });
          LV = 1;
        };
        shelves(rules, 3);
        // Halfway between the middles of the last line above and the first line below,
        // in each box that has a second shelf. It comes with the lists (level 4).
        if (ruleAt(k) != null && !plain) shelves([ruleY(k) - top], 4);
      });
      // The return from the row above comes down the left edge of this row's first box, under this
      // row's frame. Its last stretch, from the top of the box to the line, is drawn again here,
      // after the frames, so the frame does not show across it. It is the same line in the same
      // place, and it draws in as the return reaches it (see the end of render). It is a "tail",
      // not the row's own return, so tools/film.html leaves it out.
      if (i && pieces[i - 1].link) pieces[i - 1].tail = add(base, "path", { class: "link tail", style: "stroke:" + linkStroke, pathLength: 1, d: `M${GX0} ${top - 1} V${h}` });

      // ---- The left margin: the row, its years, and the shelf labels ----
      // A "|" in a row name marks where it breaks. A name that is too wide for the margin
      // without one breaks before its last word. The margin is as wide as the labels in it, which
      // end 9 before the grid.
      // A page can give each row a word in place of its number ("word"). The first letters of the
      // row's three box titles spell it, and the words read down the margin as a sentence, like the
      // Bible's "God led the way". It stands on the same line as the box numbers, and it takes the
      // place of the row's name too, which is left for its hover note ("wordTip").
      if (r.word) titled(T(base, "row-word", PX, top + 37, r.word.toUpperCase()), r.wordTip);
      else T(base, "row-num", PX, top + 43, ROMAN[i]);
      // Where one part of the Bible ends and the next begins ("testaments": the row it begins at,
      // and the names of the parts above and below), like the Old Testament and the New: a light
      // dashed line across the margin in the gap above this row, level with the return that comes
      // into the row through that gap, so the two read as one line across the page. The first
      // name sits just above the line and the second just below, each with its own hover note
      // ("aboveTip", "belowTip"). It is the outline (level 1).
      if (cfg.testaments && cfg.testaments.row === i) {
        const tm = cfg.testaments, ty = top - GAP / 2;
        add(base, "path", { class: "testament-line", d: `M${PX} ${ty} H${GX0 - 9}` });
        titled(T(base, "testament", PX, ty - 3.5, tm.above, "start"), tm.aboveTip).setAttribute("data-name", tm.above);
        titled(T(base, "testament", PX, ty + 11.5, tm.below, "start"), tm.belowTip).setAttribute("data-name", tm.below);
      }
      const whole = r.name.replace("|", " ");
      const nameLines = r.word ? [] : r.name.includes("|") ? r.name.split("|")
        : measure(svg, "row-name", whole) > GX0 - 9 - PX
          ? [whole.slice(0, whole.lastIndexOf(" ")), whole.slice(whole.lastIndexOf(" ") + 1)] : [whole];
      // A hover note for the row ("tip") goes on its name and its years. Without a name, the years
      // come up under the row's word.
      nameLines.forEach((part, n) => titled(T(base, "row-name", PX, top + 65 + n * 17, part), r.tip));
      const below = r.word ? top + 37 : top + 65 + (nameLines.length - 1) * 17;
      // "DATES" names the line of years under the timeline, in any row that has one. When the row's
      // name takes two lines, its years move up and closer together, so they stay clear of "DATES".
      const hasDates = r.dates && r.dates.length || (r.people || []).some(p => p.date) || (r.marks || []).some(m => m.date) || (r.durs || []).length || (r.years || []).length;
      let rangeTop = below + 19, rangeStep = 12.5;
      if (hasDates && rangeTop + (r.range.length - 1) * rangeStep + 3 > top + r.y.dates - 8) { rangeTop = below + 15; rangeStep = 11; }
      r.range.forEach((line, n) => titled(T(base, n ? "row-sub" : "row-range", PX, rangeTop + n * rangeStep, line), r.tip));
      // The shelf labels. A page can name the line itself ("lineLabel"), just under the line.
      // "STORY BOOKS" can be renamed or left out for the whole page ("storyLabel").
      // Each other label ("shelf") sits at a prophets' lane ("lane"), a list line ("line"), or a
      // height below the row's top ("dy"). A label too wide for the margin is set with less
      // space between its letters. A label shows with the level of what it names ("level").
      LV = 2;
      if (cfg.lineLabel) T(base, "shelf-lab", GX0 - 9, h + cfg.lineLabel.dy, cfg.lineLabel.text);
      if (hasDates) T(base, "shelf-lab", GX0 - 9, top + r.y.dates, cfg.datesLabel || caps(cfg, "Dates"));
      if (r.places && r.places.length) T(base, "shelf-lab", GX0 - 9, top + r.y.place + 9, caps(cfg, "Places"));
      LV = 3;
      const storyLab = cfg.storyLabel === undefined ? caps(cfg, "Story books") : cfg.storyLabel;
      if (storyLab) T(base, "shelf-lab", GX0 - 9, top + r.y.story + 13, storyLab);
      // A label can be a quieter line under the one above it ("sub"): small, light italic, as written.
      (r.shelf || []).forEach(s => {
        LV = s.level || 3;
        const cls = s.sub ? "shelf-lab shelf-sub" : "shelf-lab", text = s.sub ? s.text : caps(cfg, s.text);
        const t = titled(T(base, cls, GX0 - 9, s.dy != null ? top + s.dy : s.lane != null ? laneTop(s.lane) + 10 : listY(s.line), text), s.tip);
        if (!s.sub && measure(svg, "shelf-lab", text) > GX0 - 9 - PX) t.classList.add("tight");
      });

      // ---- The return to the next row, through the gap between the rows ----
      LV = 1;
      if (i < rows.length - 1) {
        const yI = top + r.rh + GAP / 2, h2 = rowTop(i + 1) + rows[i + 1].y.high, rr = 9;
        // It is drawn in the line's own colors, thinner than the line and faded across the middle
        // ("linkStroke"). The colors follow the columns across the page, so on the way back they run
        // blue, crimson, then gold, into the gold start of the next row.
        piece.link = add(base, "path", { class: "link", style: "stroke:" + linkStroke, pathLength: 1, d: `M${GX1 - TURN} ${h} Q${GX1} ${h} ${GX1} ${h + TURN} V${yI - rr} Q${GX1} ${yI} ${GX1 - rr} ${yI} H${GX0 + rr} Q${GX0} ${yI} ${GX0} ${yI + rr} V${h2}` });
        // How far along the return its two arrows sit, the first 64 in from the right edge and the
        // second 64 in from the left (a quarter turn of radius r is about 1.15 r long on this curve).
        const toRun = 1.15 * TURN + (yI - rr - h - TURN) + 1.15 * rr;
        piece.chevAt = [toRun + 64 - rr, toRun + W - 64 - rr];
        // The line narrows around the turn, from its own width (5) to the return's (2.25), so the
        // turn is not abrupt. The line stops LEAD before the curve, and this piece carries it on at
        // full width to the curve, then narrows smoothly round the curve and LEAD down the edge.
        const pts = [], W0 = 5, W1 = 2.25;
        for (let n = 0; n <= 4; n++) pts.push({ x: GX1 - TURN - LEAD + n * LEAD / 4, y: h });
        for (let n = 1; n <= 12; n++) {
          const t = n / 12, u = 1 - t;
          pts.push({ x: u * u * (GX1 - TURN) + 2 * u * t * GX1 + t * t * GX1, y: u * u * h + 2 * u * t * h + t * t * (h + TURN) });
        }
        for (let n = 1; n <= 4; n++) pts.push({ x: GX1, y: h + TURN + n * LEAD / 4 });
        let s = 0;
        pts.forEach((p, n) => { if (n) s += Math.hypot(p.x - pts[n - 1].x, p.y - pts[n - 1].y); p.s = s; });
        const s0 = pts[4].s, s1 = s;
        pts.forEach(p => { const q = Math.max(0, (p.s - s0) / (s1 - s0)); p.w = W0 + (W1 - W0) * q * q * (3 - 2 * q); });
        piece.taper = add(base, "path", { class: "taper", style: "fill:" + routeStroke, d: ribbon(pts) });
        // The arrows on the return, the right one first, as the return reaches them.
        [GX1 - 64, GX0 + 64].forEach(x => piece.chevs.push(add(base, "path", { class: "chev", style: "stroke:" + linkStroke, d: `M${x + 4} ${yI - 4} L${x - 1} ${yI} L${x + 4} ${yI + 4}` })));
        titled(T(base, "gap", GX0 + W / 2, yI + 4.3, r.gap), r.gapTip);
        // A second, smaller note on the gap ("gapNote"), toward its right end, before the turn.
        // It is a detail (level 4).
        if (r.gapNote) {
          LV = 4;
          titled(T(base, "gap gap-note", GX1 - 78, yI + 3.6, r.gapNote, "end"), r.gapNoteTip);
          LV = 1;
        }
      }

      // ---- The line ----
      // "arrow" ends the last row with an arrowhead and a name at the end ("endName"). The arrow's
      // tip is at the grid's right edge, so nothing reaches past the margin. A row that returns to
      // the next one stops short of the turn, where the narrowing piece carries it on.
      const end = r.arrow ? GX1 - 22 : i < rows.length - 1 ? GX1 - TURN - LEAD : GX1;
      piece.endX = end;
      piece.route = add(route, "path", { class: "route", stroke: routeStroke, pathLength: 1,
        d: `M${GX0} ${h} H${X(350)} C${X(365)} ${h} ${X(375)} ${l} ${X(390)} ${l} H${X(610)} C${X(625)} ${l} ${X(635)} ${h} ${X(650)} ${h} H${end}` });
      if (r.arrow) {
        add(over, "path", { class: "arrow", d: `M${end + 22} ${h} L${end - 1} ${h - 10.5} V${h + 10.5} Z` });
        // Usually the end of the line is a promise, not an event yet, so it is set smaller, in italic
        // and in the Promise color, and pushed out to the tip of the arrow. A page can instead set it
        // like the other big names ("endAsName"), ending before the arrow. It sits 15 above the line,
        // or 32 when set as a big name, unless the row says how far ("endRise"; below the line when negative).
        // A small italic line under the name ("endNote") moves the name up to make room. It is the story (level 2).
        const endY = h - (r.endRise != null ? r.endRise : r.endAsName ? 32 : r.endNote ? 26 : 15);
        if (r.endAsName) titled(T(over, "mark-name", end - 2, endY, r.endName, "end"), r.endTip);
        else titled(T(over, "end-name", end + 22, endY, r.endName), r.endTip);
        if (r.endNote) {
          const lv = LV;
          LV = 2;
          titled(T(over, "end-note", end + 22, h - 14, r.endNote), r.endTip);
          LV = lv;
        }
      }
      // A length of time between two dates: grey text with an arrow out to each date.
      // left and right are the inner edges of the two date labels.
      const span = (left, right, y, text, tipText) => {
        const m = (left + right) / 2, w = measure(svg, "dur", text);
        titled(T(base, "dur", m, y - 0.5, text), tipText);
        const x0 = left + 3, x1 = right - 3, ly = y - 3.5, segs = [];
        if (m - w / 2 - 2 - (x0 + 4) > 1) segs.push(`M${x0 + 4} ${ly} H${m - w / 2 - 3}`);
        if (x1 - 4 - (m + w / 2 + 2) > 1) segs.push(`M${m + w / 2 + 3} ${ly} H${x1 - 4}`);
        if (segs.length) add(base, "path", { class: "durline", d: segs.join(" ") });
        add(base, "path", { class: "durhead", d: `M${x0} ${ly} l4.5 -2.4 v4.8 Z M${x1} ${ly} l-4.5 -2.4 v4.8 Z` });
      };

      // ---- A kingdom that splits ("split") ----
      // A second line branches off at the very start of the row and ends with a bar at "end".
      // Its end date is written under the bar, and its length runs from the row's first date
      // ("startDate") to it. A few words after the bar can say what became of
      // it ("scatter"). The upper line is named above it and the lower line below it,
      // which leaves room between the two lines for the row's first mark. The upper line can carry
      // its own events ("upper.events"): dots with their names above the line, like people on the
      // main line. Then the upper line's name and note move under it, and the line can sit higher
      // ("rise", how far above the main line; 50 if not given) to make room.
      if (r.split) {
        // The two lines and their names are the outline (level 1). The notes, dates and length are the story (level 2).
        LV = 1;
        const sp = r.split;
        const events = sp.upper.events || [];
        const by = h - (sp.rise || 50), xe = X(sp.end), dy = top + r.y.dates;
        const uy = events.length ? by + 17 : by - 10;
        piece.branches.push(add(route, "path", { class: "branch", stroke: routeStroke, pathLength: 1,
          d: `M${GX0 + 2} ${h} C${GX0 + 24} ${h} ${GX0 + 24} ${by} ${GX0 + 48} ${by} H${xe}` }));
        add(over, "path", { class: "branch-end", d: `M${xe} ${by - 8} V${by + 8}` });
        // The names start a little before the upper line's curve levels off, so the longer lower note
        // and its check mark end well clear of the box's right edge.
        const sx = X(148);
        // Each line's name and note share its hover note ("tip").
        titled(T(over, "side", sx, uy, sp.upper.name), sp.upper.tip);
        titled(T(over, "side", sx, h + 17, sp.lower.name), sp.lower.tip);
        LV = 2;
        if (sp.scatter) {
          // A few words after the bar, part of the story, with no dashed lines.
          titled(T(over, "note", xe + 13, by + 4, sp.scatter.note, "start"), sp.scatter.tip);
          LV = 2;
        }
        titled(T(over, "note", sx + measure(svg, "side", sp.upper.name) + 1, uy, sp.upper.note), sp.upper.tip);
        // The upper line's events: the story (level 2), like people on the main line. A name can sit
        // apart from its dot ("labelX").
        events.forEach(e => {
          const x = X(e.x);
          add(over, "circle", { class: "station", cx: x, cy: by, r: 3.6 });
          titled(T(over, "person", e.labelX != null ? X(e.labelX) : x, by - 12, e.name), e.tip);
        });
        const lowerX = sx + measure(svg, "side", sp.lower.name) + 1;
        titled(T(over, "note", lowerX, h + 17, sp.lower.note), sp.lower.tip);
        // A check mark after the note ("check"), the same mark the good kings carry on the kings shelf.
        if (sp.lower.check) add(over, "path", { class: "good-check", d: `M${lowerX + measure(svg, "note", sp.lower.note) + 4} ${h + 17 - 3.2} l2.3 2.6 l4.4 -5.8` });
        titled(T(base, "date", xe, dy, sp.endDate), sp.endTip);
        span(GX0 + 3 + measure(svg, "date", sp.startDate), xe - measure(svg, "date", sp.endDate) / 2, dy, sp.length, sp.lengthTip);
      }

      // ---- An exile and return ("exile") ----
      // The exile: a thin line drops from each deportation ("out") to a track under the dates and
      // rises again at each return ("back"), with an arrow on each. The track carries the
      // exile's own length ("note"), written inside the box of the return, clear of the gap between
      // the boxes. The second length ("second") is a quieter line of its own under the track, from
      // date to date, with its words after its end, so no words sit on another line or a frame.
      if (r.exile) {
        LV = 2;
        const ex = r.exile, ty = top + r.y.dates + 15, rr = 5;
        const bottomOf = x => r.marks.some(m => m.x === x) ? top + (r.y.high + r.y.low) / 2 + 11 : lineY(r, top, x) + 5;
        const xa = X(ex.out[0]), xb = X(ex.back[ex.back.length - 1]);
        const m = (tileL(2) + X(ex.back[0])) / 2, w = measure(svg, "dur", ex.note);
        const d = [`M${xa + rr} ${ty} H${m - w / 2 - 4} M${m + w / 2 + 4} ${ty} H${xb - rr}`];
        ex.out.forEach(x => d.push(`M${X(x)} ${bottomOf(x)} V${ty - rr} Q${X(x)} ${ty} ${X(x) + rr} ${ty}`));
        ex.back.forEach(x => d.push(`M${X(x) - rr} ${ty} Q${X(x)} ${ty} ${X(x)} ${ty - rr} V${bottomOf(x)}`));
        add(base, "path", { class: "exile", stroke: routeStroke, d: d.join(" ") });
        const head = (x, tipY, dir) => `M${x} ${tipY} L${x - 3} ${tipY - 5 * dir} L${x + 3} ${tipY - 5 * dir} Z`;
        const heads = ex.out.map(x => head(X(x), ty - 1.5, 1)).concat(ex.back.map(x => head(X(x), bottomOf(x) + 1, -1)));
        add(base, "path", { class: "exile-head", fill: routeStroke, d: heads.join(" ") });
        titled(T(base, "dur exile-years", m, ty + 3.8, ex.note), ex.tip);
        if (ex.second) {
          LV = 4;
          const y = ty + 13.5, x0 = X(ex.second.from), x1 = X(ex.second.to);
          add(base, "path", { class: "durline", d: `M${x0} ${y} H${x1} M${x0} ${y - 4} V${y + 4} M${x1} ${y - 4} V${y + 4}` });
          titled(T(base, "dur", x1 + 6, y + 3.8, ex.second.text, "start"), ex.second.tip);
        }
      }

      // ---- The title shelf of each box ----
      // Every title starts at the same distance from its box's edge, just clear of the widest number, 12.
      const tx = 10 + measure(svg, "box-num", "12") + 12;
      [0, 1, 2].forEach(k => {
        LV = 1;
        const L = tileL(k), R = tileR(k);
        T(over, "box-num k" + (k + 1), L + 10, top + 37, String(i * 3 + k + 1));
        // The title and the line under it can each have a hover note ("titleTips", "dwellTips").
        // In a row with a word, the title's first letter is a little larger, since it is that letter
        // of the row's word.
        const title = r.titles[k].toUpperCase();
        const tt = T(over, "box-title", L + tx, top + 21, r.word ? title.slice(1) : title);
        if (r.word) tt.insertBefore(el("tspan", { class: "initial" }, title[0]), tt.firstChild);
        titled(tt, (r.titleTips || [])[k]);
        // The line under the title ("dwell") follows the column's house, if the column has one.
        if (COLS[k].house) {
          house(over, L + tx, top + 38, COLS[k].house);
          titled(T(over, "dwell", L + tx + 17, top + 38, r.dwell[k]), (r.dwellTips || [])[k]);
        } else {
          titled(T(over, "dwell", L + tx, top + 38, r.dwell[k]), (r.dwellTips || [])[k]);
        }
        // A tag is rounded, or square cornered for the kinds the page lists in "squareBadges". On a
        // plain sheet every tag is the same outlined pill, level with the line under the title, and a
        // second one goes above it.
        const tags = (r.badges || [])[k] || [];
        tags.forEach((bd, n) => {
          LV = 2;
          const text = caps(cfg, bd.t), w = measure(svg, "badgem", text) + (plain ? 16 : 15);
          const y = plain ? top + 37.6 - (tags.length - 1 - n) * 19 : top + 21 + n * 18;
          const g = titled(add(over, "g", { class: "badge " + (plain ? "trio" : bd.kind) + " k" + (k + 1) }), bd.tip);
          g.appendChild(el("rect", { x: R - 8 - w, y: y - (plain ? 11.6 : 10.5), width: w, height: plain ? 16 : 15, rx: (cfg.squareBadges || []).includes(bd.kind) ? RADIUS : plain ? 8 : 7.5 }));
          g.appendChild(el("text", { x: R - 8 - w + (plain ? 8 : 7.5), y }, text));
        });
      });

      // ---- People and events on the line ----
      // A person or event is a small dot, or a numbered dot ("n") when it is one of a trio. It can
      // carry a role above its name ("role", a detail unless "roleLevel" says otherwise),
      // a covenant ("cov") and a date under the line.
      (r.people || []).forEach(p => {
        LV = 2;
        const x = X(p.x), py = lineY(r, top, p.x);
        if (p.n) ndot(over, x, py, p.n, p.tip);
        else add(over, "circle", { class: "station", cx: x, cy: py, r: 3.6 });
        // A name can sit apart from its dot ("labelX"), where two events are too close in time for
        // both names, like the Ascension ten days before Pentecost.
        const lx = p.labelX != null ? X(p.labelX) : x, ly = p.labelX != null ? lineY(r, top, p.labelX) : py;
        // Where names would crowd, a name can sit one line higher ("raise"), or two ("raise: 2"),
        // with a thin line up to it from its dot, so neighbors can take different heights. A part
        // step ("raise: 1.25") works too, like Adam and Eve over "Rest".
        const lift = p.raise === true ? 1 : p.raise || 0;
        // The line starts just above the dot, which is larger when it is numbered.
        if (lift) add(over, "path", { class: "person-lead", d: `M${x} ${py - (p.n ? 8 : 4.5)} V${ly - 9.5 - 14 * lift}` });
        const nameY = ly - 12 - 14 * lift;
        // A dot can have no name, like days 1 to 5 of creation, where the number says enough.
        if (p.name) titled(T(over, "person", lx, nameY, p.name), p.tip);
        // A covenant made at an event ("cov"): its star sits right over the event's name, so it is
        // plain which event it belongs to, and the covenant's name goes above the star. A sign
        // ("covSign"), like the rainbow, goes between them, and the covenant's name moves up a line.
        if (p.cov) {
          const c = covGroup(over, p.cov, p.covTip);
          star(c, lx, nameY - 15, false);
          let cy = nameY - 23.5;
          if (p.covSign) { T(c, "cov", lx, cy, p.covSign, "middle"); cy -= 11; }
          T(c, "cov", lx, cy, p.cov, "middle");
        }
        // The date and the role share the person's hover note. A date can also sit a little apart
        // from its dot ("dateX"), where two dates are close. The role sits over the name.
        if (p.date) titled(T(base, "date", p.dateX != null ? X(p.dateX) : x, top + r.y.dates, p.date), p.tip);
        LV = p.roleLevel || 4;
        if (p.role) titled(T(over, "role", lx, ly - 25, p.role), p.tip);
      });
      // A caption is centered under its point, but moves left if it would run past its box.
      LV = 4;
      (r.captions || []).forEach(c => {
        const x = X(c.x), k = [0, 1, 2].find(n => x <= tileR(n)), w = measure(svg, "cap", c.text);
        titled(T(over, "cap", Math.min(x, tileR(k) - 8 - w / 2), top + c.dy, c.text), c.tip);
      });

      // ---- Dates and lengths of time ----
      // A date with a tick can also name its event above the line, like a person.
      // A "foretold" date is foretold in the Bible but not recorded there. Its tick is dashed and its
      // year and caption are grey italic. A caption under the line stays inside its box.
      // A foretold event is a detail (level 4). A caption under the line is a detail too.
      (r.dates || []).forEach(d => {
        LV = d.foretold ? 4 : 2;
        const x = X(d.x), ly = lineY(r, top, d.x);
        if (d.tick) add(over, "path", { class: d.foretold ? "tick foretold" : "tick", d: `M${x} ${ly - 5.5} v11` });
        if (d.label) titled(T(over, "person", d.labelX != null ? X(d.labelX) : x, ly - 12, d.label), d.tip);
        // A date at the very start of a row sits just inside the box, like the year under a mark.
        // A date can be written a little to one side of its tick ("textX"), to clear the next date.
        const dateX = d.textX != null ? X(d.textX) : d.x === 110 ? x + 3 : x;
        titled(T(base, d.foretold ? "date foretold" : "date", dateX, top + r.y.dates, d.text, d.anchor), d.tip);
        if (d.caption) {
          LV = 4;
          const k = [0, 1, 2].find(n => x <= tileR(n)), w = measure(svg, "cap", d.caption);
          titled(T(over, "cap", Math.min(x, tileR(k) - 8 - w / 2), ly + 20, d.caption), d.tip);
        }
      });
      LV = 2;
      // A length between two dates on the dates line. One on a second line ("line: 1") sits under
      // dates that already have others between them, so it measures from the dates' centers and
      // has a small tick under each. "aStart" is a date that starts at its x instead of being
      // centered on it, and "bEnd" one that ends at its x.
      (r.durs || []).forEach(d => {
        // A short span over the line itself ("rise" above it), from one event's dot to another's,
        // where the dates line below has no room, like the 40 days from the resurrection to the
        // ascension. It has a small tick at each end, like a span on a second line.
        if (d.rise != null) {
          const y = lineY(r, top, (d.a + d.b) / 2) - d.rise, x0 = X(d.a), x1 = X(d.b), ly = y - 3.5;
          span(x0, x1, y, d.text, d.tip);
          add(base, "path", { class: "durline", d: `M${x0} ${ly - 4} V${ly + 4} M${x1} ${ly - 4} V${ly + 4}` });
          return;
        }
        // A length with no dates at all ("at" left out) runs from dot to dot the same way, with a
        // tick under each, like the seven days of creation.
        if (d.line || !d.at) {
          const y = top + r.y.dates + 13 * (d.line || 0), x0 = X(d.a), x1 = X(d.b), ly = y - 3.5;
          span(x0, x1, y, d.text, d.tip);
          add(base, "path", { class: "durline", d: `M${x0} ${ly - 4} V${ly + 4} M${x1} ${ly - 4} V${ly + 4}` });
          return;
        }
        const y = top + r.y.dates;
        const left = d.aStart ? X(d.a) + 3 + measure(svg, "date", d.at) : X(d.a) + measure(svg, "date", d.at) / 2;
        // A length with no date at its end ("bt" left out) stops at "b", like the edge of a box.
        const right = X(d.b) - (d.bt ? measure(svg, "date", d.bt) / (d.bEnd ? 1 : 2) : 0);
        span(left, right, y, d.text, d.tip);
      });
      // One year that covers several events: a bracket under them, with the year in the middle.
      (r.years || []).forEach(yy => {
        const y = top + r.y.dates, x0 = X(yy.a), x1 = X(yy.b), m = (x0 + x1) / 2;
        const w = measure(svg, "date", yy.text), ly = y - 3.5;
        titled(T(base, "date", m, y, yy.text), yy.tip);
        add(base, "path", { class: "yearline", d: `M${x0} ${ly - 3.5} V${ly + 3.5} M${x0} ${ly} H${m - w / 2 - 5} M${m + w / 2 + 5} ${ly} H${x1} M${x1} ${ly - 3.5} V${ly + 3.5}` });
      });

      // ---- Places ----
      // Each place is a dashed rule under its stretch of the line, with its name in the middle
      // and a tick at each end, so it reads as a band of its own and not as part of the timeline.
      // Where a place ends at the edge of a box, its tick sits just inside the box.
      const py = top + r.y.place, ply = py + 6.5;
      const inL = x => x === 110 ? GX0 + 6 : x === 370 || x === 630 ? X(x) + GUT / 2 + 6 : X(x);
      const inR = x => x === 890 ? GX1 - 6 : x === 370 || x === 630 ? X(x) - GUT / 2 - 6 : X(x);
      const placeTicks = new Set(), placeDashes = [];
      // The dashes stop 5 short of the name, and the name has no paper-colored edge. A name that
      // nearly fills a wide place, like Israel and Judah's in row III, is set with less space
      // between its letters ("tight"), and its dashes are a short run of three at each end, well
      // clear of it, since a phone can draw the name a little wider than it measures here. A run
      // too short for one dash is left out.
      const RUN = 11.5;
      (r.places || []).forEach(pl => {
        const x0 = inL(pl.x0), x1 = inR(pl.x1), m = (x0 + x1) / 2, label = caps(cfg, pl.label);
        let cls = "place", w = measure(svg, cls, label);
        const tight = x1 - x0 > 120 && w > x1 - x0 - 50;
        if (tight) { cls = "place tight"; w = measure(svg, cls, label); }
        titled(T(base, cls, m, py + 9.5, label), pl.tip);
        const leftEnd = tight ? Math.min(x0 + 3 + RUN, m - w / 2 - 6) : m - w / 2 - 5;
        const rightStart = tight ? Math.max(x1 - 3 - RUN, m + w / 2 + 6) : m + w / 2 + 5;
        // A plain sheet has no dashes, and a tick only where the place changes inside a box, since the
        // box's frame marks the ends.
        if (plain) {
          [[pl.x0, x0], [pl.x1, x1]].forEach(([a, x]) => { if (![110, 370, 630, 890].includes(a)) placeTicks.add(x.toFixed(2)); });
          return;
        }
        if (leftEnd - (x0 + 3) >= 4) placeDashes.push(`M${x0 + 3} ${ply} H${leftEnd}`);
        if (x1 - 3 - rightStart >= 4) placeDashes.push(`M${rightStart} ${ply} H${x1 - 3}`);
        placeTicks.add(x0.toFixed(2)); placeTicks.add(x1.toFixed(2));
      });
      if (placeDashes.length) add(base, "path", { class: "placeline", d: placeDashes.join(" ") });
      add(base, "path", { class: "placetick", d: [...placeTicks].map(x => `M${x} ${ply - 3.5} v7`).join(" ") });

      // ---- The powers that rule ("empires") ----
      // A line just under the title shelf, from the first power's start to the end of the row. A
      // tick at each end shows it is a span of time, and a tick marks where each new power takes
      // over. A name can sit off center ("lx"). Under the line, either a line of rulers' names
      // ("rulers"), or the kings one by one ("kings"): a short tick down from the line where each
      // king's reign begins, with his name just after it. A king whose reign begins with his
      // power's shares its tick.
      if (r.empires) {
        LV = 4;
        const ey = top + 61, ex0 = X(r.empires.parts[0].x0), ex1 = GX1 - 4;
        const ticks = [ex0, ...r.empires.parts.slice(1).map(p => X(p.x0)), ex1];
        const kings = r.empires.kings || [];
        const kingTicks = kings.map(k => X(k.x)).filter(x => !ticks.some(t => Math.abs(t - x) < 1));
        add(base, "path", { class: "empline", d: `M${ex0} ${ey} H${ex1} ` + ticks.map(x => `M${x} ${ey - 4} v8`).join(" ") + kingTicks.map(x => ` M${x} ${ey} v5`).join("") });
        r.empires.parts.forEach(p => {
          titled(T(over, "emp", p.lx != null ? X(p.lx) : (X(p.x0) + X(p.x1)) / 2, ey + 3, p.label), p.labelTip || (p.note ? null : p.tip));
          if (p.note) titled(T(over, "emp", X(p.nx), ey + 3, p.note.toUpperCase()), p.tip);
        });
        if (r.empires.rulers) titled(T(over, "rulers", X(r.empires.rulers.x), ey + 15, r.empires.rulers.text), r.empires.rulers.tip);
        kings.forEach(k => titled(T(over, "rulers", X(k.x) + 3, ey + 15, k.name, "start"), k.tip));
      }

      // ---- Books on the story shelf ----
      // A grey bar is a book that carries the story, and a dashed outline ("side") a book set in the
      // same years.
      // Books are level 3, unless a bar says otherwise ("level").
      // On a plain sheet every book is the same grey bar. One of a single year ("pin"), or of too few
      // years for its name, is just wide enough for the name, centered on its years and kept inside
      // its box ("chipAt").
      const chipAt = (cx, w) => {
        const k = [0, 1, 2].find(n => cx <= tileR(n) + GUT / 2 || n === 2);
        const a = Math.max(tileL(k) + 5, Math.min(tileR(k) - 5 - w, cx - w / 2));
        return [a, a + w];
      };
      (r.bars || []).forEach(bar => {
        LV = bar.level || 3;
        if (plain) {
          const by = top + r.y.story + 3 + bar.lane * BAR, need = measure(svg, "chip", bar.label) + 8;
          let x0 = X(bar.pin != null ? bar.pin : bar.x0) + 2, x1 = X(bar.pin != null ? bar.pin : bar.x1) - 2;
          if (x1 - x0 < need) [x0, x1] = chipAt((x0 + x1) / 2, need);
          const g = titled(add(base, "g", { class: "book bar" }), tip(bar));
          g.appendChild(el("rect", { x: x0, y: by, width: x1 - x0, height: 16, rx: RADIUS }));
          g.appendChild(el("text", { x: (x0 + x1) / 2, y: by + 11.8 }, bar.label));
          return;
        }
        const g = titled(add(base, "g", { class: "book " + (bar.side ? "aside" : "bar") }), tip(bar));
        // A book given at one time ("pin"), like Revelation in 95 AD: a diamond at its year, like a
        // prophet's, with its name just before it.
        if (bar.pin != null) {
          const cx = X(bar.pin), cy = top + r.y.story + 3 + bar.lane * BAR + 7.5;
          g.appendChild(el("path", { class: "pin", d: `M${cx - 3.9} ${cy} L${cx} ${cy - 3.9} L${cx + 3.9} ${cy} L${cx} ${cy + 3.9} Z` }));
          g.appendChild(el("text", { x: cx - 7, y: cy + 3.5, style: "text-anchor:end" }, bar.label));
          return;
        }
        const x0 = X(bar.x0) + 2, x1 = X(bar.x1) - 2, by = top + r.y.story + 3 + bar.lane * BAR;
        // A book that reaches back over the book before it ("from") gets a dashed outline from
        // there to its own bar, lying over the other book's bar: both tell those events, like the
        // ascension at the end of the Gospels and the start of Acts.
        if (bar.from != null) g.appendChild(el("rect", { class: "lead", x: X(bar.from) + 2, y: by, width: x0 - X(bar.from) + 2, height: 15, rx: RADIUS }));
        g.appendChild(el("rect", { x: x0, y: by, width: x1 - x0, height: 15, rx: RADIUS }));
        // A bar too short for its name ("out") has the name just past its end, joined to the bar by a
        // short line, like a king's.
        if (bar.out) {
          g.appendChild(el("path", { class: "bar-lead", d: `M${x1} ${by + 7.5} H${x1 + 10}` }));
          g.appendChild(el("text", { x: x1 + 13, y: by + 11, style: "text-anchor:start" }, bar.label));
        } else g.appendChild(el("text", { x: (x0 + x1) / 2, y: by + 11 }, bar.label));
        // A note at the bar's right end, or before a point on it ("noteAt"), clear of a book that
        // reaches back over it.
        if (bar.note) g.appendChild(el("text", { class: "barnote", x: (bar.noteAt != null ? X(bar.noteAt) : x1) - 8, y: by + 10.8 }, bar.note));
      });
      // A bar that fills a whole box ("boxBars"): one text for each of the three boxes, like the
      // chapters a box covers. An empty text leaves that box without a bar.
      LV = 3;
      (r.boxBars || []).forEach((text, k) => {
        if (!text) return;
        const g = add(base, "g", { class: "book bar" });
        const x0 = tileL(k) + 6, x1 = tileR(k) - 6, by = top + r.y.story + 3;
        g.appendChild(el("rect", { x: x0, y: by, width: x1 - x0, height: 15, rx: RADIUS }));
        g.appendChild(el("text", { x: (x0 + x1) / 2, y: by + 11 }, text));
      });
      // ---- Kings ("kings") ----
      // A shelf of its own between the story books and the prophets, from "y.kings" in the row's
      // heights. Each king is his name, in the middle of his reign ("x0" to "x1"), or a little to one
      // side ("dx") where his reign is shorter than his name. Kings are details (level 4).
      if (r.kings) {
        LV = 4;
        const ky = top + r.y.kings + 2;
        r.kings.forEach(k => {
          // The name alone, centered on his reign, with a check before a good king.
          const check = k.good ? 10.5 : 0, w = check + measure(svg, "king", k.name), nx = (X(k.x0) + X(k.x1)) / 2 - w / 2 + (k.dx || 0);
          if (k.good) add(over, "path", { class: "good-check", d: `M${nx} ${ky + 6} l2.3 2.6 l4.4 -5.8` });
          titled(T(over, "king", nx + check, ky + 9.8, k.name, "start"), k.tip);
        });
      }
      // When the letters were written ("written"): a thin line under the story books with a mark for
      // each group of letters, labeled "letters" at its start.
      if (r.written) {
        const wy = top + r.y.story + 3 + BAR + 8;
        add(base, "path", { class: "wline", d: `M${X(r.written[0].x)} ${wy} H${X(r.written[r.written.length - 1].x)}` });
        titled(T(base, "bnote", X(r.written[0].x) - 12, wy + 3.5, "letters"), r.writtenTip);
        r.written.forEach(wm => wmark(base, X(wm.x), wy, wm));
      }

      // ---- Prophets ("spans") ----
      LV = 3;
      // A prophet's book is the same grey bar as any other book. With years ("at", "to") it
      // is as long as they are; with one year ("pin") it is as wide as the name, at that year.
      (r.spans || []).forEach(grp => {
        const sy = laneTop(grp.lane), it = grp.items[0], need = measure(svg, "chip", it.label) + 8;
        let x0, x1;
        if (grp.to != null) { x0 = X(grp.at) + 1; x1 = X(grp.to) - 1; if (x1 - x0 < need) x1 = x0 + need; }
        else [x0, x1] = grp.side === "left" ? chipAt(X(grp.pin) - need / 2 + 4, need) : grp.side === "right" ? chipAt(X(grp.pin) + need / 2 - 2, need) : chipAt(X(grp.pin), need);
        const g = titled(add(base, "g", { class: "book bar" }), it.when ? it.label + ". " + it.when : "");
        g.appendChild(el("rect", { x: x0, y: sy, width: x1 - x0, height: 14, rx: RADIUS }));
        g.appendChild(el("text", { x: (x0 + x1) / 2, y: sy + 10.9 }, it.label));
      });

      // ---- Lists on the bottom shelf ----
      // When each box's shelf holds something different, the box names it with a heading that
      // sits on the shelf's hairline ("heads"), instead of one label in the margin. "ruleHead"
      // names the second shelf, on its own hairline: one name, or a list with one per box.
      // A box's list is a detail (level 4) unless the row gives its box another level ("listLevels"),
      // like 3 for a list of books.
      const listLevel = k => (r.listLevels || [])[k] || 4;
      // On a plain sheet a heading has its column's color, since no line sets it apart.
      const legend = k => plain ? "legend k" + (k + 1) : "legend";
      (r.heads || []).forEach((text, k) => { LV = listLevel(k); if (text) T(base, legend(k), tileL(k) + 10, top + r.y.writ + 2.7, text.toUpperCase(), "start"); });
      [0, 1, 2].forEach(k => {
        const text = Array.isArray(r.ruleHead) ? r.ruleHead[k] : (ruleAt(k) != null ? r.ruleHead : null);
        if (text && ruleAt(k) != null) { LV = listLevel(k); T(base, legend(k), tileL(k) + 10, ruleY(k) + 2.7, text.toUpperCase(), "start"); }
      });
      (r.lists || []).forEach((box, k) => {
        LV = listLevel(k);
        const bx = tileL(k);
        const marked = box.some(line => line.mark || line.dot != null);
        // A list in order of time ("dot" on its lines) runs down a thin line in the column's
        // color, with a dot for each group. A numbered dot is the same number as on the line above,
        // like the letters Paul wrote on his three journeys.
        const dots = box.map((line, n) => ({ dot: line.dot, y: listY(n, k) - 3.8, tip: line.noteTip || (line.books && line.books[0] ? tip(line.books[0]) : "") })).filter(d => d.dot != null);
        if (dots.length) {
          add(base, "path", { class: "listline k" + (k + 1), d: `M${bx + 17} ${dots[0].y} V${dots[dots.length - 1].y}` });
          dots.forEach(d => {
            if (!d.dot) { titled(add(base, "circle", { class: "station", cx: bx + 17, cy: d.y, r: 3.2 }), d.tip); return; }
            const g = titled(add(base, "g", { class: "ndot" }), d.tip);
            g.appendChild(el("circle", { cx: bx + 17, cy: d.y, r: 5.7 }));
            g.appendChild(el("text", { x: bx + 17, y: d.y + 3.8 }, String(d.dot)));
          });
        }
        box.forEach((line, n) => {
          // A line can sit a little lower than its place ("drop"), to clear marks on the line above.
          const y = listY(n, k) + (line.drop || 0);
          // A line in columns: each cell starts with a bold number ("n") or an italic word ("lead"),
          // then its words, at its own offset. A cell can end with a reference ("ref"), set like a
          // note and ending at "refEnd" (measured like "at"), or at the box's right edge.
          if (line.cols) {
            // The cell's hover note ("tip") goes on its number or word, its words and its reference.
            line.cols.forEach(c => {
              const cx = bx + 10 + c.at;
              titled(c.lead ? T(base, "lead", cx, y, c.lead) : T(base, "dnum", cx, y, c.n), c.tip);
              const tx = c.lead ? cx + measure(svg, "lead", c.lead) + 4 : cx + 9;
              titled(T(base, "bname", tx, y, c.text), c.tip);
              if (c.ref) titled(T(base, "bnote", c.refEnd != null ? bx + 10 + c.refEnd : tileR(k) - 8, y, c.ref), c.tip);
            });
            return;
          }
          // A line of book boxes, each as wide as its name.
          if (line.chips) {
            let cx = bx + 10;
            line.books.forEach(item => {
              const w = measure(svg, "chip", item.label) + 10;
              const g = titled(add(base, "g", { class: "book bar" }), tip(item));
              g.appendChild(el("rect", { x: cx, y: y - 11.3, width: w, height: 15, rx: RADIUS }));
              g.appendChild(el("text", { x: cx + w / 2, y }, item.label));
              cx += w + 5;
            });
            return;
          }
          // A line of names, with commas, and a note at the right. A round mark ("mark") starts a
          // line, and a square mark ("mk") can sit before any name.
          // The note's hover note is the line's own ("noteTip"), or else its first name's. A mark
          // shares the hover note of what it marks.
          const lineTip = line.noteTip || (line.books[0] && tip(line.books[0]));
          if (line.mark) wmark(base, bx + 15, y - 3.4, { t: line.mark, paul: true, tip: lineTip });
          let x = bx + (dots.length ? 28 : marked ? 27 : 10);
          line.books.forEach((item, j) => {
            if (item.mk) { wmark(base, x + 7, y - 3.4, { t: item.mk, tip: tip(item) }); x += 18; }
            const text = item.label + ((j === line.books.length - 1 && !line.cont) ? "" : ",");
            titled(T(base, "bname", x, y, text), tip(item));
            x += measure(svg, "bname", text) + 5;
          });
          if (line.note) titled(T(base, "bnote", tileR(k) - 8, y, line.note), lineTip);
        });
      });

      // ---- Anything only this page draws ----
      // A page can draw its own parts of a row with "rowExtra". It is called here, after the shelves
      // and before the big marks, with the row, its layers and the drawing helpers. The header at
      // the top of this file lists them.
      // What it draws is level 3 unless it says otherwise with level(n).
      LV = 3;
      if (cfg.rowExtra) cfg.rowExtra({ svg, r, i, top, h, l, mid, base, route, over, add, T, el, titled,
        measure: (cls, label) => measure(svg, cls, label), X, tileL, tileR, lineY: x => lineY(r, top, x), listY, laneTop, GX0, GX1, PX,
        level: n => { LV = n; } });

      // ---- The big marks go on top. A number inside one is its place in a trio. ----
      // Every name starts just right of its dot. A mark between two boxes sits in the gap, so its
      // name falls inside the box on the right. A covenant made there follows the name on the same
      // line. "lift" raises a name (or lowers it, when negative) and "dx" moves it further right,
      // for a name that would otherwise run into a line or the labels in its box. A row's names
      // sit 32 above the line, or 18 in a row with an arrow, unless the row sets "nameRise".
      const rise = r.nameRise != null ? r.nameRise : r.arrow ? 18 : 32;
      // A big mark and its name are the outline (level 1). Its number, date and covenant are the story (level 2).
      (r.marks || []).forEach(m => {
        LV = 1;
        const edge = m.x === 110, x = X(m.x), my = edge ? h : mid;
        // On screen a ring in the line's color spreads from the dot as the line reaches it
        // (sheet.css). It is never seen in print.
        add(over, "circle", { class: "ripple", cx: x, cy: my, r: 9, style: "stroke:" + routeStroke });
        // The mark's hover note ("tip") goes on its dot, its name, its number and its date.
        add(over, "circle", { class: "mark-halo", cx: x, cy: my, r: 11 });
        titled(add(over, "circle", { class: "mark", cx: x, cy: my, r: 8.6 }), m.tip);
        const nameX = x + (m.dx || 13), nameY = h - rise - (m.lift || 0);
        // A name in the box beside a dot in the gap is tied to its dot by a thin leader:
        // left from the start of the name to the gap, then down to just above the dot.
        if (!edge) {
          const ly = nameY - 7, rr = 4;
          add(over, "path", { class: "leader", d: `M${nameX - 4} ${ly} H${x + rr} Q${x} ${ly} ${x} ${ly + rr} V${my - 12.5}` });
        }
        titled(T(over, "mark-name", nameX, nameY, m.name, "start"), m.tip);
        LV = 2;
        if (m.n) titled(T(over, "mark-num", x, my + 3.8, String(m.n)), m.tip);
        if (m.date) titled(T(base, "date", edge ? x + 3 : x, top + r.y.dates, m.date, edge ? "start" : null), m.tip);
        // A covenant can sit higher than the name ("covLift"), clear of what runs under it.
        if (m.cov) covenant(over, nameX + measure(svg, "mark-name", m.name) + 10, nameY - (m.covLift || 0), m.cov, m.covOpen, m.covTip);
      });

      // ---- Small marks after a name: finds outside the Bible, and pictures of Jesus ----
      // A small mark right after a name in the row. A spade ("finds") marks something found
      // outside the Bible that names that person or event, like the Black Obelisk after Jehu. A
      // cross ("pictures") marks a person, event or thing the New Testament says points ahead to
      // Jesus, like the Passover lamb: what theologians call a type, and Paul a shadow (Colossians
      // 2:17). Prophecies, spoken promises like the Immanuel sign, are drawn on the sheet itself. "at" is the name's words as they stand in the row; these are drawn
      // last, so every name is in place. A mark can go before the name ("before") and be nudged
      // ("dx", "dy"). Its note says what it is ("name", "tip"). A name with two marks gets them
      // side by side. "count" is how many finds or pictures one mark stands for. They are
      // details (level 4).
      const ownWords = t => [...t.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join("").trim();
      const marked = new Map();
      MARKS.forEach(([kind, draw]) => (r[kind] || []).forEach(f => {
        LV = 4;
        const label = [...rowG.querySelectorAll("text")].find(t => ownWords(t) === f.at);
        if (!label) { console.warn("twelve: no name for a mark", kind, f.at); return; }
        const b = label.getBBox(), side = (f.before ? "b" : "a") + f.at, n = marked.get(side) || 0;
        marked.set(side, n + 1);
        const shift = 10 * n * (f.before ? -1 : 1);
        draw(over, (f.before ? b.x - 6 : b.x + b.width + 6) + shift + (f.dx || 0), b.y + b.height / 2 + (f.dy || 0), f.name, f.tip);
      }));
    });
    // The key to the marks, at the foot of the sheet on the left, for each kind the page has.
    // A covenant's star and a good king's check are drawn on the sheet itself, not after a name,
    // and they are in the key too when the sheet draws them.
    const markCount = kind => rows.reduce((n, r) => n + (r[kind] || []).reduce((m, f) => m + (f.count || 1), 0), 0);
    const SHOWN = [
      [".covstar", (g, cx, cy) => star(g, cx + 1, cy), "Covenant", "A star marks a covenant, a solemn promise God makes and keeps: with Noah, Abraham, Moses and David, and the new covenant in Jesus. A hollow star is the new covenant while it is still a promise (Jeremiah 31:31)."],
      [".good-check", (g, cx, cy) => add(g, "path", { class: "good-check", d: `M${cx - 3} ${cy + 0.3} l2.3 2.6 l4.4 -5.8` }), "Good king", "A check marks a good king of Judah, one who does what is right in the eyes of the LORD, like Asa, Hezekiah and Josiah. Judah has 8 good kings among its 20 rulers, and Israel has none."]
    ];
    const keyed = [...MARKS.filter(([kind]) => markCount(kind)), ...SHOWN.filter(([sel]) => svg.querySelector(sel))];
    if (keyed.length) {
      const fy = rowTop(rows.length) - GAP + FOOT - 3.5, key = add(svg.querySelector("g.mast") || svg, "g", { class: "find-key sheet-only" });
      // The key starts at the boxes' left edge, as the terms of use on the right end at their
      // right edge, so the foot line is as wide as the boxes above it.
      let kx = GX0;
      // The words are set in capitals, unless the sheet is plain, and the note's heading keeps them
      // as written ("data-name").
      keyed.forEach(([kind, draw, name, note]) => {
        const text = caps(cfg, name);
        draw(key, kx + 3, fy - 3.4);
        titled(T(key, "mast-meta", kx + 11, fy, text, "start"), note).setAttribute("data-name", name);
        kx += 11 + measure(svg, "mast-meta", text) + 20;
      });
    }

    // ---- On screen the line draws itself in, from its beginning to its end ----
    // One piece starts when the piece before it ends: the first row's line, its turn and its return,
    // then the next row's line, and so on to the arrow at the end. The line moves at one speed, so
    // the whole of it takes DRAW seconds. The return moves RETURN_PACE times as fast, since it
    // carries no events. A branch starts with its row's line. The narrowing turn and the arrows on
    // the return are not strokes, so each appears when the line reaches it. sheet.css reads each
    // piece's start ("--d") and how long it takes ("--t"). The user found 3 seconds too quick to
    // take in, so it takes 6, with most of the time on the rows, where the boxes fill in, and the
    // returns quicker (about a second for each row, half a second for each return).
    const DRAW = 6, START = 0.2, RETURN_PACE = 2.5;
    const length = p => { try { return p.getTotalLength(); } catch (e) { return W; } };
    const total = pieces.reduce((sum, p) => sum + length(p.route) + (p.link ? length(p.link) / RETURN_PACE : 0), 0);
    const speed = total / DRAW;
    const time = (node, d, t) => { node.style.setProperty("--d", d.toFixed(3) + "s"); if (t != null) node.style.setProperty("--t", t.toFixed(3) + "s"); };
    let at = START;
    pieces.forEach(p => {
      const lineTime = length(p.route) / speed;
      p.at = at;
      p.time = lineTime;
      time(p.route, at, lineTime);
      p.branches.forEach(b => time(b, at, length(b) / speed));
      at += lineTime;
      if (!p.link) return;
      const linkSpeed = speed * RETURN_PACE;
      time(p.taper, at);
      time(p.link, at, length(p.link) / linkSpeed);
      if (p.tail) time(p.tail, at + (length(p.link) - length(p.tail)) / linkSpeed, length(p.tail) / linkSpeed);
      p.chevs.forEach((c, k) => time(c, at + p.chevAt[k] / linkSpeed));
      at += length(p.link) / linkSpeed;
    });

    // ---- ...and the sheet builds up behind the line ----
    // Each part is given the moment the line reaches it ("--a"), worked out from where it sits
    // across its row, and a movement (a class starting "a-", in sheet.css):
    //   a-trace  a box's frame and its rules draw themselves just before the line comes in;
    //   a-rise   the box's heading, and the words of events, rise into place;
    //   a-pop    a dot, a numbered mark or a star pops out as the line passes it;
    //   a-name   a big name (Creation, Abraham) rises a little larger, with its ring ("ripple");
    //   a-grow   a bar or a line under the timeline (a book, a place, a power) grows from its start;
    //   a-wake   everything else under the line fades in a moment after it passes;
    //   a-side   the row's name and labels in the left margin, as its line starts.
    // The page sets "drawn" once all of it has finished (draw()), so a later change of level or
    // sheet shows at once. Print, saved images, posters and the picture for a shared link always
    // show the finished sheet.
    svg.classList.add("timed");
    const boxOf = x => x <= tileR(0) + GUT / 2 ? 0 : x <= tileR(1) + GUT / 2 ? 1 : 2;
    const set = (node, cls, t) => { node.classList.add(cls); node.style.setProperty("--a", Math.max(0, t).toFixed(3) + "s"); };
    // A good king's check mark comes in with his name, and a letter's numbered mark with the
    // letters beside it (a-wake), not before them.
    const POP = ".mark, .mark-halo, .mark-num, .station, .ndot, .covstar, .find, .pic, .arrow, .tick, .branch-end";
    const RISE = ".person, .role, .cap, .cov, .covenant, .note, .side, .emp, .end-note, .person-lead, .leader, .rulers";
    const HEADING = ".tilebar, .box-num, .box-title, .dwell, .house, .strike, .badge";
    svg.querySelectorAll(":scope > g.row").forEach((rowG, i) => {
      const p = pieces[i];
      const when = x => p.at + Math.min(1, Math.max(0, (x - GX0) / (p.endX - GX0))) * p.time;
      rowG.querySelectorAll(":scope > g > *").forEach(it => {
        if (it.matches(".route, .branch, .link, .taper, .chev")) return;
        const b = it.getBBox(), cx = b.x + b.width / 2, enter = when(tileL(boxOf(cx)));
        if (cx < GX0 - 4) set(it, "a-side", p.at - 0.1);
        else if (it.matches(".gap")) set(it, "a-rise", p.at + p.time + 0.2);
        else if (it.matches(".tile, .hair, .head-rule")) set(it, "a-trace", enter - 0.4);
        else if (it.matches(".head-band")) set(it, "a-wake", enter - 0.3);
        else if (it.matches(HEADING)) set(it, "a-rise", enter - 0.15);
        else if (it.matches(".ripple")) set(it, "a-ripple", when(cx));
        else if (it.matches(".mark-name, .end-name")) set(it, "a-name", when(b.x));
        else if (it.matches(POP)) set(it, "a-pop", when(cx));
        else if (it.matches(RISE)) set(it, "a-rise", when(cx) + 0.08);
        else if (it.tagName !== "text" && b.width > 40) set(it, "a-grow", when(b.x) + 0.15);
        else set(it, "a-wake", when(cx) + 0.3);
      });
    });
    // The masthead's words rise first, then the column heads one by one.
    svg.querySelectorAll(":scope > g.mast > g > *, :scope > g.mast > :not(g)").forEach(it => {
      const b = it.getBBox();
      if (it.matches(".col-word, .col-sub, .house, .strike")) set(it, "a-rise", 0.1 + boxOf(b.x) * 0.12);
      else set(it, b.width > 200 && it.tagName === "path" ? "a-grow" : "a-rise", 0);
    });
    return at;
  }

  // ---------------------------------------------------------------
  // Drawing a roster sheet (layout: "roster")
  //
  // Twelve people or tribes, one to a box, with no line running through the boxes. The rows and
  // columns follow an order the Bible itself gives. The masthead, the column heads, the boxes and
  // the left margin are the same as on the timeline sheets.
  //
  // config, besides the usual
  //   fields     the names of the facts every box gives, in order, like ["Mother", "Census"]
  //   keyLabel   the name of the verse or phrase at the foot of each box, like "Jacob"
  //   pitch      the space between facts, 22 unless set
  //   roomy      true sets the words larger, for a sheet with few words to a box that is read in a
  //              hard moment, like Help in trouble: each reference goes under its answer, and the
  //              key verse takes the whole width of the box under its name
  //   height     the sheet's height, if it should be taller than its boxes need, so its shape
  //              matches the timeline sheets on letter paper and on a wall of posters. The extra
  //              height in each box goes between the facts, which also leaves more room to write
  //              on the blank sheet, and around the facts and the key.
  // a row
  //   name, range   as on the timeline sheets, in the left margin
  //   gap        an optional line set in the gap below the row
  //   boxes      one per column:
  //     name     the big name
  //     sub      a short italic line under it; "subNone" sets it in grey, for "no other name given"
  //     tip      a hover note for the name
  //     tags     tags at the right of the italic line, { t, kind, tip }, like the other sheets' tags
  //     facts    one per field, in order: { text, ref, tip }; "none" sets the text in grey italic,
  //              for what the Bible does not say
  //     key      { lines: one or two lines, ref, tip }
  // Every box prints the names of its fields, so the blank sheet shows what goes where, and a
  // short rule under each answer shows where to write it. Each row is as tall as its boxes need.
  // ---------------------------------------------------------------
  function renderRoster(svg, cfg) {
    const rows = cfg.rows, PITCH = cfg.pitch || 22;
    const group = (cls, parent) => (parent || svg).appendChild(el("g", { class: cls }));
    // Levels, as on the timeline sheets: 1 is each box's name, 2 the italic line and tags under it,
    // 3 the facts, and 4 the verse at the foot of the box.
    let LV = 1;
    const layer = (cls, parent) => { const g = group(cls, parent); g.setAttribute("data-layer", ""); return g; };
    const add = (g, tag, attrs, text) => {
      const e = g.appendChild(el(tag, attrs, text));
      if (g.hasAttribute("data-layer")) e.setAttribute("data-lv", LV);
      return e;
    };
    const T = (g, cls, x, y, text, anchor) => {
      const attrs = { class: cls, x, y };
      if (anchor) attrs.style = "text-anchor:" + anchor;
      return add(g, "text", attrs, text);
    };
    const titled = (node, text) => { if (text) node.appendChild(el("title", {}, text)); return node; };

    // Heights inside a box, measured down from its top: the name's shelf, the facts, then the key.
    // "extra" is what each box adds to reach the sheet's height, if it asks for one. It is shared
    // in equal parts ("part"): one for each gap between facts, and two more spread above the facts
    // (0.6), above the key's rule (0.5), under it (0.4) and at the foot (0.5). A box with more facts
    // puts more of its extra between them.
    // A roomy sheet ("roomy") sets each reference on its own line under its answer (REFLINE), and
    // the key's words under the key's name (KEYTOP), so both can use the whole width of the box.
    const roomy = !!cfg.roomy, n = cfg.fields.length, FOOT = footOf(cfg);
    if (roomy) svg.classList.add("roomy");
    const SHELF = roomy ? 64 : 60, KEYLINE = roomy ? 18 : 15, REFLINE = roomy ? 14 : 0, KEYTOP = roomy ? 21 : 0;
    const factPitch = PITCH + REFLINE, keyH = roomy ? KEYTOP + KEYLINE + 14 : 2 * KEYLINE + 12;
    const natural = TOPG + rows.length * (SHELF + 20 + (n - 1) * factPitch + REFLINE + 14 + 18 + keyH) + (rows.length - 1) * GAP + FOOT;
    const extra = cfg.height ? Math.max(0, (cfg.height - natural) / rows.length) : 0;
    const part = extra / (n - 1 + 2);
    const pitch = factPitch + part;
    const FACT0 = SHELF + 20 + part * 0.6;
    const keyRule = FACT0 + (n - 1) * pitch + REFLINE + 14 + part * 0.5;
    const KEY0 = keyRule + 18 + part * 0.4;
    const boxH = KEY0 + keyH + part * 0.5;
    rows.forEach(r => { r.rh = boxH; });
    const rowTop = i => TOPG + rows.slice(0, i).reduce((sum, r) => sum + r.rh + GAP, 0);
    svg.setAttribute("viewBox", `${VX} 0 1000 ${rowTop(rows.length) - GAP + FOOT}`);

    masthead(svg, cfg, layer("mast"), add, T, null);

    // The answers start just clear of the widest field name, the same in every box.
    const tx = 10 + measure(svg, "box-num", "12") + 12;
    const fx = 10 + Math.max(...[...cfg.fields, cfg.keyLabel].map(f => measure(svg, "field", f.toUpperCase()))) + 12;

    rows.forEach((r, i) => {
      const top = rowTop(i);
      const rowG = group("row");
      rowG.style.setProperty("--i", i);
      const base = layer("layer-base", rowG), over = layer("layer-over", rowG);

      // ---- The left margin: the row, and what it shares, as on the timeline sheets ----
      LV = 1;
      T(base, "row-num", PX, top + 43, ROMAN[i]);
      const plain = r.name.replace("|", " ");
      const nameLines = r.name.includes("|") ? r.name.split("|")
        : measure(svg, "row-name", plain) > GX0 - 9 - PX
          ? [plain.slice(0, plain.lastIndexOf(" ")), plain.slice(plain.lastIndexOf(" ") + 1)] : [plain];
      nameLines.forEach((part, n) => T(base, "row-name", PX, top + 65 + n * 17, part));
      const below = top + 65 + (nameLines.length - 1) * 17;
      (r.range || []).forEach((line, n) => T(base, n ? "row-sub" : "row-range", PX, below + 19 + n * 12.5, line));
      if (r.gap && i < rows.length - 1) { LV = 4; T(base, "gap", GX0 + W / 2, top + r.rh + GAP / 2 + 4.3, r.gap); }

      r.boxes.forEach((box, k) => {
        LV = 1;
        const L = tileL(k), R = tileR(k);
        add(base, "rect", { class: "tile", x: L, y: top, width: R - L, height: r.rh });
        add(base, "rect", { class: "tilebar k" + (k + 1), x: L, y: top, width: R - L, height: 3 });
        add(base, "path", { class: "hair", d: [SHELF, keyRule].map(dy => `M${L + 0.5} ${top + dy} H${R - 0.5}`).join(" ") });

        // ---- The name's shelf: box number, the big name, and the italic line with its tags ----
        T(over, "box-num k" + (k + 1), L + 10, top + 37, String(i * 3 + k + 1));
        titled(T(over, "roster-name", L + tx, top + (roomy ? 35 : 33), box.name), box.tip);
        LV = 2;
        let tagsLeft = R - 8;
        (box.tags || []).forEach(bd => {
          const text = bd.t.toUpperCase(), w = measure(svg, "badgem", text) + 15, y = top + 50;
          tagsLeft -= w;
          const g = titled(add(over, "g", { class: "badge " + bd.kind + " k" + (k + 1) }), bd.tip);
          g.appendChild(el("rect", { x: tagsLeft, y: y - 10.5, width: w, height: 15, rx: 7.5 }));
          g.appendChild(el("text", { x: tagsLeft + 7.5, y }, text));
          tagsLeft -= 6;
        });
        if (box.sub) titled(T(over, box.subNone ? "roster-sub none" : "roster-sub", L + tx, top + (roomy ? 53 : 50), box.sub), box.subTip);

        // ---- The facts: a field name, the answer, and its reference at the right ----
        LV = 3;
        cfg.fields.forEach((field, n) => {
          const y = top + FACT0 + n * pitch, fact = box.facts[n] || { text: "", none: true };
          T(base, "field", L + 10, y, field.toUpperCase());
          titled(T(over, fact.none ? "fact none" : "fact", L + fx, y, fact.text), fact.tip);
          if (fact.ref && roomy) T(over, "bnote", L + fx, y + REFLINE, fact.ref, "start");
          else if (fact.ref) T(over, "bnote", R - 8, y, fact.ref);
          // On the blank sheet each answer gets a full-width line to write on.
          add(base, "path", { class: "blankonly", d: `M${L + fx} ${y + 3} H${R - 8}` });
        });

        // ---- The key verse or phrase, with its reference under it at the right ----
        LV = 4;
        const keyX = L + (roomy ? 10 : fx);
        T(base, "field", L + 10, top + KEY0, cfg.keyLabel.toUpperCase());
        box.key.lines.forEach((line, n) => titled(T(over, "keyline", keyX, top + KEY0 + KEYTOP + n * KEYLINE, line), box.key.tip));
        if (box.key.ref) T(over, "bnote", R - 8, top + KEY0 + (roomy ? 0 : 2 * KEYLINE), box.key.ref);
        [0, 1].forEach(n => add(base, "path", { class: "blankonly", d: `M${keyX} ${top + KEY0 + KEYTOP + n * KEYLINE + 3} H${R - 8}` }));
      });
    });
  }

  // ---------------------------------------------------------------
  // Places to write, on the blank sheet
  //
  // Every word the blank sheet leaves out gets a place to write it ("slot"): a patch of paper the
  // size of the word, which clears any line under it, with a dotted line along its foot. A word
  // inside a shape that already shows where it goes (a book, a tag, a numbered dot, a mark) needs
  // none, nor does a roster answer, which has a full line to write on, nor a word the blank sheet
  // keeps, like a box number. A slot sits just before its word and carries its word's level, so it
  // shows and hides with it, and it hides when its word is kept filled in.
  // ---------------------------------------------------------------
  // A page with five levels ("levels", the Bible) starts at level 0, a simpler outline to learn
  // first: the frame, the line, the column heads, the rows' words and the boxes' titles. The rest
  // of level 1 stays there as the turning points: the big names, the rows' years and what lies
  // between the rows. The line under each box's title, with its small house, goes on to level 2,
  // the story, so the turning points are not crowded.
  const OUTLINE = ".tile, .head-band, .head-rule, .tilebar, .hair, .box-num, .box-title, .row-word, .row-num, " +
    ".testament, .testament-line, .route, .branch, .branch-end, .link, .taper, .chev, .arrow";
  function fiveLevels(svg) {
    svg.querySelectorAll('[data-lv="1"]').forEach(e => {
      if (e.closest(".mast") || e.matches(OUTLINE)) e.dataset.lv = "0";
      else if (e.matches(".dwell, .house, .strike")) e.dataset.lv = "2";
    });
  }

  function slots(svg) {
    const SHAPES = ".book, .badge, .ndot, .wmark, .lmark";
    const banded = !!svg.querySelector(".head-band");
    svg.querySelectorAll("text").forEach(t => {
      if (getComputedStyle(t).visibility !== "hidden" || t.closest(SHAPES)) return;
      if (["mark-num", "fact", "keyline", "halo", "deck"].some(c => t.classList.contains(c)) || !t.textContent.trim()) return;
      const bb = t.getBBox();
      if (!bb.width) return;
      const g = el("g", { class: "slot" });
      if (t.hasAttribute("data-lv")) g.setAttribute("data-lv", t.getAttribute("data-lv"));
      // A slot comes in on screen with the word it stands for (render, "--a").
      [...t.classList].filter(c => c.startsWith("a-")).forEach(c => g.classList.add(c));
      if (t.style.getPropertyValue("--a")) g.style.setProperty("--a", t.style.getPropertyValue("--a"));
      // On a sheet with header bands ("headBand"), a patch of paper would show on the band, and a
      // box's title and the line under it have no line behind them to clear, so they get only the
      // dotted line. A big name's box has empty room above its capitals, which would break the
      // rule under the box's heading, so its patch starts lower.
      const lift = banded && t.matches(".mark-name, .end-name") ? bb.height * 0.2 : 0;
      // A word set large has deep room under its letters, so its line sits just under its
      // baseline, clear of the words or the box under it. The lines of a column's word and of
      // the words after it are then level too. These words have nothing behind them to clear,
      // and a patch would cover the line of the word above, so they get only the dotted line.
      const plain = t.matches(".row-word, .row-name, .col-word, .col-sub, .roster-name, .roster-sub");
      const foot = plain ? +t.getAttribute("y") + 3 : bb.y + bb.height - 1;
      if (!plain && !(banded && t.matches(".box-title, .dwell"))) g.appendChild(el("rect", { x: bb.x - 1.5, y: bb.y + 1 + lift, width: bb.width + 3, height: foot - bb.y - lift }));
      g.appendChild(el("path", { d: `M${bb.x} ${foot} H${bb.x + bb.width}` }));
      t.before(g);
    });
  }

  // ---------------------------------------------------------------
  // Drawing a page
  // ---------------------------------------------------------------
  // The sheets are drawn only once the site's fonts have loaded, because every word is measured
  // as it is placed. A font that cannot load (a page opened from disk, or no connection) is given
  // up after three seconds, and the sheet is drawn with the next font in its list.
  const FACES = ['500 46px "Bodoni Moda"', 'italic 500 46px "Bodoni Moda"', '400 11px "Newsreader"',
    'italic 400 11px "Newsreader"', '500 10px "Barlow Semi Condensed"', '600 10px "Barlow Semi Condensed"',
    '700 10px "Barlow Semi Condensed"'];
  const fontsReady = () => !document.fonts ? Promise.resolve() :
    Promise.race([Promise.all(FACES.map(f => document.fonts.load(f))), new Promise(done => setTimeout(done, 3000))]).catch(() => {});

  function draw(cfg) {
    // The sheet's own paper colors (sheet.css) are chosen by its path.
    document.documentElement.dataset.sheet = cfg.path || "";
    const [filled, blank] = shell(cfg);
    // Both sheets are drawn once, while both are on the page, because text can only be measured
    // while it is shown. Until then they are hidden ("drawing" in sheet.css), not removed, so
    // they can be measured. The blank sheet loses its hover notes so they cannot give the words
    // away. A roster sheet ("layout": "roster") has its own drawing, with no line through the boxes.
    const paint = cfg.layout === "roster" ? renderRoster : render;
    document.documentElement.classList.add("drawing");
    fontsReady().then(() => {
      const end = paint(filled, cfg);
      paint(blank, cfg);
      // On screen the sheet draws itself in (render). Once all of that has finished, "drawn"
      // turns the movements off (sheet.css), so a later change of level or sheet shows at once.
      // A film (?film) keeps them, because it sets their time itself.
      const root = document.documentElement;
      let done;
      const settle = () => {
        clearTimeout(done);
        done = setTimeout(() => { if (!root.classList.contains("film")) root.classList.add("drawn"); }, ((end || 1.5) + 1.4) * 1000);
      };
      settle();
      // Hurry: a tap, a click or a zoom on the sheet, or Full screen or Find, while the sheet is
      // still drawing itself in plays the rest of the drawing in under half a second. At the same
      // moment a burst of soft light spreads out from where the sheet was touched and fades as the
      // drawing finishes ("sheet-glow" in sheet.css), so the sheet seems to come into being all at
      // once. A visitor who has seen the sheet before need not wait for it. Each drawing can be
      // hurried once; Replay draws it again, and that can be hurried too.
      const FAST = 450;
      let hurried = false;
      const hurry = point => {
        if (hurried || ["drawn", "film", "card", "posterview"].some(c => root.classList.contains(c))) return false;
        hurried = true;
        document.getAnimations().forEach(a => {
          const target = a.effect && a.effect.target;
          if (!target || !target.closest || !target.closest(".canvas")) return;
          const left = a.effect.getComputedTiming().endTime - (a.currentTime || 0);
          if (left > FAST) a.playbackRate = left / FAST;
        });
        document.querySelectorAll(".canvas").forEach(c => {
          const glow = c.appendChild(document.createElement("div"));
          glow.className = "sheet-glow";
          // From the touch, as a share of the frame; from the middle for a zoom or a button.
          const b = c.getBoundingClientRect();
          if (point && b.width && b.height) {
            glow.style.setProperty("--gx", ((point.clientX - b.left) / b.width * 100).toFixed(1) + "%");
            glow.style.setProperty("--gy", ((point.clientY - b.top) / b.height * 100).toFixed(1) + "%");
          }
          glow.addEventListener("animationend", () => glow.remove());
          setTimeout(() => glow.remove(), 2000);
        });
        setTimeout(() => { clearTimeout(done); root.classList.add("drawn"); }, FAST);
        return true;
      };
      // A tap or click on the sheet that hurries the drawing does only that: the visitor may not
      // have seen what was under it, so it opens no note and fills in no blank. The sheet notes
      // when it was hurried ("data-hurried"), and site.js leaves that tap or click alone. A tap on
      // the page that opens full screen still opens it.
      document.addEventListener("pointerdown", e => {
        if (!e.target.closest || !e.target.closest(".canvas, .fullbtn, .findbtn, .explore-find")) return;
        const canvas = e.target.closest(".canvas");
        if (hurry(canvas ? e : null) && canvas) canvas.dataset.hurried = String(Date.now());
      }, true);
      document.addEventListener("wheel", e => {
        if ((e.ctrlKey || e.metaKey || root.classList.contains("explore")) && e.target.closest && e.target.closest(".canvas")) hurry();
      }, { capture: true, passive: true });
      // Replay: "drawn" goes on, which stops every movement, and straight off again once the page
      // has taken that in, which starts them all again from the beginning.
      const replay = document.querySelector(".replay");
      if (replay) replay.addEventListener("click", () => {
        // Counted in the site's visitor reports (site.js).
        if (window.twelveTrack) window.twelveTrack("replay", { sheet: cfg.path || "" });
        hurried = false;
        root.classList.add("drawn");
        root.getBoundingClientRect();
        root.classList.remove("drawn");
        settle();
      });
      if (firstLevel(cfg) === 0) { fiveLevels(filled); fiveLevels(blank); }
      blank.querySelectorAll("title").forEach(t => t.remove());
      slots(blank);
      controls(blank, cfg);
      document.documentElement.classList.remove("drawing");
      // site.js waits for this before it prints from a link (?print).
      document.dispatchEvent(new Event("twelve:drawn"));
    });

    // A check for the person editing the data: the books the sheet does not place yet.
    // "placed" names books the page shows some other way, like the ACTS shelf on the church page.
    window.missingBooks = () => {
      const seen = new Set(cfg.placed || []);
      cfg.rows.forEach(r => {
        (r.boxBars || []).forEach(text => seen.add(text));
        (r.bars || []).forEach(i => booksOf(i).forEach(n => seen.add(n)));
        (r.lists || []).forEach(box => box.forEach(line => (line.books || []).forEach(i => booksOf(i).forEach(n => seen.add(n)))));
        (r.spans || []).forEach(grp => grp.items.forEach(i => booksOf(i).forEach(n => seen.add(n))));
      });
      return (cfg.books || []).filter(n => !seen.has(n));
    };
  }

  window.TwelveBoxes = { draw, b, yr, typo };
})();
