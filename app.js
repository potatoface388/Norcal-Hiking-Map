/*
 * NorCal Hiking Map
 * 1. Load trail data from trails.json.
 * 2. Read filters and the selected trail from the URL.
 * 3. Draw matching trails on the map and in the sidebar.
 * 4. Update the URL whenever a visitor changes a filter or selects a trail.
 */

"use strict";

// Small helper: get an HTML element by its id.
const $ = (id) => document.getElementById(id);

const REGIONS = {
  "Warm Up / Local Parks": { color: "#b8326f", slug: "warm-up" },
  "East Bay Hills": { color: "#1d7a55", slug: "east-bay-hills" },
  "Bay Area": { color: "#2563a8", slug: "bay-area" },
  "Coastal": { color: "#d06a24", slug: "coastal" },
  "NorCal": { color: "#8754b8", slug: "norcal" }
};

const RUBRIC = [
  ["5 — Ideal", "Great views at the top or end, lots of shade, low poison oak risk, and 3–5 miles round trip."],
  ["4 — Very good", "Most of the ideal qualities, with one clear drawback, such as limited shade or a shorter route."],
  ["3 — Good", "Often 4–10 miles, partial shade, changing views along the way, and reasonable access from home. Some shorter or farther trails also land here when their scenery is strong."],
  ["2 — Some potential", "A few worthwhile shots, but several drawbacks, such as a long drive, little shade, or brush hazards."],
  ["1 — Limited", "Few views or filming opportunities and poor fit with the other preferences."]
];

// Empty strings mean "no filter". The keys are the names used in the URL.
const DEFAULT_FILTERS = {
  region: "",
  max_elevation: "",
  crowd: "",
  access: "",
  min_content: "",
  wildlife: "",
  tree: "",
  q: ""
};

const state = {
  trails: [],
  filters: { ...DEFAULT_FILTERS },
  selectedId: "",
  routeChoice: "all" // "all" shows every route; "0" or "1" shows one route.
};

let map = null;
let markerLayer = null;
let routeLayer = null;
const markers = new Map();

// Build HTML elements safely. textContent inserts text without treating it as HTML.
function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "" && text !== null && text !== undefined) node.textContent = String(text);
  return node;
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

function safeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "#";
  } catch {
    return "#";
  }
}

function externalLink(url, text, className = "") {
  const link = el("a", className, text);
  link.href = safeUrl(url);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

function isCoastalTrail(trail) {
  return trail.hazards.some((hazard) => /mussel|shellfish/i.test(hazard));
}

function formatMiles(miles) {
  return String(Number(Number(miles).toFixed(2)));
}

// Loops have no separate return trail, so their one-way value is the distance to the midpoint.
function distanceInfo(item) {
  const route = item.routes ? item.routes[0] : item;
  const total = item.routes ? item.distance_miles : item.miles;
  const type = item.trail_type || route.type || "out-and-back";
  const oneWay = typeof item.one_way_miles === "number" ? item.one_way_miles : total / 2;
  return { total, type, oneWay, loop: type === "loop" };
}

function distanceSummary(item) {
  const d = distanceInfo(item);
  if (d.loop) {
    return "One-way to midpoint: " + formatMiles(d.oneWay) + " mi · Round-trip loop: " + formatMiles(d.total) + " mi";
  }
  return "One-way: " + formatMiles(d.oneWay) + " mi · Round-trip: " + formatMiles(d.total) + " mi";
}

/* ---------- URL query parameters ---------- */

// Read a URL such as ?region=Coastal&min_content=4&access=bike.
function readURL() {
  const params = new URLSearchParams(window.location.search);
  const filters = { ...DEFAULT_FILTERS };

  // Accept both the full region name and a slug such as "east-bay-hills".
  const region = (params.get("region") || "").trim().toLowerCase();
  const matchedRegion = Object.keys(REGIONS).find(
    (name) => name.toLowerCase() === region || REGIONS[name].slug === region
  );
  if (matchedRegion) filters.region = matchedRegion;

  const elevation = Number(params.get("max_elevation"));
  if (params.get("max_elevation") && Number.isFinite(elevation) && elevation > 0) {
    // Keep the slider within its available range and on a 100-foot step.
    const snapped = Math.max(300, Math.min(1500, Math.round(elevation / 100) * 100));
    if (snapped < 1500) filters.max_elevation = String(snapped);
  }

  const crowd = (params.get("crowd") || "").toLowerCase();
  if (["low", "moderate", "busy"].includes(crowd)) filters.crowd = crowd;

  const access = (params.get("access") || "").toLowerCase();
  if (["walk", "bike", "drive"].includes(access)) filters.access = access;

  const content = Number(params.get("min_content"));
  if (Number.isInteger(content) && content >= 1 && content <= 5) {
    filters.min_content = String(content);
  }

  const wildlife = (params.get("wildlife") || "").toLowerCase();
  const matchedWildlife = allWildlife().find((animal) => animal.toLowerCase() === wildlife);
  if (matchedWildlife) filters.wildlife = matchedWildlife;

  const tree = (params.get("tree") || "").toLowerCase();
  const matchedTree = allTrees().find((name) => name.toLowerCase() === tree);
  if (matchedTree) filters.tree = matchedTree;

  filters.q = params.get("q") || "";

  state.filters = filters;
  state.routeChoice = "all";

  const trail = state.trails.find((item) => item.id === params.get("trail"));
  // Ignore a selected trail that the active filters would hide.
  state.selectedId = trail && matchesFilters(trail) ? trail.id : "";
  // Restore the shared route choice, if the link includes one.
  const route = params.get("route");
  if (state.selectedId && route !== null && /^[01]$/.test(route) && Number(route) < trail.routes.length) {
    state.routeChoice = route;
  }
}

// Write only active filters to the address bar, without reloading the page.
function writeURL() {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state.filters)) {
    if (value !== "") params.set(key, value);
  }
  if (state.selectedId) {
    params.set("trail", state.selectedId);
    if (state.routeChoice !== "all") params.set("route", state.routeChoice);
  }

  const query = params.toString();
  const url = window.location.pathname + (query ? "?" + query : "") + window.location.hash;
  history.replaceState(null, "", url);
}

