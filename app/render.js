// DealDrop page HTML. Builds every view from the deal data: the board (the
// summary strip, the search and filter controls, the cross-store comparison
// and the deal grid), one deal's detail page, and the empty state. Every
// value from the data is escaped before it reaches the page, so a stray
// character in a product name can never break the markup.

import { DEALS } from "./deals.js";
import {
  applyFilters,
  boardStats,
  discountPct,
  groupByProduct,
  savings,
  uniqueValues,
} from "./filters.js";

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const usd = (n) =>
  `$${Number(n).toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

const checkedLabel = (iso) =>
  new Date(iso).toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }) + " WIB";

// A source URL is shown as its host name, linked to the source itself, so a
// shopper can open the page the price was read in.
const sourceLabel = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

const BADGE_CLASS = {
  "NEW LOW": "badge-newlow",
  STRONG: "badge-strong",
  ROUTINE: "badge-routine",
};

function badge(signal) {
  return `<span class="badge ${BADGE_CLASS[signal] || "badge-routine"}">${escape(signal)}</span>`;
}

function storeAction(deal) {
  if (deal.url) {
    return `<a class="store-link" href="${escape(deal.url)}" target="_blank" rel="noopener">See it at ${escape(deal.store)} &rarr;</a>`;
  }
  return `<p class="link-pending">Store link arrives with the full research file.</p>`;
}

function dealCard(deal) {
  const pct = discountPct(deal);
  return `<li class="deal-card">
    <div class="deal-top"><span class="store-chip">${escape(deal.store)}</span>${badge(deal.signal)}</div>
    <p class="category">${escape(deal.category)}</p>
    <h3><a href="#/deal/${encodeURIComponent(deal.id)}">${escape(deal.product)}</a></h3>
    <div class="price-row">
      <span class="sale">${usd(deal.salePrice)}</span>
      <s class="was">${usd(deal.usualPrice)}</s>
      <span class="off-pill">-${pct}%</span>
    </div>
    <p class="save-line">You save ${usd(savings(deal))}</p>
    <p class="evidence">${escape(deal.signalEvidence)}</p>
    ${deal.note ? `<p class="deal-note">Note: ${escape(deal.note)}</p>` : ""}
    <p class="checked-line">Checked ${checkedLabel(deal.checkedAt)} &middot; Source: <a href="${escape(deal.source)}" target="_blank" rel="noopener">${escape(sourceLabel(deal.source))}</a></p>
    <div class="card-actions">
      ${storeAction(deal)}
      <a class="detail-link" href="#/deal/${encodeURIComponent(deal.id)}">Full details &amp; price check &rarr;</a>
    </div>
  </li>`;
}

// One product's offers side by side, cheapest first. The cheapest offer
// gets a BEST PRICE tag and a highlighted border; every offer that has a
// store link shows it beside its price.
function compareGroupsHtml(groups) {
  return groups
    .map((group) => {
      const best = group.offers[0].salePrice;
      const offers = group.offers
        .map(
          (o) => `<div class="offer${o.salePrice === best ? " best" : ""}">
            <span class="store">${escape(o.store)}</span>${o.salePrice === best ? '<span class="best-tag">BEST PRICE</span>' : ""}
            <div class="price">${usd(o.salePrice)} <s>${usd(o.usualPrice)}</s></div>
            <p class="meta">-${discountPct(o)}% &middot; save ${usd(savings(o))}</p>
            <p class="meta">Checked ${checkedLabel(o.checkedAt)}</p>
            ${o.url ? `<a href="${escape(o.url)}" target="_blank" rel="noopener">See it at ${escape(o.store)} &rarr;</a>` : ""}
          </div>`,
        )
        .join("");
      return `<article class="compare-group"><h3>${escape(group.product)}</h3><div class="compare-offers">${offers}</div></article>`;
    })
    .join("");
}

function compareSection(deals) {
  const groups = groupByProduct(deals).filter((g) => g.offers.length > 1);
  if (groups.length === 0) return "";
  return `<section class="section">
    <h2>Compare across stores</h2>
    <p class="sub">${groups.length} product${groups.length > 1 ? "s" : ""} sold at more than one store — cheapest first. <a href="#/compare">See the full comparison &rarr;</a></p>
    ${compareGroupsHtml(groups)}
  </section>`;
}

// The full cross-store comparison as its own page, so the whole board of
// same-product prices is visible in one screenshot.
export function comparePage() {
  const groups = groupByProduct(DEALS).filter((g) => g.offers.length > 1);
  return `<section class="section">
    <p><a class="back" href="#/">&larr; All deals</a></p>
    <h2>Compare across stores</h2>
    <p class="sub">${groups.length} products sold at more than one store. Every offer is a verified deal of its own — cheapest first, with the store link beside each price.</p>
    ${compareGroupsHtml(groups)}
  </section>`;
}

function controlsHtml(state, categories, stores) {
  const opt = (value, label, current) =>
    `<option value="${escape(value)}"${String(value) === String(current) ? " selected" : ""}>${escape(label)}</option>`;
  return `<section class="controls" aria-label="Search and filter deals">
    <div class="controls-row">
      <div class="field field-grow">
        <label for="q">Search deals</label>
        <input id="q" type="search" placeholder="Try “AirPods” or “TV”…" value="${escape(state.query || "")}">
      </div>
      <div class="field">
        <label for="category">Category</label>
        <select id="category">
          ${opt("all", "All categories", state.category || "all")}
          ${categories.map((c) => opt(c, c, state.category || "all")).join("")}
        </select>
      </div>
      <div class="field">
        <label for="store">Store</label>
        <select id="store">
          ${opt("all", "All stores", state.store || "all")}
          ${stores.map((s) => opt(s, s, state.store || "all")).join("")}
        </select>
      </div>
      <div class="field">
        <label for="discount">Min. discount</label>
        <select id="discount">
          ${opt("0", "Any discount", state.minDiscount || "0")}
          ${opt("20", "20% or more", state.minDiscount || "0")}
          ${opt("40", "40% or more", state.minDiscount || "0")}
          ${opt("50", "50% or more", state.minDiscount || "0")}
        </select>
      </div>
      <div class="field">
        <label for="sort">Sort by</label>
        <select id="sort">
          ${opt("discount", "Biggest % off", state.sort || "discount")}
          ${opt("savings", "Biggest $ saved", state.sort || "discount")}
          ${opt("price", "Lowest price", state.sort || "discount")}
          ${opt("verdict", "Best verdict first", state.sort || "discount")}
        </select>
      </div>
    </div>
    <p class="result-count" id="result-count"></p>
  </section>`;
}

function sortLabel(sort) {
  if (sort === "savings") return "by dollars saved";
  if (sort === "price") return "by lowest price";
  if (sort === "verdict") return "by verdict";
  return "by biggest discount";
}

export function listPage(state) {
  const stats = boardStats(DEALS);
  const shown = applyFilters(DEALS, state);
  const categories = uniqueValues(DEALS, "category");
  const stores = uniqueValues(DEALS, "store");
  const cards = shown.map(dealCard).join("");
  return `
  <section class="stats" aria-label="Board summary">
    <div class="stat"><b>${stats.count}</b><span>verified deals</span></div>
    <div class="stat"><b>${stats.stores}</b><span>stores</span></div>
    <div class="stat"><b>-${stats.biggest}%</b><span>biggest cut</span></div>
    <div class="stat"><b>$${stats.totalSaved.toLocaleString("en-US")}</b><span>total you could save</span></div>
    <div class="stat"><b>${stats.newLow}</b><span>new lows</span></div>
  </section>
  ${controlsHtml(state, categories, stores)}
  <section class="section">
    <h2>All deals</h2>
    <p class="sub">Sorted ${sortLabel(state.sort || "discount")} — ${shown.length} of ${DEALS.length} shown.</p>
    ${shown.length === 0
      ? '<p class="empty">No deal matches those filters. Clear the search or lower the minimum discount.</p>'
      : `<ul class="deal-grid">${cards}</ul>`}
  </section>
  ${compareSection(shown)}`;
}

export function detailPage(id) {
  const deal = DEALS.find((d) => d.id === id);
  if (!deal) {
    return `<section class="detail"><p><a class="back" href="#/">&larr; All deals</a></p>
      <h1>Deal not found</h1><p>There is no deal at this address.</p></section>`;
  }
  const pct = discountPct(deal);
  const others = deal.alsoAt || [];
  const compareRows =
    others.length > 0
      ? `<h2>Also at other stores</h2><ul>${others
          .map((o) => `<li>${escape(o.store)}: ${usd(o.price)}</li>`)
          .join("")}</ul>`
      : "";
  return `<section class="detail">
    <p><a class="back" href="#/">&larr; All deals</a></p>
    <p><span class="store-chip">${escape(deal.store)}</span> ${badge(deal.signal)} <span class="category">${escape(deal.category)}</span></p>
    <h1>${escape(deal.product)}</h1>
    <div class="price-row">
      <span class="sale">${usd(deal.salePrice)}</span>
      <s class="was">${usd(deal.usualPrice)}</s>
      <span class="off-pill">-${pct}%</span>
    </div>
    <p class="save-line">You save ${usd(savings(deal))} off the usual price.</p>
    <dl>
      <dt>Verdict</dt><dd>${escape(deal.signal)} — ${escape(deal.signalEvidence)}</dd>
      <dt>Checked</dt><dd>${checkedLabel(deal.checkedAt)}</dd>
      <dt>Read in</dt><dd><a href="${escape(deal.source)}" target="_blank" rel="noopener">${escape(sourceLabel(deal.source))}</a>. ${escape(deal.sourceNote)}</dd>
      ${deal.note ? `<dt>Note</dt><dd>${escape(deal.note)}</dd>` : ""}
      <dt>Usual price</dt><dd>${usd(deal.usualPrice)}</dd>
      <dt>Sale price</dt><dd>${usd(deal.salePrice)}</dd>
    </dl>
    ${compareRows}
    <div class="card-actions">${storeAction(deal)}</div>
  </section>`;
}

export function updateResultCount(state) {
  const shown = applyFilters(DEALS, state);
  const el = document.getElementById("result-count");
  if (el) el.innerHTML = `<b>${shown.length}</b> of ${DEALS.length} deals shown`;
}
