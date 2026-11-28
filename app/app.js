// DealDrop wiring: hash routes, control events, and the render loop. The
// board re-renders on every keystroke and every filter change, so what the
// screenshots show is the live finder, not a still image of one.
//
// Routes:  #/                     the board
//          #/deal/<id>           one deal's detail page
//          #/compare              the cross-store comparison
//          #/?q=airpods&store=Amazon&sort=savings   board with preset filters

import { DEALS } from "./deals.js";
import { comparePage, detailPage, listPage, updateResultCount } from "./render.js";

const view = document.getElementById("view");

const state = {
  query: "",
  category: "all",
  store: "all",
  minDiscount: "0",
  sort: "discount",
};

function readHashState() {
  const raw = location.hash.replace(/^#\/?/, "");
  if (!raw.startsWith("?")) return;
  const params = new URLSearchParams(raw.slice(1));
  if (params.get("q") !== null) state.query = params.get("q") || "";
  if (params.get("category")) state.category = params.get("category");
  if (params.get("store")) state.store = params.get("store");
  if (params.get("discount")) state.minDiscount = params.get("discount");
  if (params.get("sort")) state.sort = params.get("sort");
}

function render() {
  window.__shotReady = false;
  const hash = location.hash || "#/";
  const dealMatch = hash.match(/^#\/deal\/([^/?]+)/);
  if (hash === "#/compare" || hash === "#/compare/") {
    document.title = "Compare across stores | DealDrop";
    view.innerHTML = comparePage();
  } else if (dealMatch) {
    const id = decodeURIComponent(dealMatch[1]);
    const found = DEALS.find((d) => d.id === id);
    document.title = `${found ? found.product : "Deal not found"} | DealDrop`;
    view.innerHTML = detailPage(id);
  } else {
    readHashState();
    document.title = "DealDrop — Black Friday Price Hunt";
    view.innerHTML = listPage(state);
    bindControls();
    updateResultCount(state);
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

function bindControls() {
  const search = document.getElementById("q");
  const category = document.getElementById("category");
  const store = document.getElementById("store");
  const discount = document.getElementById("discount");
  const sort = document.getElementById("sort");
  if (!search) return;
  search.addEventListener("input", () => {
    state.query = search.value;
    refreshGrid();
  });
  category.addEventListener("change", () => {
    state.category = category.value;
    refreshGrid();
  });
  store.addEventListener("change", () => {
    state.store = store.value;
    refreshGrid();
  });
  discount.addEventListener("change", () => {
    state.minDiscount = discount.value;
    refreshGrid();
  });
  sort.addEventListener("change", () => {
    state.sort = sort.value;
    refreshGrid();
  });
}

// Re-render the board on a filter change, keeping the search box focused and
// its text intact so typing never stutters.
function refreshGrid() {
  const activeId = document.activeElement && document.activeElement.id;
  const caret = activeId === "q" ? document.getElementById("q").selectionStart : null;
  view.innerHTML = listPage(state);
  bindControls();
  updateResultCount(state);
  if (activeId === "q") {
    const box = document.getElementById("q");
    box.focus();
    if (caret !== null) box.setSelectionRange(caret, caret);
  }
}

window.addEventListener("hashchange", render);
render();