/* ---------- Filtering ---------- */

// A trail must pass every active filter to remain visible.
function matchesFilters(trail) {
  const f = state.filters;
  if (f.region && trail.region !== f.region) return false;
  if (f.max_elevation && trail.elevation_gain_ft > Number(f.max_elevation)) return false;
  if (f.crowd && trail.crowd_level !== f.crowd) return false;
  if (f.access && !trail.access_mode.includes(f.access)) return false;
  if (f.min_content && trail.content_score < Number(f.min_content)) return false;
  if (f.wildlife && !trail.wildlife.includes(f.wildlife)) return false;
  if (f.tree && !(trail.trees || []).includes(f.tree)) return false;
  if (f.q.trim()) {
    const text = normalizeSearch([
      trail.name, trail.region, trail.id, trail.trail_type,
      trail.content_notes, trail.access_notes,
      ...(trail.trees || []), ...trail.wildlife,
      ...trail.routes.map((route) => route.name)
    ].join(" "));
    // Every word must appear somewhere in this trail's information.
    if (!normalizeSearch(f.q).split(/\s+/).filter(Boolean).every((word) => text.includes(word))) return false;
  }
  return true;
}

function normalizeSearch(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function visibleTrails() {
  return state.trails.filter(matchesFilters);
}

function allWildlife() {
  // A Set removes duplicate animal names across all trails.
  return [...new Set(state.trails.flatMap((trail) => trail.wildlife))]
    .sort((a, b) => a.localeCompare(b));
}

function allTrees() {
  return [...new Set(state.trails.flatMap((trail) => trail.trees || []))]
    .sort((a, b) => a.localeCompare(b));
}

function setFilter(key, value) {
  state.filters[key] = value;
  const selected = state.trails.find((trail) => trail.id === state.selectedId);
  if (selected && !matchesFilters(selected)) state.selectedId = "";
  writeURL();
  render();
  fitToCurrentView();
}

function resetFilters() {
  state.filters = { ...DEFAULT_FILTERS };
  writeURL();
  render();
  fitToCurrentView();
}

// Make the controls match the current state, including values loaded from a shared URL.
function syncControls() {
  const f = state.filters;
  for (const [id, key] of [
    ["region-filter", "region"],
    ["crowd-filter", "crowd"],
    ["access-filter", "access"]
  ]) {
    for (const button of $(id).querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.value === f[key]));
    }
  }

  $("elevation-filter").value = f.max_elevation || "1500";
  const elevationText = f.max_elevation
    ? Number(f.max_elevation).toLocaleString("en-US") + " ft"
    : "Any";
  $("elevation-output").textContent = elevationText;
  $("elevation-filter").setAttribute("aria-valuetext", elevationText);
  $("content-filter").value = f.min_content;
  $("wildlife-filter").value = f.wildlife;
  $("tree-filter").value = f.tree;
  if ($("search-filter").value !== f.q) $("search-filter").value = f.q;

  const count = Object.values(f).filter((value) => value !== "").length;
  $("filter-count").textContent = String(count);
  $("filter-count").hidden = count === 0;
}

