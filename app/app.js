// DealDrop entry point: hash routes, board state, and live re-rendering.

import { DEALS } from "./deals.js";
import { renderBoard, renderCompare, renderDetail, paintList } from "./render.js";

const view = document.getElementById("view");

// Board state: what the search box and the four dropdowns currently say.
const state = {
  text: "",
  category: "all",
  store: "all",
  minPct: 0,
  sort: "pct",
};

// A control changed: keep the new value, repaint only the deal list so
// the search box never loses focus mid-keystroke.
function onState(patch) {
  Object.assign(state, patch);
  paintList(view, DEALS, state);
}

// Pick a view from the hash: #/ is the board, #/compare the cross-store
// page, #/deal/<id> one deal's detail page.
function route() {
  const hash = window.location.hash || "#/";
  if (hash.startsWith("#/deal/")) {
    const id = decodeURIComponent(hash.slice("#/deal/".length));
    const deal = DEALS.find((d) => d.id === id);
    if (deal) {
      renderDetail(view, deal);
      return;
    }
  } else if (hash === "#/compare") {
    renderCompare(view, DEALS);
    return;
  }
  renderBoard(view, DEALS, state, onState);
}

window.addEventListener("hashchange", route);
route();
