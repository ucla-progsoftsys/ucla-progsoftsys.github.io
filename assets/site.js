/*
 * Renders the lab site from the JSON files in /data, plus the papers .bib file
 * that data/site.json points to (Konstantinos's, on his site).
 * You should never need to edit this file to add people, news, or papers:
 * edit the data files instead (see README.md).
 */
(function () {
  "use strict";

  const NAV = [
    { href: "/", label: "Home", page: "home" },
    { href: "/people", label: "People", page: "people" },
    { href: "/publications", label: "Publications", page: "publications" },
  ];
  const NEWS_SHOWN = Infinity; // show all news; set to a number (e.g. 8) to collapse older items behind a button
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function safeUrl(u) {
    u = String(u || "").trim();
    // Allow web, mailto, root-relative, anchor and plain relative links only.
    return /^(https?:\/\/|mailto:|\/|#|[\w.\-\/]+(#.*)?$)/i.test(u) ? u : "";
  }

  // Tiny inline formatter: **bold** and [text](url). Everything else is escaped.
  function md(s) {
    let t = esc(s);
    t = t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
      const u = safeUrl(url.replace(/&amp;/g, "&"));
      return u ? `<a href="${esc(u)}">${text}</a>` : text;
    });
    return t;
  }

  function link(url, inner, cls) {
    const u = safeUrl(url);
    if (!u) return inner;
    return `<a href="${esc(u)}"${cls ? ` class="${cls}"` : ""}>${inner}</a>`;
  }

  async function loadText(path) {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Could not load ${path} (HTTP ${res.status}).`);
    return res.text();
  }

  async function load(name) {
    const path = `data/${name}.json`;
    const text = await loadText(path);
    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error(`${path} is not valid JSON: ${e.message}. Look for a missing or extra comma or quote near that spot.`);
    }
  }

  function showError(err) {
    const box = document.createElement("div");
    box.className = "error";
    box.innerHTML = `<strong>Something is wrong with the site data.</strong><br>${esc(err.message)}`;
    (document.querySelector(".content") || document.querySelector("main")).prepend(box);
    console.error(err);
  }

  // ---------- shared chrome ----------
  function renderChrome(site) {
    const page = document.body.dataset.page;
    $("header").innerHTML = `
      <header>
        <a class="wordmark" href="/">${esc(site.name)}</a>
        <nav>
          ${NAV.map((n) => `<a href="${n.href}"${n.page === page ? ' class="active"' : ""}>${n.label}</a>`).join("\n          ")}
        </nav>
      </header>`;
    $("footer").innerHTML = `
      <footer>
        ${esc(site.name)} · ${link(site.affiliation_url, esc(site.affiliation))}${site.github ? ` · ${link(site.github, "GitHub")}` : ""}
      </footer>`;
  }

  // ---------- home ----------
  function formatDate(d) {
    const [y, m] = String(d || "").split("-");
    return m && MONTHS[+m - 1] ? `${MONTHS[+m - 1]} ${y}` : (y || "");
  }

  // News items that announce an award get a trophy. Automatic when the text
  // mentions "award"; set "trophy": true or false on an item to override.
  const isAwardNews = (n) => (typeof n.trophy === "boolean" ? n.trophy : /\baward\b/i.test(n.text || ""));

  function renderHome(site, news, people) {
    $("intro").innerHTML =
      `<h1 class="home-title">${esc(site.name)} at UCLA</h1>` +
      (site.intro || []).map((p) => `<p>${md(p)}</p>`).join("");

    // Newest first. Items with the same date keep their order in the file.
    const sorted = news
      .map((n, i) => ({ n, i }))
      .sort((a, b) => String(b.n.date).localeCompare(String(a.n.date)) || a.i - b.i)
      .map((x) => x.n);
    $("news").innerHTML = sorted.map((n, i) => `
      <li${i >= NEWS_SHOWN ? " hidden" : ""}><span class="update-date">${esc(formatDate(n.date))}</span>${isAwardNews(n) ? `<span class="news-trophy" aria-hidden="true">\u{1F3C6}</span>` : ""}${md(n.text)}</li>`).join("");
    if (sorted.length > NEWS_SHOWN) {
      const btn = $("news-more");
      btn.hidden = false;
      btn.onclick = () => {
        $("news").querySelectorAll("li[hidden]").forEach((li) => (li.hidden = false));
        btn.hidden = true;
      };
    }

    renderHomePeople(people);
  }

  function renderHomePeople(people) {
    const root = $("home-people");
    if (!root) return;
    const currentSections = (people.sections || []).filter((s) => s.layout !== "list" && (s.members || []).length);
    const members = currentSections.flatMap((s) => s.members || []);
    const footnotes = currentSections.filter((s) => s.footnote).map((s) => `<p class="footnote">${md(s.footnote)}</p>`).join("");
    root.innerHTML =
      `<div class="people-grid">${members.map((p) => personCard(p, { showRole: true })).join("")}</div>` +
      footnotes +
      `<p class="people-more"><a href="/people">See all people, affiliate members, and alumni →</a></p>`;
    revealPhotosTogether(root);
  }

  // ---------- people ----------
  // Plain grey box when there is no photo (or the photo fails to load).
  const PLACEHOLDER = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

  function photo(p) {
    const src = safeUrl(p.photo) || PLACEHOLDER;
    return `<span class="photo-frame"><img class="person-image" src="${esc(src)}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER}'"></span>`;
  }

  // Each person has at most one link, shown as its link_label under the name
  // (e.g. "website", "linkedin"; "website" if no label is given). The photo
  // links there too; the name is plain text.
  function personLabel(p) {
    return p.link_url ? link(p.link_url, esc(p.link_label || "website")) : "";
  }

  function personCard(p, { showRole = false } = {}) {
    // On the People page, the section heading (e.g. "PhD Students") already says the role.
    const info = [
      showRole && p.role ? esc(p.role) : "",
      p.note ? md(p.note) : "",
      personLabel(p),
    ].filter(Boolean).join("<br>");
    return `
      <div class="person">
        ${link(p.link_url, photo(p), "photo-link")}
        <div class="person-name">${esc(p.name)}${p.mark ? esc(p.mark) : ""}</div>
        ${info ? `<div class="person-info">${info}</div>` : ""}
      </div>`;
  }

  // Alumni / affiliates: one small block per person: name, then
  // "role → where they went", their link (same link style as the cards), then
  // an optional note line.
  function alumEntry(p) {
    const lines = [`<div class="alum-name">${esc(p.name)}${p.mark ? esc(p.mark) : ""}</div>`];
    const path = [p.role, p.then].filter(Boolean).map(esc).join(" → ");
    if (path) lines.push(`<div class="alum-line">${path}</div>`);
    const l = personLabel(p);
    if (l) lines.push(`<div class="alum-line alum-link">${l}</div>`);
    if (p.note) lines.push(`<div class="alum-line alum-note">${md(p.note)}</div>`);
    return `<div class="alum">${lines.join("")}</div>`;
  }

  // Keep every photo hidden (blurred) until all of them have loaded, then reveal
  // them together. Gives up waiting after REVEAL_TIMEOUT_MS so one slow image
  // can't hold the page hostage.
  const REVEAL_TIMEOUT_MS = 4000;
  function revealPhotosTogether(root) {
    const imgs = [...root.querySelectorAll("img.person-image")];
    root.classList.add("photos-loading");
    const loaded = imgs.map((img) =>
      img.complete ? Promise.resolve() : new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      }));
    const timeout = new Promise((resolve) => setTimeout(resolve, REVEAL_TIMEOUT_MS));
    Promise.race([Promise.all(loaded), timeout]).then(() =>
      requestAnimationFrame(() => root.classList.remove("photos-loading")));
  }

  function renderPeople(people) {
    $("people").innerHTML = (people.sections || []).map((s) => {
      const members = s.members || [];
      if (!members.length) return "";
      const body = s.layout === "list"
        ? `<div class="alum-grid">${members.map(alumEntry).join("")}</div>`
        : `<div class="people-grid">${members.map((p) => personCard(p)).join("")}</div>`;
      const foot = s.footnote ? `<p class="footnote">${md(s.footnote)}</p>` : "";
      return `<h2 class="section-header">${esc(s.title)}</h2>${body}${foot}`;
    }).join("");
    revealPhotosTogether($("people"));
  }

  // ---------- publications (read from the bib file named in site.json) ----------

  // Minimal BibTeX reader: @type{key, field = {value} | "value" | 123, ...}.
  // Values may contain nested braces. @comment/@string/@preamble are skipped.
  // `source` is only used to name the file in error messages.
  function parseBib(text, source) {
    const entries = [];
    const lineAt = (pos) => text.slice(0, pos).split("\n").length;
    const fail = (pos, msg) => {
      throw new Error(`${source}, line ${lineAt(pos)}: ${msg}. Look for a missing comma, brace or quote near there.`);
    };
    const skipWs = (j) => { while (j < text.length && /\s/.test(text[j])) j++; return j; };
    // Returns the index just past the brace that closes the one at `j`.
    const closeBrace = (j) => {
      for (let depth = 0; j < text.length; j++) {
        if (text[j] === "\\") { j++; continue; }
        if (text[j] === "{") depth++;
        else if (text[j] === "}" && --depth === 0) return j + 1;
      }
      return -1;
    };

    let i = 0;
    while ((i = text.indexOf("@", i)) !== -1) {
      const head = /^@\s*(\w+)\s*\{/.exec(text.slice(i));
      if (!head) { i++; continue; }
      const type = head[1].toLowerCase();
      const open = i + head[0].length - 1;
      if (type === "comment" || type === "string" || type === "preamble") {
        const end = closeBrace(open);
        if (end < 0) fail(i, `unclosed @${type}`);
        i = end;
        continue;
      }
      const start = i;
      let j = open + 1;
      const comma = text.indexOf(",", j);
      if (comma < 0) fail(start, "entry has no key");
      const key = text.slice(j, comma).trim();
      j = comma + 1;
      const fields = {};
      for (;;) {
        j = skipWs(j);
        while (text[j] === ",") j = skipWs(j + 1);
        if (j >= text.length) fail(start, `entry "${key}" is never closed with }`);
        if (text[j] === "}") { j++; break; }
        const name = /^[\w:-]+/.exec(text.slice(j));
        if (!name) fail(j, `unexpected "${text[j]}" in entry "${key}"`);
        j = skipWs(j + name[0].length);
        if (text[j] !== "=") fail(j, `expected = after "${name[0]}" in entry "${key}"`);
        j = skipWs(j + 1);
        let value;
        if (text[j] === "{") {
          const end = closeBrace(j);
          if (end < 0) fail(j, `field "${name[0]}" in entry "${key}" is missing its closing }`);
          value = text.slice(j + 1, end - 1);
          j = end;
        } else if (text[j] === '"') {
          let k = j + 1, depth = 0;
          for (; k < text.length; k++) {
            if (text[k] === "\\") { k++; continue; }
            if (text[k] === "{") depth++;
            else if (text[k] === "}") depth--;
            else if (text[k] === '"' && depth === 0) break;
          }
          if (k >= text.length) fail(j, `field "${name[0]}" in entry "${key}" is missing its closing quote`);
          value = text.slice(j + 1, k);
          j = k + 1;
        } else {
          const bare = /^[^,}\s]+/.exec(text.slice(j));
          if (!bare) fail(j, `field "${name[0]}" in entry "${key}" has no value`);
          value = bare[0];
          j += bare[0].length;
        }
        fields[name[0].toLowerCase()] = value.replace(/\s+/g, " ").trim();
      }
      entries.push({ type, key, fields, order: entries.length });
      i = j;
    }
    return entries;
  }

  // Turn the bits of LaTeX that show up in titles and names into plain text.
  // LaTeX accent command -> Unicode combining mark.
  const ACCENTS = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", c: "\u0327", v: "\u030c" };
  function delatex(s) {
    return String(s || "")
      .replace(/\\([`'^"~cv])\s*\{?\\?([A-Za-z])\}?/g, (m, a, ch) => (ch + ACCENTS[a]).normalize("NFC"))
      .replace(/\\([&%$#_{}])/g, "$1")
      .replace(/---/g, "—")
      .replace(/--/g, "–")
      .replace(/[{}]/g, "")
      .trim();
  }

  // "Last, First and Last2, First2" -> ["First Last", "First2 Last2"].
  // Equal-contribution marks like Kallas$^*$ become a trailing "*".
  function bibAuthors(s) {
    if (!s) return [];
    return s.split(/\s+and\s+/).map((raw) => {
      let mark = "";
      const n = raw.replace(/,\s*$/, "").replace(/\$\^\{?([^$}]*)\}?\$/g, (m, x) => { mark += x; return ""; });
      const parts = n.split(",").map((x) => x.trim()).filter(Boolean);
      const name = parts.length > 1 ? `${parts.slice(1).join(" ")} ${parts[0]}` : parts[0] || "";
      return name === "others" ? "et al." : delatex(name) + mark;
    }).filter(Boolean);
  }

  function joinAuthors(list) {
    if (list.length <= 2) return list.join(" and ");
    return `${list.slice(0, -1).join(", ")}, and ${list[list.length - 1]}`;
  }

  const MONTH_NUM = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const monthOf = (m) => +m || MONTH_NUM[String(m || "").slice(0, 3).toLowerCase()] || 0;

  function renderPublications(bibUrl, bibText) {
    // `file` paths like /files/papers/x.pdf live on the site the bib came from.
    const fileUrl = (f) => {
      if (!f) return "";
      try { return new URL(f, new URL(bibUrl, location.href)).href; } catch (e) { return ""; }
    };

    const papers = parseBib(bibText, bibUrl)
      .filter((e) => !/cv-only/.test(e.fields.note || ""))
      // Newest first: year, then month if given, then order in the file.
      .sort((a, b) =>
        (parseInt(b.fields.year) || 0) - (parseInt(a.fields.year) || 0) ||
        monthOf(b.fields.month) - monthOf(a.fields.month) ||
        a.order - b.order);

    let lastYear = null;
    const html = papers.map((e) => {
      const f = e.fields;
      const year = parseInt(f.year) || "";
      const links = [
        ["paper", f.url],
        ["pdf", fileUrl(f.file)],
        ["code", f.github && (/^https?:/.test(f.github) ? f.github : `https://github.com/${f.github}`)],
        ["talk", f.talk],
        ["video", f.video],
      ].filter(([, u]) => u);
      const venue = delatex(f.journal || f.booktitle || f.school || "");
      const accepted = /accepted/.test(f.note || "") ? ` <span class="accepted">(Accepted)</span>` : "";
      // Awards get their own line between stars, like Konstantinos's site.
      const star = `<span class="award-star" aria-hidden="true">⭐</span>`;
      const award = f.award ? `<p class="award">${star} <em>${esc(delatex(f.award))}</em> ${star}</p>` : "";
      const heading = year !== lastYear ? `<h2 class="section-header">${esc(year)}</h2>` : "";
      lastYear = year;
      return `${heading}
      <div class="publication" id="${esc(e.key)}">
        <h3>${link(f.url || fileUrl(f.file), esc(delatex(f.title)))}</h3>
        <p class="authors">${esc(joinAuthors(bibAuthors(f.author)))}</p>
        <p class="venue">${esc(venue)}${accepted}</p>
        ${award}
        ${links.length ? `<div class="links">${links.map(([k, u]) => link(u, k)).join("")}</div>` : ""}
      </div>`;
    }).join("");

    $("publications").innerHTML = `<h1 class="page-title">Publications</h1>${html}`;
    // Jump to #anchor after content exists.
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) el.scrollIntoView();
    }
  }

  // ---------- click-to-enlarge images ----------
  // Any <img class="zoomable"> opens full-size in an overlay. Click anywhere,
  // or press Escape, to close it.
  function setupZoom() {
    const imgs = document.querySelectorAll("img.zoomable");
    if (!imgs.length) return;

    const overlay = document.createElement("dialog");
    overlay.className = "zoom-overlay";
    overlay.innerHTML = `<img alt="">`;
    document.body.append(overlay);
    const big = overlay.querySelector("img");
    overlay.addEventListener("click", () => overlay.close());

    imgs.forEach((img) => {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", `Enlarge photo: ${img.alt}`);
      const open = () => {
        big.src = img.currentSrc || img.src;
        big.alt = img.alt;
        overlay.showModal();
      };
      img.addEventListener("click", open);
      img.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
      });
    });
  }

  // ---------- keep scroll position on Back/Forward ----------
  // Pages are filled in after load, so the browser's own scroll restore runs
  // too early and lands at the top. Remember the position per page instead and
  // restore it once the content is rendered.
  const SCROLL_KEY = "scroll:" + location.pathname + location.search;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  function saveScroll() {
    try { sessionStorage.setItem(SCROLL_KEY, String(Math.round(window.scrollY))); } catch (e) { /* storage blocked */ }
  }
  window.addEventListener("pagehide", saveScroll);
  let scrollTimer;
  window.addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(saveScroll, 150);
  }, { passive: true });

  function restoreScroll() {
    const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (!nav || (nav.type !== "back_forward" && nav.type !== "reload")) return;
    let y = null;
    try { y = sessionStorage.getItem(SCROLL_KEY); } catch (e) { /* storage blocked */ }
    if (y !== null) window.scrollTo(0, Number(y));
  }

  // ---------- home: blur the group photo in once it has loaded ----------
  function revealGroupPhoto() {
    const fig = document.querySelector(".group-photo");
    const img = fig && fig.querySelector("img");
    if (!img || img.complete) return; // already loaded (e.g. cached): just show it
    fig.classList.add("photo-loading");
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      requestAnimationFrame(() => fig.classList.remove("photo-loading"));
    };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
    setTimeout(done, REVEAL_TIMEOUT_MS);
  }

  // ---------- boot ----------
  async function main() {
    setupZoom();
    revealGroupPhoto();
    const page = document.body.dataset.page;
    try {
      const site = await load("site");
      renderChrome(site);
      if (page === "home") {
        const [news, people] = await Promise.all([load("news"), load("people")]);
        renderHome(site, news, people);
      } else if (page === "people") {
        renderPeople(await load("people"));
      } else if (page === "publications") {
        if (!site.publications_bib) throw new Error("data/site.json has no publications_bib (the address of the papers .bib file).");
        renderPublications(site.publications_bib, await loadText(site.publications_bib));
      }
    } catch (err) {
      showError(err);
    }
    restoreScroll();
  }

  main();
})();