/* ---------- Map ---------- */

function createMap() {
  if (typeof L === "undefined") {
    showMapError("The map library could not be loaded. Check your internet connection and refresh. You can still browse the trail list.");
    return;
  }

  map = L.map("map", { scrollWheelZoom: true, zoomControl: false });
  L.control.zoom({ position: "topright" }).addTo(map);

  // Tiles are the small background images that make up the base map.
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Routes simplified from OpenStreetMap'
  }).addTo(map);

  let tileErrors = 0;
  let tileLoads = 0;
  tiles.on("tileerror", () => {
    tileErrors++;
    if (tileErrors >= 4 && tileLoads === 0 && !document.querySelector(".tile-warning")) {
      document.querySelector(".map-area").append(
        el("div", "tile-warning", "Map background images could not load.")
      );
    }
  });
  tiles.on("tileload", () => {
    tileLoads++;
    const warning = document.querySelector(".tile-warning");
    if (warning) warning.remove();
  });

  routeLayer = L.layerGroup().addTo(map);
  markerLayer = L.layerGroup().addTo(map);

  map.setView([37.9, -122.3], 10);

  // Leaflet needs to recalculate its size when the browser window changes.
  window.addEventListener("resize", () => map.invalidateSize());
}

function showMapError(message) {
  $("map-error").textContent = message;
  $("map-error").hidden = false;
}

function tooltipText(trail, route) {
  return el("span", "", route.name + " · " + distanceSummary(route));
}

function addEndpoint(point, label, description, color) {
  const icon = L.divIcon({
    className: "endpoint",
    html: '<span style="background:' + color + '">' + label + "</span>",
    iconSize: [25, 25],
    iconAnchor: [12.5, 12.5]
  });
  L.marker(point, { icon, title: description, alt: description, zIndexOffset: 1000 })
    .bindTooltip(el("span", "", description), { direction: "top", offset: [0, -12] })
    .addTo(routeLayer);
}

// Only use valid six-digit hex colors from the data file in marker styles.
function routeColor(route) {
  return /^#[0-9a-f]{6}$/i.test(route.color) ? route.color : "#2563eb";
}

function chosenRoutes(trail) {
  if (state.routeChoice === "all") return trail.routes;
  return trail.routes.filter((_, index) => String(index) === state.routeChoice);
}

