// DealDrop maths: discounts, savings, filtering, sorting, cross-store
// grouping and the board summary. Pure functions only — each one takes deals
// in and returns new data, so the board, the compare page and the detail
// page all agree on the same numbers.

// Discount as a whole percent, rounded. A deal whose usual price is missing
// or zero has no discount to show.
export function discountPct(deal) {
  if (!deal.usualPrice || deal.usualPrice <= 0) return 0;
  return Math.round((1 - deal.salePrice / deal.usualPrice) * 100);
}

// Dollars saved, rounded to cents.
export function savings(deal) {
  return Math.round((deal.usualPrice - deal.salePrice) * 100) / 100;
}

// Verdict order for the "best verdict first" sort: real lows first.
const VERDICT_RANK = { "NEW LOW": 0, STRONG: 1, ROUTINE: 2 };

export function verdictRank(deal) {
  return VERDICT_RANK[deal.signal] ?? 3;
}

export function uniqueValues(deals, key) {
  return [...new Set(deals.map((d) => d[key]))].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );
}

// state: { query, category, store, minDiscount, sort }
export function applyFilters(deals, state) {
  const q = (state.query || "").trim().toLowerCase();
  const min = Number(state.minDiscount || 0);
  const kept = deals.filter((d) => {
    if (q && !`${d.product} ${d.store} ${d.category}`.toLowerCase().includes(q)) return false;
    if (state.category && state.category !== "all" && d.category !== state.category) return false;
    if (state.store && state.store !== "all" && d.store !== state.store) return false;
    if (min > 0 && discountPct(d) < min) return false;
    return true;
  });
  return sortDeals(kept, state.sort || "discount");
}

export function sortDeals(deals, sort) {
  const rows = [...deals];
  if (sort === "savings") {
    rows.sort((a, b) => savings(b) - savings(a) || discountPct(b) - discountPct(a));
  } else if (sort === "price") {
    rows.sort((a, b) => a.salePrice - b.salePrice || discountPct(b) - discountPct(a));
  } else if (sort === "verdict") {
    rows.sort((a, b) => verdictRank(a) - verdictRank(b) || discountPct(b) - discountPct(a));
  } else {
    rows.sort((a, b) => discountPct(b) - discountPct(a) || savings(b) - savings(a));
  }
  return rows;
}

// Group offers of the same product so shoppers can compare stores side by
// side. An offer is a deal of its own, or an alsoAt entry on a deal — the
// same product listed at another store with a price but no separate deal of
// its own. Where a store appears both as a deal and in an alsoAt, the deal
// wins (it carries the store link). Offers inside a group are cheapest
// first, and the group takes the shortest of its stores' product names.
export function groupByProduct(deals) {
  const groups = new Map();
  const addOffer = (deal, store, price, usualPrice, url, checkedAt) => {
    const key =
      deal.group ||
      deal.product.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
    if (!groups.has(key)) groups.set(key, { product: deal.product, offers: new Map() });
    const group = groups.get(key);
    if (!group.offers.has(store)) {
      group.offers.set(store, {
        store,
        salePrice: price,
        usualPrice,
        url: url || null,
        checkedAt: checkedAt || deal.checkedAt,
        product: deal.product,
      });
    }
  };
  for (const deal of deals) {
    addOffer(deal, deal.store, deal.salePrice, deal.usualPrice, deal.url, deal.checkedAt);
    for (const other of deal.alsoAt || []) {
      addOffer(deal, other.store, other.price, deal.usualPrice, null, deal.checkedAt);
    }
  }
  const list = [...groups.values()].map((group) => {
    const offers = [...group.offers.values()].sort((a, b) => a.salePrice - b.salePrice);
    const product = offers
      .map((o) => o.product)
      .sort((a, b) => a.length - b.length)[0];
    return { product, offers };
  });
  list.sort((a, b) => discountPct(b.offers[0]) - discountPct(a.offers[0]));
  return list;
}

// The header numbers: how many deals, how many stores, the deepest cut,
// the total a shopper could save by buying every deal, and how many of the
// deals are a new low.
export function boardStats(deals) {
  const stores = uniqueValues(deals, "store").length;
  const biggest = deals.reduce((best, d) => Math.max(best, discountPct(d)), 0);
  const totalSaved = deals.reduce((sum, d) => sum + savings(d), 0);
  const newLow = deals.filter((d) => d.signal === "NEW LOW").length;
  return {
    count: deals.length,
    stores,
    biggest,
    totalSaved: Math.round(totalSaved),
    newLow,
  };
}
