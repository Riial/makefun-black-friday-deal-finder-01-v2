// DealDrop rendering: turns the DEALS array into the board, the compare
// page, and the detail page. All markup is built here as strings; the
// app entry point only decides which view to show.

import {
  discountPct,
  amountSaved,
  formatMoney,
  formatChecked,
  domainOf,
  uniqueList,
  filterDeals,
  sortDeals,
  compareGroups,
  boardStats,
} from "./filters.js";

// Escape text that came from the data before it goes into markup.
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function signalClass(signal) {
  if (signal === "NEW LOW") return "sig-new";
  if (signal === "STRONG") return "sig-strong";
  return "sig-routine";
}

function sortOptions(current) {
  const modes = [
    ["pct", "Biggest % off"],
    ["saved", "Biggest $ saved"],
    ["low", "Lowest price"],
    ["high", "Highest price"],
  ];
  return modes
    .map(([value, label]) => `<option value="${value}"${value === current ? " selected" : ""}>${label}</option>`)
    .join("");
}

function dropdownOptions(values, current, allLabel) {
  const all = `<option value="all"${current === "all" ? " selected" : ""}>${allLabel}</option>`;
  const rest = values
    .map((v) => `<option value="${esc(v)}"${v === current ? " selected" : ""}>${esc(v)}</option>`)
    .join("");
  return all + rest;
}

function statsHtml(stats) {
  const cards = [
    [String(stats.total), "Verified deals"],
    [String(stats.stores), "Stores"],
    [`-${stats.biggest}%`, "Biggest cut"],
    [formatMoney(stats.totalSaved), "Total you could save"],
    [String(stats.newLows), "New lows"],
  ];
  return `<section class="stats">${cards
    .map(([num, label]) => `<div class="stat"><div class="stat-num">${esc(num)}</div><div class="stat-label">${esc(label)}</div></div>`)
    .join("")}</section>`;
}

function controlsHtml(deals, state) {
  const categories = uniqueList(deals, "category");
  const stores = uniqueList(deals, "store");
  const discounts = [
    [0, "Any discount"],
    [20, "20% off or more"],
    [30, "30% off or more"],
    [40, "40% off or more"],
    [50, "50% off or more"],
  ];
  const discountOpts = discounts
    .map(([value, label]) => `<option value="${value}"${Number(state.minPct) === value ? " selected" : ""}>${label}</option>`)
    .join("");
  return `
  <section class="controls">
    <div class="controls-row">
      <div class="control">
        <label for="q">Search deals</label>
        <input id="q" class="search-box" type="search" placeholder="Try &quot;AirPods&quot; or &quot;TV&quot;..." value="${esc(state.text)}">
      </div>
      <div class="control">
        <label for="cat">Category</label>
        <select id="cat" class="select">${dropdownOptions(categories, state.category, "All categories")}</select>
      </div>
      <div class="control">
        <label for="store">Store</label>
        <select id="store" class="select">${dropdownOptions(stores, state.store, "All stores")}</select>
      </div>
      <div class="control">
        <label for="mindisc">Min. discount</label>
        <select id="mindisc" class="select">${discountOpts}</select>
      </div>
      <div class="control">
        <label for="sort">Sort by</label>
        <select id="sort" class="select">${sortOptions(state.sort)}</select>
      </div>
    </div>
    <p class="count-line"><strong id="shown-count"></strong> <span id="shown-text"></span></p>
  </section>`;
}

function dealCard(deal) {
  const pct = discountPct(deal);
  const save = amountSaved(deal);
  const note = deal.note
    ? `<p class="deal-note">${esc(deal.note)}</p>`
    : "";
  return `
  <article class="deal">
    <div class="deal-top">
      <span class="deal-store">${esc(deal.store)}</span>
      <span class="sig ${signalClass(deal.signal)}">${esc(deal.signal)}</span>
    </div>
    <p class="deal-cat">${esc(deal.category)}</p>
    <h3 class="deal-name">${esc(deal.product)}</h3>
    <p class="deal-price"><span class="deal-sale">${formatMoney(deal.salePrice)}</span><s class="deal-usual">${formatMoney(deal.usualPrice)}</s><span class="deal-pct">-${pct}%</span></p>
    <p class="deal-save">You save ${formatMoney(save)}</p>
    <p class="deal-evidence">${esc(deal.signalEvidence)}</p>
    ${note}
    <p class="deal-meta">Checked ${esc(formatChecked(deal.checkedAt))} · Source: <a href="${esc(deal.source)}">${esc(domainOf(deal.source))}</a></p>
    <a class="deal-cta" href="${esc(deal.url)}"><span>See it at ${esc(deal.store)} →</span></a>
    <a class="deal-more" href="#/deal/${esc(deal.id)}">Full details &amp; price check →</a>
  </article>`;
}

// The visible list for the current state, cheapest-first logic aside:
// the board sorts by the chosen mode.
export function visibleDeals(deals, state) {
  return sortDeals(filterDeals(deals, state), state.sort);
}