function renderMap() {
  if (!map) return;
  markerLayer.clearLayers();
  routeLayer.clearLayers();
  markers.clear();

  const selected = state.trails.find((trail) => trail.id === state.selectedId);

  for (const trail of visibleTrails()) {
    const isSelected = selected && selected.id === trail.id;
    const color = REGIONS[trail.region].color;
    const size = isSelected ? 36 : 30;
    const icon = L.divIcon({
      className: "trail-pin" + (isSelected ? " selected" : ""),
      html: '<span style="--region-color:' + color + '"></span>',
      iconSize: [size, size],
      iconAnchor: [size / 2, size]
    });

    // In the detail view, endpoint markers identify the starting point.
    const marker = L.marker([trail.lat, trail.lng], {
      icon,
      title: trail.name,
      alt: trail.name,
      opacity: isSelected ? 0.9 : 1
    });
    marker.bindTooltip(el("span", "", trail.name), { direction: "top", offset: [0, -28] });
    marker.on("click", () => selectTrail(trail.id));
    marker.addTo(markerLayer);
    markers.set(trail.id, marker);
  }

  if (selected) {
    // Draw later routes first so the primary route stays on top.
    const routes = chosenRoutes(selected);
    for (const route of [...routes].reverse()) {
      const color = routeColor(route);

      // A wide white line underneath makes the colored route easier to see.
      L.polyline(route.path, {
        color: "#ffffff", weight: 10, opacity: 0.95, interactive: false,
        lineCap: "round", lineJoin: "round"
      }).addTo(routeLayer);

      L.polyline(route.path, {
        color, weight: 5, opacity: 1, lineCap: "round", lineJoin: "round"
      })
        .bindTooltip(tooltipText(selected, route), { sticky: true })
        .addTo(routeLayer);
    }

    // Add non-primary endpoints first. Shared starting points use one marker.
    [...routes].reverse().forEach((route) => {
      const color = routeColor(route);
      const first = route.path[0];
      const last = route.path[route.path.length - 1];
      const loop = route.type === "loop" ||
        (first[0] === last[0] && first[1] === last[1]);

      if (!loop) {
        addEndpoint(last, "E", "Turnaround / end: " + route.name, color);
      }
    });

    const starts = [];
    for (const route of routes) {
      const first = route.path[0];
      if (starts.some((p) => p[0] === first[0] && p[1] === first[1])) continue;
      starts.push(first);
      const allLoops = routes.every((r) => r.type === "loop");
      addEndpoint(
        first,
        "S",
        (allLoops ? "Start / finish: " : "Start: ") + routes.map((r) => r.name).join(" · "),
        "#17231e"
      );
    }

    // Hide the selected trail pin underneath the endpoint marker.
    const selectedMarker = markers.get(selected.id);
    if (selectedMarker) markerLayer.removeLayer(selectedMarker);
  }
}

function fitToCurrentView() {
  if (!map) return;
  const selected = state.trails.find((trail) => trail.id === state.selectedId);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (selected) {
    const points = chosenRoutes(selected).flatMap((route) => route.path);
    map.fitBounds(L.latLngBounds(points), {
      padding: [55, 55], maxZoom: 17, animate: !reduceMotion
    });
    return;
  }

  const trails = visibleTrails();
  if (trails.length === 1) {
    map.setView([trails[0].lat, trails[0].lng], 12, { animate: !reduceMotion });
  } else if (trails.length > 1) {
    map.fitBounds(L.latLngBounds(trails.map((trail) => [trail.lat, trail.lng])), {
      padding: [55, 55], maxZoom: 13, animate: !reduceMotion
    });
  }
}

/* ---------- Sidebar ---------- */

function renderList() {
  const trails = visibleTrails();
  $("results-count").textContent =
    trails.length + (trails.length === 1 ? " trail" : " trails") +
    (trails.length !== state.trails.length ? " of " + state.trails.length : "");

  const list = $("trail-list");
  list.replaceChildren();

  if (trails.length === 0) {
    const empty = el("div", "empty");
    empty.append(el("strong", "", "No trails match these filters."));
    if (state.filters.access === "walk") {
      empty.append(el("p", "", "No walkable trails match all of your current filters. Remove another filter or choose Warm Up / Local Parks."));
    } else {
      empty.append(el("p", "", "Try a different search, remove a filter, or increase the maximum elevation gain."));
    }
    const reset = el("button", "button secondary", "Reset Filters");
    reset.type = "button";
    reset.addEventListener("click", resetFilters);
    empty.append(reset);
    list.append(empty);
    return;
  }

  for (const trail of trails) {
    const card = el("button", "trail-card");
    card.type = "button";
    card.dataset.trail = trail.id;
    card.style.setProperty("--region-color", REGIONS[trail.region].color);

    const top = el("div", "card-top");
    const region = el("span", "region-tag");
    region.append(el("span", "dot"), document.createTextNode(trail.region));
    top.append(region, el("span", "score", "Content " + trail.content_score + "/5"));

    const d = distanceInfo(trail);
    const distances = el("div", "card-distances");
    distances.append(
      el("span", "", (d.loop ? "One-way (midpoint) " : "One-way ") + formatMiles(d.oneWay) + " mi"),
      el("span", "", (d.loop ? "Round-trip (loop) " : "Round-trip ") + formatMiles(d.total) + " mi")
    );

    const stats = el("div", "card-stats");
    stats.append(
      el("span", "", d.loop ? "Loop" : "Out and back"),
      el("span", "", "↑ " + trail.elevation_gain_ft.toLocaleString("en-US") + " ft"),
      el("span", "", capitalize(trail.crowd_level) + " crowds")
    );

    const bottom = el("div", "card-access");
    bottom.append(
      el("span", "", trail.access_mode.map(capitalize).join(" · ")),
      el("span", trail.hazards.length ? "hazard-mini" : "",
        trail.hazards.length ? "⚠ " + trail.hazards.length + " safety notes" : "View trail →")
    );

    card.append(top, el("span", "card-title", trail.name), distances, stats, bottom);
    card.addEventListener("click", () => selectTrail(trail.id));
    list.append(card);
  }
}

