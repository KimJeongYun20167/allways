
"use strict";

/* AllWays v2.1 - Terrain-aware routing */

(() => {

  const PARK = {
    name: "Yurim Park",
    lat: 36.36096,
    lon: 127.35771,
    radius: 450
  };

  const GREEN = "#285C43";

  const CDN = [
    "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/",
    "https://unpkg.com/leaflet@1.9.4/dist/"
  ];

  const ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  const $ = id => document.getElementById(id);

  let homeMap;
  let resultMap;
  let gpsMarker;
  let paths = [];
  let routes = [];
  let loadingPromise;
  let libraryPromise;
  let slopePromise;

  let terrainError = "";
  let routeError = "";

  // =====================================
  // Network
  // =====================================

  async function fetchJSON(url, timeout = 25000) {

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      timeout
    );

    try {

      const response = await fetch(url, {
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }

      return await response.json();

    } finally {
      clearTimeout(timer);
    }
  }

  function loadResource(url, type) {

    return new Promise((resolve, reject) => {

      const element = document.createElement(
        type === "css" ? "link" : "script"
      );

      if (type === "css") {
        element.rel = "stylesheet";
        element.href = url;
      } else {
        element.src = url;
      }

      const timer = setTimeout(() => {
        element.remove();
        reject(new Error("Resource timeout"));
      }, 15000);

      element.onload = () => {
        clearTimeout(timer);
        resolve();
      };

      element.onerror = () => {
        clearTimeout(timer);
        element.remove();
        reject(new Error("Resource unavailable"));
      };

      document.head.appendChild(element);

    });
  }

  function loadLeaflet() {

    if (!libraryPromise) {

      libraryPromise = (async () => {

        for (const cdn of CDN) {

          try {

            await loadResource(
              cdn + "leaflet.css", "css"
            );

            if (!window.L) {

              await loadResource(
                cdn + "leaflet.js", "js"
              );

            }

            if (window.L) return;

          } catch (error) {
            console.warn(error);
          }
        }

        throw new Error("Map library unavailable");

      })().catch(error => {
        libraryPromise = null;
        throw error;
      });
    }

    return libraryPromise;
  }

  function loadSlope() {

    if (window.AllWaysSlope) {
      return Promise.resolve();
    }

    if (!slopePromise) {

      slopePromise = loadResource(
        "./slope.js?v=2.1", "js"
      ).then(() => {

        if (!window.AllWaysSlope) {
          throw new Error("Slope module unavailable");
        }

      }).catch(error => {
        slopePromise = null;
        throw error;
      });
    }

    return slopePromise;
  }

  // =====================================
  // Geographic calculations
  // =====================================

  function distance(a, b) {

    const rad = Math.PI / 180;

    const h =
      Math.sin((b[0] - a[0]) * rad / 2) ** 2 +
      Math.cos(a[0] * rad) *
      Math.cos(b[0] * rad) *
      Math.sin((b[1] - a[1]) * rad / 2) ** 2;

    return 12742000 *
      Math.asin(Math.sqrt(Math.min(1, h)));
  }

  function lengthOf(points) {

    let total = 0;

    for (let i = 1; i < points.length; i++) {
      total += distance(points[i - 1], points[i]);
    }

    return total;
  }

  // =====================================
  // Base map
  // =====================================

  function createMap(element) {

    const map = L.map(element, {
      scrollWheelZoom: false,
      touchZoom: true,
      maxZoom: 19
    }).setView([PARK.lat, PARK.lon], 17);

    L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }
    ).addTo(map);

    return map;
  }

  // =====================================
  // Home interface
  // =====================================

  function createInterface() {

    const home = $("home");

    if (!home) return;

    const field = home.querySelector(".field-group");

    if (!field) return;

    for (const id of [
      "start-select", "destination-select"
    ]) {

      const element = $(id);

      if (element) {
        element.closest(".select-wrap").hidden = true;
      }

      const label = home.querySelector(
        `label[for="${id}"]`
      );

      if (label) label.hidden = true;
    }

    const visual = home.querySelector(".park-visual");

    if (visual) visual.hidden = true;

    const panel = document.createElement("section");

    panel.id = "aw21-park-panel";

    panel.innerHTML = `
      <div style="margin:24px 0 16px">
        <h2>Yurim Park</h2>
        <p style="font-size:13px">
          Daejeon, South Korea
        </p>
      </div>

      <div id="aw21-map"
        style="
          width:100%;
          height:360px;
          border:1px solid #d7dfd5;
          border-radius:8px;
          overflow:hidden;
          z-index:1">
      </div>

      <div style="
        display:flex;
        flex-wrap:wrap;
        gap:8px;
        margin:12px 0">

        <button class="secondary-button"
          id="aw21-gps">
          My Location
        </button>

        <button class="secondary-button"
          id="aw21-retry">
          Reload Paths
        </button>

      </div>

      <p id="aw21-status"
        role="status"
        style="font-size:13px">
        Loading map...
      </p>

      <div id="aw21-routes"></div>

      <p style="font-size:12px">
        Terrain source: NGII 1:1,000 maps,
        interpolated 5 m grid.
        Route gradients are estimates.
      </p>
    `;

    field.insertAdjacentElement("afterend", panel);

    $("aw21-gps").onclick = locate;

    $("aw21-retry").onclick = async () => {

      if (loadingPromise) return;

      try {
        await initializeMap();
        await loadPaths();
      } catch (error) {
        status(error.message);
      }
    };

    const notice = home.querySelector(".notice p");

    if (notice) {
      notice.textContent =
        "Explore automatically generated walking " +
        "courses using mapped paths and terrain estimates.";
    }

    const helper = $("preferences")
      ?.querySelector(".helper-text");

    if (helper) {
      helper.textContent =
        "Routes are calculated from mapped walking paths " +
        "and the local terrain model.";
    }
  }

  function status(message) {

    const element = $("aw21-status");

    if (element) {
      element.textContent = message;
    }
  }

  // =====================================
  // OpenStreetMap walking path data
  // =====================================

  async function queryPaths() {

    const query = `
      [out:json][timeout:20];

      way["highway"~
        "^(footway|path|pedestrian|steps|track)$"]
        (around:${PARK.radius},${PARK.lat},${PARK.lon});

      out geom;
    `;

    for (const endpoint of ENDPOINTS) {

      try {

        const data = await fetchJSON(
          endpoint + "?data=" +
          encodeURIComponent(query)
        );

        if (
          !Array.isArray(data.elements) ||
          data.remark
        ) {
          throw new Error("Incomplete path data");
        }

        return data.elements;

      } catch (error) {
        console.warn(error);
      }
    }

    throw new Error(
      "Walking path server unavailable. Please retry."
    );
  }

  // =====================================
  // Build walking network
  // =====================================

  function generateRoutes() {

    const graph = new Map();

    const keyOf = p =>
      p.map(v => v.toFixed(7)).join(",");

    function addNode(p) {

      const key = keyOf(p);

      if (!graph.has(key)) {

        graph.set(key, {
          point: p,
          edges: []
        });

      }

      return key;
    }

    for (const path of paths) {

      for (let i = 1; i < path.points.length; i++) {

        const a = path.points[i - 1];
        const b = path.points[i];

        const ka = addNode(a);
        const kb = addNode(b);

        const d = distance(a, b);

        if (ka === kb || d <= 0) continue;

        graph.get(ka).edges.push({
          to: kb,
          distance: d,
          tags: path.tags
        });

        graph.get(kb).edges.push({
          to: ka,
          distance: d,
          tags: path.tags
        });

      }
    }

    if (!graph.size) return [];

    const center = [PARK.lat, PARK.lon];

    const start = [...graph.keys()].sort(
      (a, b) =>
        distance(graph.get(a).point, center) -
        distance(graph.get(b).point, center)
    )[0];

    const distances = new Map([[start, 0]]);
    const previous = new Map();
    const visited = new Set();

    // Dijkstra shortest-path algorithm

    while (true) {

      let current = null;
      let best = Infinity;

      for (const [key, value] of distances) {

        if (!visited.has(key) && value < best) {
          current = key;
          best = value;
        }

      }

      if (current === null || best > 900) break;

      visited.add(current);

      for (const edge of graph.get(current).edges) {

        const next = best + edge.distance;

        if (
          next <
          (distances.get(edge.to) ?? Infinity)
        ) {

          distances.set(edge.to, next);

          previous.set(edge.to, {
            from: current,
            tags: edge.tags
          });

        }

      }
    }

    const destinations = [...distances.entries()]
      .filter(([key, d]) =>
        visited.has(key) && d >= 50 && d <= 850
      );

    const used = new Set();
    const generated = [];

    [150, 280, 430].forEach((target, index) => {

      const candidates = destinations
        .filter(([key]) => !used.has(key))
        .sort((a, b) =>
          Math.abs(a[1] - target) -
          Math.abs(b[1] - target)
        );

      if (!candidates.length) return;

      const [goal] = candidates[0];

      used.add(goal);

      const points = [];

      let cursor = goal;
      let steps = false;
      let verifiedNoSteps = true;

      while (cursor) {

        points.push(graph.get(cursor).point);

        if (cursor === start) break;

        const edge = previous.get(cursor);

        if (!edge) return;

        if (edge.tags.highway === "steps") {
          steps = true;
        }

        if (
          edge.tags.highway === "steps" ||
          edge.tags.steps !== "no"
        ) {
          verifiedNoSteps = false;
        }

        cursor = edge.from;
      }

      points.reverse();

      if (points.length < 2) return;

      generated.push({

        id: ["A", "B", "C"][index],

        name: "Route " + ["A", "B", "C"][index],

        description: [
          "Short Walk",
          "Medium Walk",
          "Long Walk"
        ][index],

        points,

        distance: lengthOf(points),

        steps: steps
          ? true
          : verifiedNoSteps
            ? false
            : null

      });

    });

    return generated;
  }

  // =====================================
  // Load paths and local terrain
  // =====================================

  function loadPaths() {

    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {

      routeError = "";
      terrainError = "";

      status("Loading walking path network...");

      try {

        const elements = await queryPaths();

        paths = elements
          .filter(e =>
            Array.isArray(e.geometry) &&
            e.geometry.length >= 2 &&
            !["private", "no"].includes(e.tags?.access) &&
            !["private", "no"].includes(e.tags?.foot)
          )
          .map(e => ({
            tags: e.tags || {},
            points: e.geometry.map(
              p => [p.lat, p.lon]
            )
          }))
          .filter(p =>
            p.points.every(
              xy => xy.every(Number.isFinite)
            )
          );

        routes = generateRoutes();

        if (!routes.length) {

          throw new Error(
            "No connected walking courses were generated."
          );

        }

        status(
          `${paths.length} mapped paths found. ` +
          "Analyzing local terrain..."
        );

        try {

          await loadSlope();

          routes = await window.AllWaysSlope
            .analyzeRoutes(routes);

        } catch (error) {

          terrainError = error.message;

          console.error("Terrain analysis:", error);

        }

        renderHomeRoutes();

        status(
          terrainError
            ? `${routes.length} courses found. ` +
              `Terrain unavailable: ${terrainError}`
            : `${routes.length} courses ready. ` +
              "Local terrain analysis completed."
        );

      } catch (error) {

        routeError = error.message;
        routes = [];

        status(routeError);

      }

    })().finally(() => {
      loadingPromise = null;
    });

    return loadingPromise;
  }

  // =====================================
  // Route display
  // =====================================

  let homeLayer;

  function renderHomeRoutes() {

    if (homeMap) {

      if (homeLayer) homeLayer.remove();

      homeLayer = L.layerGroup().addTo(homeMap);

      paths.forEach(path => {

        L.polyline(path.points, {
          color: "#849180",
          weight: 3,
          opacity: 0.7
        }).addTo(homeLayer);

      });

      routes.forEach((route, index) => {

        L.polyline(route.points, {
          color: [
            "#D57932",
            "#C4A020",
            GREEN
          ][index],
          weight: 5
        }).addTo(homeLayer)
          .bindTooltip(route.name);

      });
    }

    const panel = $("aw21-routes");

    if (!panel) return;

    panel.replaceChildren();

    routes.forEach(route => {

      const item = document.createElement("div");

      item.style.cssText =
        "padding:15px 0;" +
        "border-bottom:1px solid #d7dfd5";

      const grade = route.slope?.averageGrade;

      item.innerHTML = `
        <strong>${route.name}</strong>

        <p style="font-size:13px">
          ${route.description} ·
          ${Math.round(route.distance)} m
        </p>

        <small>
          Estimated average grade:
          ${
            Number.isFinite(grade)
              ? grade.toFixed(1) + "%"
              : "Unknown"
          }
        </small>
      `;

      panel.appendChild(item);

    });
  }

  function readPreferences() {

    const prefs = {};

    document.querySelectorAll("[data-pref]")
      .forEach(input => {
        prefs[input.dataset.pref] = input.checked;
      });

    prefs.priority = document.querySelector(
      'input[name="priority"]:checked'
    )?.value || "shortest";

    return prefs;
  }

  // =====================================
  // Recommendation
  // =====================================

  function resultMessage(title, message, retry) {

    const container = $("recommendation")
      ?.querySelector(".map-placeholder");

    if (!container) return;

    container.replaceChildren();

    const heading = document.createElement("h2");
    heading.textContent = title;

    const text = document.createElement("p");
    text.textContent = message;

    container.append(heading, text);

    if (retry) {

      const button = document.createElement("button");

      button.className = "secondary-button";
      button.textContent = "Retry analysis";

      button.onclick = findRoute;

      container.appendChild(button);
    }
  }

  async function findRoute() {

    showScreen("recommendation");

    const screen = $("recommendation");

    const container = screen.querySelector(
      ".map-placeholder"
    );

    if (resultMap) {
      resultMap.remove();
      resultMap = null;
    }

    container.style.cssText =
      "display:block;background:transparent;" +
      "border:0;padding:0;text-align:left";

    const navigation = screen.querySelector(
      ".primary-button"
    );

    if (navigation) {
      navigation.disabled = true;
    }

    const stats = screen.querySelector(".route-stats");

    if (stats) stats.hidden = true;

    const notice = screen.querySelector(".notice p");

    if (notice) {

      notice.textContent =
        "Terrain estimates do not certify accessibility.";

    }

    resultMessage(
      "Analyzing routes...",
      "Loading mapped paths and local terrain.",
      false
    );

    try {

      if (loadingPromise) {

        await loadingPromise;

      } else if (!routes.length || terrainError) {

        await loadPaths();

      }

      if (screen.hidden) return;

      if (!routes.length) {

        resultMessage(
          "Path data unavailable",
          routeError || "No connected paths found.",
          true
        );

        return;
      }

      const prefs = readPreferences();

      if (prefs.lowSlope && terrainError) {

        resultMessage(
          "Terrain analysis unavailable",
          terrainError,
          true
        );

        return;
      }

      let route;

      if (window.AllWaysSlope) {

        route = window.AllWaysSlope.recommend(
          routes, prefs
        );

      } else {

        route = routes
          .filter(r =>
            !prefs.lowSlope &&
            !prefs.avoidUneven &&
            (!prefs.noStairs || r.steps === false)
          )
          .sort((a, b) => a.distance - b.distance)[0];

      }

      if (!route) {

        let message =
          "No course has enough information " +
          "to satisfy the selected conditions.";

        if (prefs.noStairs) {
          message += " Stair-free access is not verified.";
        }

        if (prefs.avoidUneven) {
          message += " Surface data is not verified.";
        }

        if (prefs.lowSlope) {
          message += " Complete terrain coverage is required.";
        }

        resultMessage(
          "No verified matching route",
          message,
          false
        );

        return;
      }

      container.innerHTML = `
        <h2>${route.name}</h2>

        <p>${route.description}</p>

        <div id="aw21-result-map"
          style="
            height:340px;
            border-radius:8px;
            overflow:hidden;
            z-index:1">
        </div>

        <div style="margin:16px 0">
          <strong>
            ${Math.round(route.distance)} m
          </strong>
          ·
          ${Math.ceil(route.distance / 55)} min
        </div>

        <div id="aw21-slope-panel"></div>

        <p style="font-size:12px">
          Automatically generated walking course.
          Not a field-surveyed or certified route.
        </p>
      `;

      $("route-start").textContent = PARK.name;

      $("route-destination").textContent = route.name;

      const summary = $("preference-summary");

      if (summary) {

        summary.replaceChildren();

        Object.entries(prefs).forEach(([key, value]) => {

          if (value !== true) return;

          const row = document.createElement("p");

          const label = {
            lowSlope: "Low Slope Route",
            noStairs: "No Stairs",
            shade: "Shade Route",
            restStops: "Include Rest Stops",
            widerPaths: "Wider Paths",
            avoidUneven: "Avoid Uneven Surfaces"
          }[key];

          const evaluated =
            key === "lowSlope" ||
            key === "noStairs";

          row.textContent =
            label + ": " +
            (evaluated ? "Evaluated" : "Not evaluated");

          summary.appendChild(row);

        });
      }

      if (route.slope && window.AllWaysSlope) {

        window.AllWaysSlope.renderPanel(
          $("aw21-slope-panel"),
          route
        );

      }

      await loadLeaflet();

      if (
        screen.hidden ||
        !$("aw21-result-map")
      ) return;

      resultMap = createMap("aw21-result-map");

      const layer = L.layerGroup().addTo(resultMap);

      if (route.slope && window.AllWaysSlope) {

        window.AllWaysSlope.drawSlope(
          layer, route, true
        );

      } else {

        L.polyline(route.points, {
          color: GREEN,
          weight: 6
        }).addTo(layer);

      }

      resultMap.fitBounds(
        L.latLngBounds(route.points),
        { padding: [25, 25], maxZoom: 19 }
      );

      requestAnimationFrame(() => {
        resultMap?.invalidateSize();
      });

    } catch (error) {

      resultMessage(
        "Route analysis failed",
        error.message,
        true
      );

      console.error(error);
    }
  }

  // =====================================
  // GPS
  // =====================================

  function locate() {

    if (!navigator.geolocation || !homeMap) {

      status("Location service unavailable.");
      return;

    }

    status("Finding your location...");

    navigator.geolocation.getCurrentPosition(

      position => {

        const point = [
          position.coords.latitude,
          position.coords.longitude
        ];

        if (gpsMarker) gpsMarker.remove();

        gpsMarker = L.circleMarker(point, {
          radius: 8,
          color: "#ffffff",
          fillColor: "#387ECF",
          fillOpacity: 1,
          weight: 3
        }).addTo(homeMap);

        homeMap.setView(point, 18);

        status(
          "Location accuracy: approximately " +
          Math.round(position.coords.accuracy) +
          " m"
        );

      },

      error => {
        status("Location unavailable: " + error.message);
      },

      {
        enableHighAccuracy: true,
        timeout: 15000
      }
    );
  }

  // =====================================
  // Initialization
  // =====================================

  async function initializeMap() {

    await loadLeaflet();

    if (!homeMap) {

      homeMap = createMap("aw21-map");

    }

    requestAnimationFrame(() => {
      homeMap?.invalidateSize();
    });
  }

  async function initialize() {

    createInterface();

    const button = $("find-button");

    if (button) {

      button.onclick = async () => {

        if (typeof saveState === "function") {
          saveState();
        }

        await findRoute();
      };

    }

    const observer = new MutationObserver(() => {

      if (!$("home").hidden) {

        requestAnimationFrame(() => {
          homeMap?.invalidateSize();
        });

      }

    });

    observer.observe($("home"), {
      attributes: true,
      attributeFilter: ["hidden"]
    });

    const version = document.querySelector(
      ".menu-about small"
    );

    if (version) {
      version.textContent = "AllWays · v2.1";
    }

    try {

      await initializeMap();
      await loadPaths();

    } catch (error) {

      status(error.message);
      console.error(error);

    }
  }

  initialize();

})();