export function paintList(root, deals, state) {
  const shown = visibleDeals(deals, state);
  const count = root.querySelector("#shown-count");
  const text = root.querySelector("#shown-text");
  const grid = root.querySelector("#deal-grid");
  if (count) count.textContent = String(shown.length);
  if (text) text.textContent = ` of ${deals.length} deals shown`;
  if (grid) {
    grid.innerHTML = shown.length
      ? shown.map(dealCard).join("")
      : `<div class="empty"><strong>No deals match that search.</strong>Try a different word, or clear a filter.</div>`;
  }
  return shown;
}

// Full board: stats, controls, section heading, deal grid. Wires the
// controls so every keystroke and dropdown change repaints the list.
export function renderBoard(root, deals, state, onState) {
  const stats = boardStats(deals);
  root.innerHTML = `
    ${statsHtml(stats)}
    ${controlsHtml(deals, state)}
    <h2 class="section-title">All deals</h2>
    <p class="section-sub">Sorted by ${state.sort === "saved" ? "dollars saved" : state.sort === "low" ? "lowest price" : state.sort === "high" ? "highest price" : "biggest discount"} — <a href="#/compare">compare the same product across stores →</a></p>
    <div id="deal-grid" class="deal-grid"></div>`;
  const search = root.querySelector("#q");
  const category = root.querySelector("#cat");
  const store = root.querySelector("#store");
  const mindisc = root.querySelector("#mindisc");
  const sort = root.querySelector("#sort");
  search.addEventListener("input", () => onState({ text: search.value }));
  category.addEventListener("change", () => onState({ category: category.value }));
  store.addEventListener("change", () => onState({ store: store.value }));
  mindisc.addEventListener("change", () => onState({ minPct: Number(mindisc.value) }));
  sort.addEventListener("change", () => onState({ sort: sort.value }));
  paintList(root, deals, state);
}

export function renderCompare(root, deals) {
  const groups = compareGroups(deals);
  const blocks = groups.map((group) => {
    const offers = group.offers.map((offer) => {
      const pct = discountPct({ salePrice: offer.price, usualPrice: offer.usual });
      const save = amountSaved({ salePrice: offer.price, usualPrice: offer.usual });
      const tag = offer.cheapest ? `<span class="best-tag">BEST PRICE</span>` : "";
      const link = offer.url
        ? `<a class="offer-link" href="${esc(offer.url)}">See it at ${esc(offer.store)} →</a>`
        : "";
      return `
      <div class="offer${offer.cheapest ? " offer-cheapest" : ""}">
        <div class="offer-head"><span class="offer-store">${esc(offer.store)}</span>${tag}</div>
        <p class="offer-price">${formatMoney(offer.price)}<s class="offer-usual">${formatMoney(offer.usual)}</s></p>
        <p class="offer-delta">-${pct}% · save ${formatMoney(save)}</p>
        <p class="offer-meta">Checked ${esc(formatChecked(offer.checkedAt))}</p>
        ${link}
      </div>`;
    }).join("");
    return `
    <section class="compare-group">
      <h3 class="compare-name">${esc(group.product)}</h3>
      <div class="offer-row">${offers}</div>
    </section>`;
  }).join("");
  root.innerHTML = `
    <a class="back-link" href="#/">← All deals</a>
    <h2 class="section-title">Compare across stores</h2>
    <p class="section-sub">${groups.length} products sold at more than one store. Every offer is a verified deal of its own — cheapest first, with the store link beside each price.</p>
    ${blocks}`;
}

export function renderDetail(root, deal) {
  const pct = discountPct(deal);
  const save = amountSaved(deal);
  const note = deal.note
    ? `<p class="detail-label">Condition</p><p class="detail-evidence">${esc(deal.note)}</p>`
    : "";
  const also = (deal.alsoAt || []).length
    ? `<p class="detail-label">Same product at other stores</p>
       <ul class="also-list">${deal.alsoAt.map((a) => `<li>${esc(a.store)} — ${formatMoney(a.price)}</li>`).join("")}</ul>`
    : "";
  root.innerHTML = `
    <a class="back-link" href="#/">← All deals</a>
    <article class="detail">
      <p class="deal-cat">${esc(deal.category)}</p>
      <h2 class="deal-name">${esc(deal.product)}</h2>
      <p class="deal-top"><span class="deal-store">${esc(deal.store)}</span> <span class="sig ${signalClass(deal.signal)}">${esc(deal.signal)}</span></p>
      <p class="deal-price"><span class="deal-sale">${formatMoney(deal.salePrice)}</span><s class="deal-usual">${formatMoney(deal.usualPrice)}</s><span class="deal-pct">-${pct}%</span></p>
      <p class="deal-save">You save ${formatMoney(save)}</p>
      <p class="detail-label">Why this signal</p>
      <p class="detail-evidence">${esc(deal.signalEvidence)}</p>
      <p class="detail-label">What the source said</p>
      <p class="detail-source-note">${esc(deal.sourceNote)}</p>
      ${note}
      ${also}
      <p class="deal-meta">Checked ${esc(formatChecked(deal.checkedAt))} · Source: <a href="${esc(deal.source)}">${esc(domainOf(deal.source))}</a></p>
      <a class="deal-cta" href="${esc(deal.url)}"><span>See it at ${esc(deal.store)} →</span></a>
    </article>`;
}