function detailSection(title) {
  const section = el("section", "detail-section");
  section.append(el("h3", "", title));
  return section;
}

function renderRubric(target) {
  target.replaceChildren();
  for (const [term, description] of RUBRIC) {
    target.append(el("dt", "", term), el("dd", "", description));
  }
}

function renderDetail(trail) {
  const panel = $("detail-view");
  panel.replaceChildren();
  panel.className = "detail";

  const nav = el("div", "detail-nav");
  const back = el("button", "back-button", "← All trails");
  back.type = "button";
  back.addEventListener("click", clearSelection);
  const share = el("button", "button secondary share-button", "Copy Shareable Link");
  share.type = "button";
  share.addEventListener("click", () => copyShareLink(share));
  nav.append(back, share);

  const region = el("div", "region-tag");
  region.style.setProperty("--region-color", REGIONS[trail.region].color);
  region.append(el("span", "dot"), document.createTextNode(trail.region));
  const heading = el("h2", "", trail.name);
  heading.tabIndex = -1;
  heading.id = "detail-heading";

  const stats = el("dl", "stats");
  for (const [label, value] of [
    [distanceInfo(trail).loop ? "One-way to loop midpoint" : "One-way distance", formatMiles(distanceInfo(trail).oneWay) + " miles"],
    [distanceInfo(trail).loop ? "Round-trip (full loop)" : "Round-trip distance", formatMiles(trail.distance_miles) + " miles"],
    ["Elevation gain", trail.elevation_gain_ft.toLocaleString("en-US") + " ft"],
    ["Typical crowds", capitalize(trail.crowd_level)],
    ["Access from Oakland", trail.access_mode.map(capitalize).join(", ")]
  ]) {
    const stat = el("div", "stat");
    stat.append(el("dt", "", label), el("dd", "", value));
    stats.append(stat);
  }

  panel.append(nav, region, heading, stats);
  panel.append(el("p", "small-note", distanceInfo(trail).loop
    ? "Loop trail: you return to the start by a different path. The one-way number is halfway around the loop."
    : "Out-and-back trail: hike to the turnaround point, then return the same way."));
  if (trail.access_notes) panel.append(el("p", "small-note", trail.access_notes));

  // Red safety box: show every hazard stored for this trail.
  if (trail.hazards.length) {
    const hazard = el("section", "hazard-box");
    hazard.setAttribute("aria-label", "Trail hazards and safety");
    const title = el("h3");
    const icon = el("span", "warning-icon", "!");
    icon.setAttribute("aria-hidden", "true");
    title.append(icon, document.createTextNode("Trail hazards & safety"));
    const list = el("ul");
    for (const item of trail.hazards) list.append(el("li", "", item));
    hazard.append(title, list);

    const note = el("p", "hazard-note", "These are general, seasonal warnings, not live alerts. ");
    if (isCoastalTrail(trail)) {
      note.append(
        externalLink("https://cdph.ca.gov/ceh/drsem/emb/shellfish/annual-mussel-quarantine/", "Check current CDPH shellfish information"),
        document.createTextNode(" and the official park page before you go.")
      );
    } else {
      note.append(
        externalLink(trail.external_link, "Check the official park page"),
        document.createTextNode(" before you go.")
      );
    }
    hazard.append(note);
    panel.append(hazard);
  }

  // Route selector
  const routeSection = detailSection(trail.routes.length > 1 ? "Choose a route" : "Route");
  const options = el("div", "route-options");

  function routeButton(value, route) {
    const button = el("button", "route-option");
    button.type = "button";
    button.dataset.route = value;
    button.setAttribute("aria-pressed", String(state.routeChoice === value));

    const swatch = el("span", "route-swatch");
    const body = el("span");
    if (route) {
      swatch.style.background = routeColor(route);
      body.append(
        el("span", "route-name", route.name),
        el("span", "route-meta", route.type === "loop" ? "Loop (" + formatMiles(route.miles) + " mi total)" : "Out and back"),
        el("span", "route-meta route-distances", distanceSummary(route)),
        el("span", "route-notes", route.notes)
      );
    } else {
      swatch.style.background = "linear-gradient(90deg, " +
        trail.routes.map(routeColor).join(", ") + ")";
      body.append(el("span", "route-name", "Show both routes"));
    }
    button.append(swatch, body);
    button.addEventListener("click", () => {
      state.routeChoice = value;
      writeURL();
      for (const option of options.querySelectorAll("button")) {
        option.setAttribute("aria-pressed", String(option.dataset.route === value));
      }
      renderMap();
      fitToCurrentView();
    });
    return button;
  }

  if (trail.routes.length > 1) options.append(routeButton("all", null));
  trail.routes.forEach((route, index) => options.append(routeButton(String(index), route)));
  routeSection.append(
    options,
    el("p", "small-note", "Above stats describe the main route. Map lines and distances are approximate; use an official park map to navigate.")
  );
  panel.append(routeSection);

  const content = el("section", "detail-section content-box");
  const scoreRow = el("div", "score-row");
  scoreRow.append(
    el("h3", "", "Content creation"),
    el("span", "score", trail.content_score + " / 5")
  );
  const meter = el("div", "meter");
  meter.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= 5; i++) {
    meter.append(el("span", i <= trail.content_score ? "filled" : ""));
  }
  const rubric = el("details", "rubric");
  rubric.style.marginTop = "10px";
  rubric.append(el("summary", "", "View scoring guide"));
  const dl = el("dl", "rubric-list");
  renderRubric(dl);
  rubric.append(dl);
  content.append(scoreRow, meter, el("p", "", trail.content_notes), rubric);
  panel.append(content);

  const wildlife = detailSection("Wildlife you may see");
  for (const animal of trail.wildlife) wildlife.append(el("span", "tag", capitalize(animal)));
  wildlife.append(el("p", "small-note", "Sightings vary by season and are never guaranteed."));
  panel.append(wildlife);

  const trees = detailSection("Trees to spot");
  for (const tree of trail.trees || []) {
    const button = el("button", "tag tree-tag", tree);
    button.type = "button";
    button.title = "Show trails where you may find " + tree;
    button.setAttribute("aria-label", "Show trails with " + tree);
    button.addEventListener("click", () => {
      state.selectedId = "";
      state.routeChoice = "all";
      setFilter("tree", tree);
      scrollSidebarToTop();
    });
    trees.append(button);
  }
  trees.append(el("p", "small-note", "Trees found in or around this park; exact species vary along the trail. Select a tree to find other trails where it grows."));
  panel.append(trees);

  panel.append(externalLink(trail.external_link, "Visit official park page ↗", "button primary official-link"));
}

