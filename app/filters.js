// DealDrop board logic: price math, search, filter, sort, cross-store
// grouping, and board totals. Pure functions over the DEALS array — no DOM
// here, so every one of these can be tested without a browser.

// Percent off, rounded to a whole number. 0 when there is no usable usual price.
export function discountPct(deal) {
  const usual = Number(deal.usualPrice);
  const sale = Number(deal.salePrice);
  if (!usual || usual <= 0 || sale >= usual) return 0;
  return Math.round((1 - sale / usual) * 100);
}

// Dollars (and cents) saved on one deal, never negative.
export function amountSaved(deal) {
  const diff = Number(deal.usualPrice) - Number(deal.salePrice);
  if (!diff || diff <= 0) return 0;
  return Math.round(diff * 100) / 100;
}

// $149, $279.99, $1,397.99 — whole dollars print without decimals.
export function formatMoney(value) {
  const n = Number(value);
  const digits = Number.isInteger(n) ? 0 : 2;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// "2026-11-27T22:25:57+07:00" -> "Nov 27, 2026, 10:25 PM WIB".
// Parsed from the string itself, so the result never depends on the
// viewer's timezone.
export function formatChecked(iso) {
  const MONTHS = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  const month = MONTHS[Number(m[2]) - 1] || "";
  const hour24 = Number(m[4]);
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const ampm = hour24 < 12 ? "AM" : "PM";
  return `${month} ${Number(m[3])}, ${m[1]}, ${hour12}:${m[5]} ${ampm} WIB`;
}

// "https://9to5toys.com/2026/11/27/..." -> "9to5toys.com".
export function domainOf(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return String(rawUrl || "");
  }
}

// Sorted distinct values of one field, for the filter dropdowns.
export function uniqueList(deals, key) {
  return [...new Set(deals.map((d) => d[key]).filter(Boolean))].sort();
}

// Keep the deals that match the current search + dropdown state.
// state: { text, category, store, minPct, sort }
export function filterDeals(deals, state) {
  const needle = String(state.text || "").trim().toLowerCase();
  return deals.filter((deal) => {
    if (state.category && state.category !== "all" && deal.category !== state.category) return false;
    if (state.store && state.store !== "all" && deal.store !== state.store) return false;
    if (state.minPct > 0 && discountPct(deal) < state.minPct) return false;
    if (needle) {
      const hay = `${deal.product} ${deal.store} ${deal.category}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

// Order a (copied) list by the chosen sort mode.
// pct: biggest % off first. saved: most dollars saved first.
// low: cheapest sale price first. high: priciest first.
export function sortDeals(deals, mode) {
  const list = [...deals];
  if (mode === "saved") {
    list.sort((a, b) => amountSaved(b) - amountSaved(a) || discountPct(b) - discountPct(a));
  } else if (mode === "low") {
    list.sort((a, b) => a.salePrice - b.salePrice);
  } else if (mode === "high") {
    list.sort((a, b) => b.salePrice - a.salePrice);
  } else {
    list.sort((a, b) => discountPct(b) - discountPct(a) || amountSaved(b) - amountSaved(a));
  }
  return list;
}

// Group the same product across stores, using the canonical `group` key.
// A group only counts for the compare page when it has offers from 2+
// distinct stores. Each group's offers are cheapest first; an offer that
// came from a deal's alsoAt list (no store link of its own) is kept only
// when that store has no full deal of its own.
export function compareGroups(deals) {
  const byGroup = new Map();
  for (const deal of deals) {
    const key = deal.group || deal.product;
    if (!byGroup.has(key)) byGroup.set(key, { product: deal.product, offers: new Map() });
    const group = byGroup.get(key);
    group.offers.set(deal.store, {
      store: deal.store,
      price: deal.salePrice,
      usual: deal.usualPrice,
      url: deal.url,
      checkedAt: deal.checkedAt,
      id: deal.id,
    });
    for (const alt of deal.alsoAt || []) {
      if (!group.offers.has(alt.store)) {
        group.offers.set(alt.store, {
          store: alt.store,
          price: alt.price,
          usual: deal.usualPrice,
          url: null,
          checkedAt: deal.checkedAt,
          id: null,
        });
      }
    }
  }
  const groups = [];
  for (const group of byGroup.values()) {
    const offers = [...group.offers.values()].sort((a, b) => a.price - b.price);
    if (offers.length < 2) continue;
    const cheapest = offers[0].price;
    for (const offer of offers) offer.cheapest = offer.price === cheapest;
    const bestPct = Math.max(...offers.map((o) => discountPct({ salePrice: o.price, usualPrice: o.usual })));
    groups.push({ product: group.product, offers, bestPct });
  }
  groups.sort((a, b) => b.bestPct - a.bestPct);
  return groups;
}

// The five numbers on the board header, computed from the whole board.
export function boardStats(deals) {
  let biggest = 0;
  let totalSaved = 0;
  let newLows = 0;
  for (const deal of deals) {
    biggest = Math.max(biggest, discountPct(deal));
    totalSaved += amountSaved(deal);
    if (deal.signal === "NEW LOW") newLows += 1;
  }
  return {
    total: deals.length,
    stores: new Set(deals.map((d) => d.store)).size,
    biggest,
    totalSaved: Math.round(totalSaved * 100) / 100,
    newLows,
  };
}