function render() {
  syncControls();
  renderList();
  const selected = state.trails.find((trail) => trail.id === state.selectedId);
  $("browse-view").hidden = Boolean(selected);
  $("detail-view").hidden = !selected;
  if (selected) renderDetail(selected);
  else $("detail-view").replaceChildren();
  renderMap();
  document.title = (selected ? selected.name + " | " : "") + "NorCal Hiking Map";
}

function scrollSidebarToTop() {
  $("sidebar").scrollTop = 0;
  if (window.matchMedia("(max-width: 760px)").matches) {
    window.scrollTo({ top: 0, behavior: "auto" });
  }
}

function selectTrail(id) {
  if (state.selectedId !== id) state.routeChoice = "all";
  state.selectedId = id;
  writeURL();
  render();
  fitToCurrentView();
  scrollSidebarToTop();
  $("detail-heading").focus({ preventScroll: true });
}

function clearSelection() {
  const previous = state.selectedId;
  state.selectedId = "";
  state.routeChoice = "all";
  writeURL();
  render();
  fitToCurrentView();
  const card = [...$("trail-list").querySelectorAll(".trail-card")]
    .find((item) => item.dataset.trail === previous);
  if (card) card.focus({ preventScroll: true });
}

/* ---------- Sharing ---------- */

async function copyShareLink(button) {
  writeURL();
  const url = window.location.href;
  let copied = false;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch {
    // Fall back to the older copy method below.
  }

  if (!copied) {
    const input = el("textarea");
    input.value = url;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.append(input);
    input.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    input.remove();
    button.focus({ preventScroll: true });
  }

  if (copied) {
    $("share-fallback").hidden = true;
    button.textContent = "Copied!";
    $("status").textContent = "Shareable link copied.";
    clearTimeout(button.copyTimer);
    button.copyTimer = setTimeout(() => {
      button.textContent = "Copy Shareable Link";
    }, 1800);
  } else {
    $("share-fallback").hidden = false;
    $("share-input").value = url;
    $("share-input").focus();
    $("share-input").select();
  }
}

/* ---------- Setup ---------- */

function connectControls() {
  for (const [id, key] of [
    ["region-filter", "region"],
    ["crowd-filter", "crowd"],
    ["access-filter", "access"]
  ]) {
    $(id).addEventListener("click", (event) => {
      const button = event.target.closest("button[data-value]");
      if (button) setFilter(key, button.dataset.value);
    });
  }

  // "input" fires continuously while the slider moves.
  $("elevation-filter").addEventListener("input", (event) => {
    const value = event.target.value;
    setFilter("max_elevation", value === "1500" ? "" : value);
  });
  $("content-filter").addEventListener("change", (event) => setFilter("min_content", event.target.value));
  $("wildlife-filter").addEventListener("change", (event) => setFilter("wildlife", event.target.value));
  $("tree-filter").addEventListener("change", (event) => setFilter("tree", event.target.value));

  let searchTimer;
  $("search-filter").addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    state.filters.q = event.target.value;
    writeURL();
    render();
    // Wait until typing pauses before moving the map.
    searchTimer = setTimeout(fitToCurrentView, 350);
  });
  $("reset-filters").addEventListener("click", () => {
    clearTimeout(searchTimer);
    resetFilters();
  });
  document.getElementById("trail-list").addEventListener("click", (event) => {
    if (event.target.closest(".empty button")) clearTimeout(searchTimer);
  });

  for (const button of $("browse-view").querySelectorAll(".share-button")) {
    button.addEventListener("click", () => copyShareLink(button));
  }

  // Build the wildlife dropdown dynamically from the JSON data.
  for (const animal of allWildlife()) {
    const option = el("option", "", capitalize(animal));
    option.value = animal;
    $("wildlife-filter").append(option);
  }
  for (const tree of allTrees()) {
    const option = el("option", "", tree);
    option.value = tree;
    $("tree-filter").append(option);
  }
  renderRubric(document.querySelector(".rubric-list"));

  const legend = $("map-legend");
  legend.append(el("strong", "", "Regions"));
  for (const [name, info] of Object.entries(REGIONS)) {
    const item = el("div", "legend-item");
    const dot = el("span", "dot");
    dot.style.setProperty("--region-color", info.color);
    item.append(dot, document.createTextNode(name));
    legend.append(item);
  }
  legend.append(el("div", "legend-extra", "S = start · E = end"));
  // Prevent clicks on the legend from interacting with the map underneath.
  if (typeof L !== "undefined") {
    L.DomEvent.disableClickPropagation(legend);
    L.DomEvent.disableScrollPropagation(legend);
  }

  // On smaller screens, start with the filters collapsed to leave room for trails.
  if (window.matchMedia("(max-width: 760px)").matches) {
    $("filters-panel").open = false;
  }

  window.addEventListener("popstate", () => {
    readURL();
    render();
    fitToCurrentView();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.selectedId) clearSelection();
  });
}

async function init() {
  createMap();
  try {
    // fetch downloads the JSON file; response.json turns it into JavaScript objects.
    const response = await fetch("trails.json");
    if (!response.ok) throw new Error("Could not load trails.json (" + response.status + ")");
    state.trails = await response.json();
    connectControls();
    readURL();
    writeURL();
    render();
    fitToCurrentView();
  } catch (error) {
    console.error(error);
    $("results-count").textContent = "Unable to load trails";
    const message = window.location.protocol === "file:"
      ? "Browsers block trail data when this file is opened directly. Run a local web server in the project folder, such as python3 -m http.server 8000, then open http://localhost:8000."
      : "Please check your connection and refresh the page.";
    $("trail-list").replaceChildren(el("div", "empty", message));
  }
}

init();
