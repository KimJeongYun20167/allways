
"use strict";

/*
 * AllWays v1.8
 * Yurim Park Presentation Prototype
 *
 * Real map and mapped walking paths
 * Automatic demonstration route selection
 * GPS / DEM / vegetation
 *
 * No user route editing.
 */

(() => {

  const PARK = {
    name: "Yurim Park",
    lat: 36.36096,
    lon: 127.35771,
    zoom: 17,
    radius: 450
  };

  const COLORS = {
    green: "#285C43",
    orange: "#D57932",
    yellow: "#C4A020",
    blue: "#387ECF",
    path: "#74846E"
  };

  const ROUTE_TYPES = [

    {
      id: "A",
      name: "Route A",
      description: "Short Walk",
      color: COLORS.orange
    },

    {
      id: "B",
      name: "Route B",
      description: "Leisure Walk",
      color: COLORS.yellow
    },

    {
      id: "C",
      name: "Route C",
      description: "Scenic Walk",
      color: COLORS.green
    }
  ];

  const CDN = [

    "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/",

    "https://unpkg.com/leaflet@1.9.4/dist/"
  ];

  const OVERPASS = [

    "https://overpass-api.de/api/interpreter",

    "https://overpass.kumi.systems/api/interpreter"
  ];

  const ATTRIBUTION =

    '&copy; <a href="https://www.openstreetmap.org/copyright">' +
    'OpenStreetMap contributors</a>';

  const $ = id =>
    document.getElementById(id);

  let map = null;
  let resultMap = null;

  let pathLayer = null;
  let routeLayer = null;
  let resultLayer = null;

  let baseLayer = null;
  let resultBaseLayer = null;

  let gpsMarker = null;
  let gpsCircle = null;

  let osmPaths = [];
  let routes = [];

  let selectedRoute = null;
  let recommendation = null;

  let loading = false;
  let libraryPromise = null;

  let watchId = null;
  let locationToken = 0;
  let position = null;
  let centerOnNextLocation = false;

  let conditionsLoading = false;
  let lastConditionRequest = 0;
  let lastPathRequest = 0;

  /* ==============================
     Network requests
  ============================== */

  async function fetchJSON(url, timeout = 22000) {

    const controller =
      new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      timeout
    );

    try {

      const response = await fetch(url, {

        signal: controller.signal,

        credentials: "omit"
      });

      if (!response.ok) {

        throw new Error(
          "HTTP " + response.status
        );
      }

      return await response.json();

    } finally {

      clearTimeout(timer);
    }
  }

  async function queryOSM(query) {

    for (const endpoint of OVERPASS) {

      try {

        const result = await fetchJSON(

          endpoint + "?data=" +

          encodeURIComponent(query),

          25000
        );

        if (
          result.remark ||
          !Array.isArray(result.elements)
        ) {

          throw new Error(
            "Incomplete OSM response"
          );
        }

        return result.elements;

      } catch (error) {

        console.warn(
          "OSM request failed",
          error
        );
      }
    }

    throw new Error(
      "OSM data unavailable"
    );
  }

  /* ==============================
     Leaflet library
  ============================== */

  function loadResource(url, type) {

    return new Promise(
      (resolve, reject) => {

        const element =
          document.createElement(

            type === "css"
              ? "link"
              : "script"
          );

        if (type === "css") {

          element.rel = "stylesheet";
          element.href = url;

        } else {

          element.src = url;
        }

        const timer = setTimeout(() => {

          element.remove();

          reject(
            new Error("Resource timeout")
          );

        }, 15000);

        element.onload = () => {

          clearTimeout(timer);
          resolve();
        };

        element.onerror = () => {

          clearTimeout(timer);

          element.remove();

          reject(
            new Error("Resource unavailable")
          );
        };

        document.head.appendChild(
          element
        );
      }
    );
  }

  function loadLeaflet() {

    if (!libraryPromise) {

      libraryPromise = (async () => {

        for (const cdn of CDN) {

          try {

            await loadResource(
              cdn + "leaflet.css",
              "css"
            );

            if (!window.L) {

              await loadResource(
                cdn + "leaflet.js",
                "js"
              );
            }

            if (window.L) {

              return window.L;
            }

          } catch (error) {

            console.warn(error);
          }
        }

        throw new Error(
          "Map library unavailable"
        );

      })().catch(error => {

        libraryPromise = null;

        throw error;
      });
    }

    return libraryPromise;
  }

  /* ==============================
     Geographic calculations
  ============================== */

  function distance(a, b) {

    const rad = Math.PI / 180;

    const dLat =
      (b[0] - a[0]) * rad;

    const dLon =
      (b[1] - a[1]) * rad;

    const h =

      Math.sin(dLat / 2) ** 2 +

      Math.cos(a[0] * rad) *

      Math.cos(b[0] * rad) *

      Math.sin(dLon / 2) ** 2;

    return 6371000 * 2 *

      Math.asin(
        Math.sqrt(Math.min(1, h))
      );
  }

  function lengthOf(points) {

    let total = 0;

    for (
      let i = 1;
      i < points.length;
      i++
    ) {

      total += distance(
        points[i - 1],
        points[i]
      );
    }

    return total;
  }

  function formatDistance(meters) {

    return meters >= 1000

      ? (meters / 1000).toFixed(2) + " km"

      : Math.round(meters) + " m";
  }

  /* ==============================
     Interface
  ============================== */

  function createInterface() {

    const home = $("home");

    if (!home ||
        $("environment-section")) {

      return false;
    }

    const fields =
      home.querySelector(".field-group");

    if (!fields) return false;

    /*
     * The destination is not manually
     * specified in this prototype.
     */

    [
      "start-select",
      "destination-select"

    ].forEach(id => {

      const input = $(id);

      if (input) {

        input.closest(".select-wrap")
          ?.setAttribute("hidden", "");

        document.querySelector(
          'label[for="' + id + '"]'
        )?.setAttribute("hidden", "");
      }
    });

    const section =
      document.createElement("section");

    section.id = "environment-section";

    section.innerHTML = `

      <div class="aw18-title">

        <div>
          <h2>Yurim Park</h2>
          <p>Daejeon, South Korea</p>
        </div>

        <span>Demo</span>

      </div>

      <div class="aw18-map-frame">

        <div
          id="aw18-map"
          aria-label="Interactive map of Yurim Park">
        </div>

        <div class="aw18-map-buttons">

          <button
            id="aw18-park"
            aria-label="Center map on Yurim Park">

            Park

          </button>

          <button
            id="aw18-location"
            aria-label="Show my location">

            <svg viewBox="0 0 24 24"
                 fill="none"
                 stroke="currentColor"
                 stroke-width="1.7"
                 aria-hidden="true">

              <circle cx="12" cy="12" r="7"/>
              <circle cx="12" cy="12" r="2"/>
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>

            </svg>

          </button>

        </div>

      </div>

      <p id="aw18-map-status"
         class="aw18-note"
         role="status">

        Loading park map...

      </p>

      <button
        id="aw18-retry"
        class="text-button"
        hidden>

        Reload map data

      </button>

      <div id="aw18-route-list"></div>

      <p class="aw18-note">
        Demo walking courses are generated
        from mapped path segments.
        They are not verified survey tracks.
      </p>

      <details class="aw18-details">

        <summary>Location services</summary>

        <div class="aw18-actions">

          <button
            class="secondary-button"
            id="aw18-gps-once">

            My location

          </button>

          <button
            class="secondary-button"
            id="aw18-gps-live">

            Live tracking

          </button>

        </div>

        <button
          class="secondary-button"
          id="aw18-gps-stop"
          hidden>

          Stop tracking

        </button>

        <p id="aw18-gps-status"
           class="aw18-note"
           role="status">

          Location is not enabled.

        </p>

        <p class="aw18-note">
          Location is not stored.
          Centering the map on your position
          requests map tiles for that area.
        </p>

      </details>

      <details class="aw18-details">

        <summary>Park conditions</summary>

        <button
          class="secondary-button"
          id="aw18-conditions">

          Load environmental data

        </button>

        <dl class="aw18-data">

          <div>
            <dt>Elevation</dt>
            <dd id="aw18-elevation">—</dd>
          </div>

          <div>
            <dt>Terrain grade</dt>
            <dd id="aw18-grade">—</dd>
          </div>

          <div>
            <dt>DEM resolution</dt>
            <dd>90 m</dd>
          </div>

          <div>
            <dt>Mapped vegetation</dt>
            <dd id="aw18-trees">—</dd>
          </div>

          <div>
            <dt>Shade potential</dt>
            <dd id="aw18-shade">Unknown</dd>
          </div>

        </dl>

        <p id="aw18-condition-status"
           class="aw18-note"
           role="status"></p>

        <p class="aw18-note">
          Elevation: Copernicus DEM via
          Open-Meteo. Terrain grade is
          a park-level estimate, not a
          measured walking-path slope.
        </p>

        <p class="aw18-note">
          Vegetation information comes from
          OpenStreetMap. Actual shade coverage
          and accessibility are unverified.
        </p>

      </details>

    `;

    fields.insertAdjacentElement(
      "afterend",
      section
    );

    /*
     * Simplify the main page.
     */

    $("plan-button").textContent =
      "Find a route";

    const notice =
      home.querySelector(".notice p");

    if (notice) {

      notice.textContent =

        "Explore walking routes in Yurim Park. " +

        "This prototype combines real map data " +

        "with demonstration route recommendations.";
    }

    return true;
  }

  /* ==============================
     Minimal map-focused design
  ============================== */

  function installStyles() {

    const style =
      document.createElement("style");

    style.textContent = `

      #environment-section {
        margin: 24px 0;
      }

      .aw18-title {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 10px;
        margin-bottom: 12px;
      }

      .aw18-title h2 {
        font-size: 22px;
        font-weight: 650;
        color: #173F2D;
      }

      .aw18-title p {
        font-size: 13px;
        color: #59695E;
        margin-top: 4px;
      }

      .aw18-title > span {
        font-size: 12px;
        color: #59695E;
      }

      .aw18-map-frame {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        border: 1px solid #D5DED2;
        border-radius: 7px;
        background: #E7EEE2;
      }

      #aw18-map,
      #aw18-result-map {
        width: 100%;
        height: 440px;
        z-index: 1;
        background: #E7EEE2;
      }

      .aw18-map-frame .leaflet-tile-pane {
        filter: saturate(0.75)
                brightness(1.035);
      }

      .aw18-map-frame .leaflet-bar a {
        width: 40px;
        height: 40px;
        line-height: 40px;
      }

      .aw18-map-frame
      .leaflet-control-attribution {
        font-size: 9px;
      }

      .aw18-map-buttons {
        position: absolute;
        right: 10px;
        top: 10px;
        z-index: 500;

        display: flex;
        flex-direction: column;
        gap: 7px;
      }

      .aw18-map-buttons button {
        min-width: 44px;
        height: 44px;

        display: flex;
        align-items: center;
        justify-content: center;

        padding: 8px;
        border: 1px solid #CBD5C7;
        border-radius: 6px;
        background: white;

        font-size: 13px;
        font-weight: 600;
        color: #285C43;
      }

      .aw18-map-buttons svg {
        width: 23px;
        height: 23px;
      }

      .aw18-note {
        margin: 10px 0;
        font-size: 12px;
        color: #59695E;
        line-height: 1.65;
      }

      .aw18-route-row {
        display: flex;
        align-items: center;
        gap: 12px;

        padding: 15px 0;

        border-bottom: 1px solid #D5DED2;
      }

      .aw18-swatch {
        width: 25px;
        height: 5px;
        border-radius: 3px;
        flex-shrink: 0;
      }

      .aw18-route-text {
        flex: 1;
      }

      .aw18-route-text strong,
      .aw18-route-text small {
        display: block;
      }

      .aw18-route-text strong {
        font-size: 15px;
        font-weight: 600;
      }

      .aw18-route-text small {
        font-size: 12px;
        color: #59695E;
        margin-top: 3px;
      }

      .aw18-distance {
        font-size: 14px;
        color: #24362C;
        font-weight: 600;
      }

      .aw18-details {
        margin-top: 12px;
        border-bottom: 1px solid #D5DED2;
      }

      .aw18-details summary {
        min-height: 44px;
        padding: 12px 0;

        color: #285C43;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }

      .aw18-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      .aw18-actions button {
        margin: 0;
        min-height: 46px;
        font-size: 13px;
      }

      .aw18-data {
        margin: 12px 0;
      }

      .aw18-data > div {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 13px 0;
        border-bottom: 1px solid #D5DED2;
      }

      .aw18-data dt {
        font-size: 13px;
        color: #59695E;
      }

      .aw18-data dd {
        margin: 0;
        max-width: 55%;
        font-size: 14px;
        font-weight: 600;
        text-align: right;
      }

      .aw18-result {
        margin: 14px 0 24px;
      }

      .aw18-result-heading {
        margin-bottom: 14px;
      }

      .aw18-result-heading h2 {
        font-size: 21px;
        color: #173F2D;
      }

      .aw18-result-heading p {
        margin-top: 5px;
        font-size: 13px;
      }

      .aw18-result-stats {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 18px;

        margin: 20px 0;
        padding-bottom: 20px;
        border-bottom: 1px solid #D5DED2;
      }

      .aw18-result-stats small {
        display: block;
        font-size: 12px;
        color: #59695E;
      }

      .aw18-result-stats strong {
        display: block;
        margin-top: 3px;
        font-size: 24px;
        color: #173F2D;
      }

      #environment-section [hidden] {
        display: none !important;
      }

      #home .hero {
        padding-bottom: 16px;
      }

      @media (min-width: 700px) {

        #aw18-map,
        #aw18-result-map {
          height: 540px;
        }
      }

      @media (max-width: 360px) {

        #aw18-map,
        #aw18-result-map {
          height: 350px;
        }
      }

    `;

    document.head.appendChild(style);
  }

  /* ==============================
     Actual map
  ============================== */

  function addBaseMap(targetMap) {

    const layer = L.tileLayer(

      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

      {

        maxZoom: 20,
        maxNativeZoom: 19,

        attribution: ATTRIBUTION
      }
    );

    layer.addTo(targetMap);

    return layer;
  }

  async function initializeMap() {

    if (loading || $("home").hidden) {
      return;
    }

    if (map) {

      map.invalidateSize({
        pan: false
      });

      return;
    }

    loading = true;

    try {

      const L = await loadLeaflet();

      map = L.map("aw18-map", {

        scrollWheelZoom: false,
        touchZoom: true,
        keyboard: true,

        minZoom: 4,
        maxZoom: 20

      }).setView(

        [PARK.lat, PARK.lon],
        PARK.zoom
      );

      baseLayer = addBaseMap(map);

      let tileReceived = false;

      baseLayer.on("tileload", () => {

        tileReceived = true;
      });

      baseLayer.on("tileerror", () => {

        if (!tileReceived) {

          $("aw18-map-status").textContent =

            "Map tiles unavailable. " +

            "Check your internet connection.";

          $("aw18-retry").hidden =
            false;
        }
      });

      pathLayer =
        L.layerGroup().addTo(map);

      routeLayer =
        L.layerGroup().addTo(map);

      L.control.scale({

        imperial: false,

        position: "bottomleft"

      }).addTo(map);

      requestAnimationFrame(() => {

        map.invalidateSize({
          pan: false
        });
      });

      await loadPaths();

      renderGPS();

    } catch (error) {

      console.warn(error);

      map?.remove();

      map = null;

      $("aw18-map-status").textContent =

        "Map could not be loaded. " +

        "Check your internet connection.";

      $("aw18-retry").hidden = false;

    } finally {

      loading = false;
    }
  }

  /* ==============================
     Actual OSM walking paths
  ============================== */

  async function loadPaths() {

    if (!pathLayer) return;

    if (
      Date.now() - lastPathRequest <
      30000
    ) {

      $("aw18-map-status").textContent =

        "Please wait before reloading paths.";

      return;
    }

    lastPathRequest = Date.now();

    $("aw18-map-status").textContent =
      "Loading walking paths...";

    const query = `

      [out:json][timeout:20];

      way["highway"~
        "^(footway|path|pedestrian|steps|track)$"]

        (around:${PARK.radius},
         ${PARK.lat},
         ${PARK.lon});

      out geom;
    `;

    try {

      const elements =
        await queryOSM(query);

      osmPaths = [];

      pathLayer.clearLayers();

      for (const element of elements) {

        const tags =
          element.tags || {};

        if (
          ["no", "private"].includes(
            tags.access
          ) ||

          ["no", "private"].includes(
            tags.foot
          )
        ) continue;

        if (
          !Array.isArray(element.geometry) ||
          element.geometry.length < 2
        ) continue;

        const points =

          element.geometry.map(p => [

            p.lat,
            p.lon
          ]);

        if (!points.every(p =>

          p.every(Number.isFinite)

        )) continue;

        const path = {

          id: element.id,

          points,

          length: lengthOf(points),

          tags
        };

        osmPaths.push(path);
      }

      /*
       * White line casing ensures
       * paths remain visible.
       */

      osmPaths.forEach(path => {

        L.polyline(path.points, {

          color: "#FFFFFF",

          weight: 7,

          opacity: 0.98,

          interactive: false,

          lineJoin: "round",

          lineCap: "round"

        }).addTo(pathLayer);
      });

      osmPaths.forEach(path => {

        const steps =
          path.tags.highway === "steps";

        L.polyline(path.points, {

          color: steps
            ? "#A07845"
            : COLORS.path,

          weight: 3.5,

          opacity: 0.95,

          dashArray: steps
            ? "4 6"
            : undefined,

          interactive: false,

          lineJoin: "round",

          lineCap: "round"

        }).addTo(pathLayer);
      });

      generateDemoRoutes();

      renderRoutes();

      $("aw18-map-status").textContent =

        osmPaths.length

          ? "Walking paths shown from OpenStreetMap."

          : "No mapped walking paths were returned.";

      $("aw18-retry").hidden =
        osmPaths.length > 0;

      if (
        !$("recommendation").hidden
      ) {

        showRecommendation();
      }

    } catch (error) {

      console.warn(error);

      $("aw18-map-status").textContent =

        "Walking path data unavailable. " +

        "The base map can still be viewed.";

      $("aw18-retry").hidden = false;
    }
  }

  /* ==============================
     Demonstration route construction

     Uses connected OSM segments.
     Does not draw fictional shortcuts.

     Not the three verified field tracks.
  ============================== */

  function generateDemoRoutes() {

    routes = [];

    const graph = new Map();

    const nodeKey = point =>

      point[0].toFixed(7) + "," +

      point[1].toFixed(7);

    function addEdge(a, b, tags) {

      const from = nodeKey(a);
      const to = nodeKey(b);

      const meters = distance(a, b);

      if (
        from === to ||
        meters <= 0
      ) return;

      if (!graph.has(from)) {

        graph.set(from, {

          point: a,

          edges: []
        });
      }

      if (!graph.has(to)) {

        graph.set(to, {

          point: b,

          edges: []
        });
      }

      graph.get(from).edges.push({

        to,

        meters,

        tags
      });

      graph.get(to).edges.push({

        to: from,

        meters,

        tags
      });
    }

    /*
     * Build a graph from actual
     * mapped path geometry.
     */

    osmPaths.forEach(path => {

      for (
        let i = 1;
        i < path.points.length;
        i++
      ) {

        addEdge(

          path.points[i - 1],

          path.points[i],

          path.tags
        );
      }
    });

    if (graph.size < 2) {

      return;
    }

    const center = [

      PARK.lat,

      PARK.lon
    ];

    /*
     * Choose a nearby connected
     * demonstration start point.
     */

    const nodeList =

      [...graph.entries()];

    nodeList.sort((a, b) =>

      distance(a[1].point, center) -

      distance(b[1].point, center)
    );

    const start = nodeList[0][0];

    /*
     * Dijkstra shortest path tree.
     */

    const costs =
      new Map([[start, 0]]);

    const previous = new Map();

    const visited = new Set();

    while (true) {

      let current = null;

      let minimum = Infinity;

      for (const [key, cost] of costs) {

        if (
          !visited.has(key) &&
          cost < minimum
        ) {

          minimum = cost;
          current = key;
        }
      }

      if (current === null) break;

      visited.add(current);

      for (
        const edge of
        graph.get(current).edges
      ) {

        const candidate =

          minimum + edge.meters;

        if (

          candidate <

          (costs.get(edge.to) ??
           Infinity)
        ) {

          costs.set(

            edge.to,

            candidate
          );

          previous.set(

            edge.to,

            {

              from: current,

              tags: edge.tags
            }
          );
        }
      }
    }

    const destinations =

      [...costs.entries()]

        .filter(([key, meters]) =>

          key !== start &&

          meters >= 70 &&

          meters <= 900 &&

          distance(

            graph.get(key).point,

            center

          ) <= PARK.radius
        )

        .sort((a, b) => a[1] - b[1]);

    if (!destinations.length) {

      return;
    }

    const targetDistances = [
      150,
      280,
      430
    ];

    const used = new Set();

    ROUTE_TYPES.forEach((type, index) => {

      const candidates =

        destinations.filter(

          ([key]) => !used.has(key)
        );

      if (!candidates.length) return;

      candidates.sort((a, b) =>

        Math.abs(
          a[1] - targetDistances[index]
        ) -

        Math.abs(
          b[1] - targetDistances[index]
        )
      );

      const [goal] = candidates[0];

      used.add(goal);

      const points = [];

      let cursor = goal;

      let steps = false;
      let allStairsKnownAbsent = true;

      while (cursor) {

        points.push(
          graph.get(cursor).point
        );

        if (cursor === start) break;

        const step =
          previous.get(cursor);

        if (!step) break;

        if (
          step.tags.highway === "steps"
        ) {

          steps = true;
        }

        /*
         * Missing stair information
         * does not mean stair-free.
         */

        if (
          step.tags.highway === "steps" ||

          step.tags.steps !== "no"
        ) {

          allStairsKnownAbsent = false;
        }

        cursor = step.from;
      }

      points.reverse();

      if (points.length < 2) return;

      routes.push({

        ...type,

        points,

        distance: lengthOf(points),

        steps: steps
          ? true
          : allStairsKnownAbsent
            ? false
            : null,

        /*
         * Demo preference scores,
         * not field measurements.
         */

        demo: {

          lowSlope:
            [0.75, 0.55, 0.85][index],

          shade:
            [0.35, 0.65, 0.95][index],

          restStops:
            [0.40, 0.90, 0.70][index],

          widerPaths:
            [0.90, 0.75, 0.50][index]
        }
      });
    });
  }

  /* ==============================
     Map route styling
  ============================== */

  function drawRoute(layer, route, active) {

    const width =
      active ? 8 : 5;

    L.polyline(route.points, {

      color: "#FFFFFF",

      weight: width + 4,

      opacity: active ? 1 : 0.85,

      interactive: false,

      lineJoin: "round",

      lineCap: "round"

    }).addTo(layer);

    L.polyline(route.points, {

      color: route.color,

      weight: width,

      opacity: active ? 1 : 0.65,

      lineJoin: "round",

      lineCap: "round"

    }).addTo(layer);

    L.circleMarker(

      route.points[0],

      {

        radius: 6,

        color: route.color,

        weight: 3,

        fillColor: "#FFFFFF",

        fillOpacity: 1
      }

    ).addTo(layer);

    L.circleMarker(

      route.points[
        route.points.length - 1
      ],

      {

        radius: 6,

        color: "#FFFFFF",

        weight: 2,

        fillColor: route.color,

        fillOpacity: 1
      }

    ).addTo(layer)

      .bindTooltip(

        route.name,

        {

          permanent: true,

          direction: "top",

          offset: [0, -8]
        }
      );
  }

  function renderRoutes() {

    if (!routeLayer) return;

    routeLayer.clearLayers();

    routes.forEach(route => {

      if (

        !selectedRoute ||

        selectedRoute === route.id

      ) {

        drawRoute(

          routeLayer,

          route,

          selectedRoute === route.id
        );
      }
    });

    const list =
      $("aw18-route-list");

    list.replaceChildren();

    for (const route of routes) {

      const row =
        document.createElement("div");

      row.className =
        "aw18-route-row";

      const color =
        document.createElement("span");

      color.className =
        "aw18-swatch";

      color.style.background =
        route.color;

      const text =
        document.createElement("div");

      text.className =
        "aw18-route-text";

      const name =
        document.createElement("strong");

      name.textContent =
        route.name;

      const description =
        document.createElement("small");

      description.textContent =

        route.description +

        " · Demo course";

      text.append(

        name,

        description
      );

      const meters =
        document.createElement("span");

      meters.className =
        "aw18-distance";

      meters.textContent =

        formatDistance(
          route.distance
        );

      row.append(

        color,

        text,

        meters
      );

      list.appendChild(row);
    }

    gpsMarker?.bringToFront();
  }

  /* ==============================
     Recommendation
  ============================== */

  function readPreferences() {

    const preferences = {};

    document.querySelectorAll(

      "[data-pref]"

    ).forEach(input => {

      preferences[input.dataset.pref] =

        input.checked;
    });

    preferences.priority =

      document.querySelector(

        'input[name="priority"]:checked'

      )?.value || "shortest";

    return preferences;
  }

  function chooseRoute() {

    const prefs =
      readPreferences();

    /*
     * Hard requirements are not
     * treated as fictional facts.
     */

    let candidates = routes.filter(route => {

      if (

        prefs.noStairs &&

        route.steps !== false

      ) {

        return false;
      }

      /*
       * No verified surface data.
       */

      if (prefs.avoidUneven) {

        return false;
      }

      return true;
    });

    if (!candidates.length) {

      return null;
    }

    const maximum = Math.max(

      1,

      ...candidates.map(

        route => route.distance
      )
    );

    const score = route => {

      let cost =

        route.distance / maximum;

      if (
        prefs.priority === "comfort"
      ) {

        cost *= 0.45;
      }

      [

        "lowSlope",

        "shade",

        "restStops",

        "widerPaths"

      ].forEach(key => {

        if (prefs[key]) {

          cost +=

            (1 - route.demo[key]) * 1.6;
        }
      });

      return cost;
    };

    candidates.sort(

      (a, b) => score(a) - score(b)
    );

    return candidates[0];
  }

  function showRecommendation() {

    const screen =
      $("recommendation");

    if (!screen) return;

    const container =
      screen.querySelector(
        ".map-placeholder"
      );

    if (!container) return;

    recommendation = chooseRoute();

    if (resultMap) {

      resultMap.remove();

      resultMap = null;
    }

    container.replaceChildren();

    container.style.display =
      "block";

    container.style.padding =
      "0";

    container.style.border =
      "0";

    container.style.background =
      "transparent";

    container.style.textAlign =
      "left";

    const content =
      document.createElement("div");

    content.className =
      "aw18-result";

    if (!recommendation) {

      content.innerHTML = `

        <div class="aw18-result-heading">

          <h2>No verified matching route</h2>

          <p>
            Required accessibility information
            is unavailable, or route data has
            not loaded yet.
          </p>

        </div>

        <button
          class="secondary-button"
          id="aw18-back-preferences">

          Change preferences

        </button>

      `;

      container.appendChild(content);

      $("aw18-back-preferences")
        .onclick = () => {

          document.querySelector(

            '[data-tab="preferences"]'

          )?.click();
        };

      const notice =
        screen.querySelector(".notice p");

      if (notice) {

        notice.textContent =

          "No confirmed route satisfies " +

          "the selected required conditions.";
      }

      updateNavigationButton(false);

      return;
    }

    const route = recommendation;

    const minutes = Math.max(

      1,

      Math.ceil(route.distance / 55)
    );

    content.innerHTML = `

      <div class="aw18-result-heading">

        <h2>${route.name}</h2>

        <p>
          ${route.description} · Demo recommendation
        </p>

      </div>

      <div class="aw18-map-frame">

        <div id="aw18-result-map"
             aria-label="Recommended walking course">
        </div>

      </div>

      <div class="aw18-result-stats">

        <div>
          <small>Distance</small>

          <strong>
            ${formatDistance(route.distance)}
          </strong>
        </div>

        <div>
          <small>Estimated time</small>

          <strong>${minutes} min</strong>
        </div>

      </div>

      <p class="aw18-note">

        The path follows public map geometry.
        Comfort preferences use demonstration
        scores rather than measured route
        conditions.

      </p>

    `;

    container.appendChild(content);

    $("route-start").textContent =
      "Yurim Park";

    $("route-destination").textContent =
      route.name;

    initializeResultMap(route);

    /*
     * Keep real navigation disabled.
     * Enable a clearly marked preview.
     */

    updateNavigationButton(true);

    const notice =
      screen.querySelector(".notice p");

    if (notice) {

      notice.textContent =

        "This is a demonstration recommendation. " +

        "Route accessibility, slope and shade " +

        "have not been verified.";
    }

    const stats =
      screen.querySelector(".route-stats");

    if (stats) {

      stats.hidden = true;
    }
  }

  async function initializeResultMap(route) {

    try {

      await loadLeaflet();

      if (

        !$("aw18-result-map") ||

        $("recommendation").hidden

      ) return;

      if (resultMap) {

        resultMap.remove();
      }

      resultMap = L.map(

        "aw18-result-map",

        {

          scrollWheelZoom: false,

          touchZoom: true,

          maxZoom: 20
        }
      );

      resultMap.setView(

        [PARK.lat, PARK.lon],

        18
      );

      resultBaseLayer =
        addBaseMap(resultMap);

      resultLayer =
        L.layerGroup().addTo(resultMap);

      /*
       * Surrounding walking paths.
       */

      osmPaths.forEach(path => {

        L.polyline(path.points, {

          color: "#849180",

          weight: 3,

          opacity: 0.75,

          interactive: false

        }).addTo(resultLayer);
      });

      drawRoute(

        resultLayer,

        route,

        true
      );

      resultMap.fitBounds(

        L.latLngBounds(route.points),

        {

          padding: [35, 35],

          maxZoom: 19
        }
      );

      requestAnimationFrame(() => {

        resultMap?.invalidateSize();
      });

    } catch (error) {

      console.warn(error);
    }
  }

  function updateNavigationButton(enabled) {

    const screen =
      $("recommendation");

    const buttons =
      screen.querySelectorAll(

        "button.primary-button"

      );

    const button = buttons[0];

    if (!button) return;

    button.disabled = !enabled;

    button.textContent =

      enabled

        ? "Preview Navigation"

        : "Navigation unavailable";

    button.onclick = enabled

      ? () => {

          document.querySelector(

            '[data-go="navigation"]'

          )?.click();
        }

      : null;
  }

  /* ==============================
     GPS
  ============================== */

  function clearGPS() {

    gpsMarker?.remove();

    gpsCircle?.remove();

    gpsMarker = null;

    gpsCircle = null;
  }

  function stopGPS(message) {

    locationToken++;

    if (watchId !== null) {

      navigator.geolocation.clearWatch(

        watchId
      );

      watchId = null;
    }

    position = null;

    centerOnNextLocation = false;

    clearGPS();

    $("aw18-gps-stop").hidden = true;

    $("aw18-gps-once").disabled = false;

    $("aw18-gps-live").disabled = false;

    $("aw18-gps-status").textContent =

      message || "Location access stopped.";
  }

  function renderGPS() {

    if (!map || !position) return;

    const point = [

      position.lat,

      position.lon
    ];

    const stale =

      Date.now() - position.timestamp >

      30000;

    const color = stale

      ? "#8794A3"

      : COLORS.blue;

    if (!gpsMarker) {

      gpsMarker = L.circleMarker(

        point,

        {

          radius: 7,

          color: "#FFFFFF",

          weight: 3,

          fillColor: color,

          fillOpacity: 1

        }

      ).addTo(map);

    } else {

      gpsMarker.setLatLng(point);

      gpsMarker.setStyle({

        fillColor: color
      });
    }

    if (!gpsCircle) {

      gpsCircle = L.circle(

        point,

        {

          radius: position.accuracy,

          color,

          weight: 1,

          fillColor: color,

          fillOpacity: 0.12,

          interactive: false

        }

      ).addTo(map);

    } else {

      gpsCircle.setLatLng(point);

      gpsCircle.setRadius(

        position.accuracy
      );
    }

    gpsMarker.bringToFront();

    if (stale) {

      $("aw18-gps-status").textContent =

        "Last known location. Please refresh.";
    }

    if (
      centerOnNextLocation &&
      !stale
    ) {

      map.setView(point, 18);

      centerOnNextLocation = false;
    }
  }

  function requestGPS(live, center) {

    if (

      !navigator.geolocation ||

      !window.isSecureContext

    ) {

      $("aw18-gps-status").textContent =

        "Location requires HTTPS and " +

        "a supported browser.";

      return;
    }

    stopGPS();

    const token = locationToken;

    centerOnNextLocation =
      Boolean(center);

    $("aw18-gps-stop").hidden = false;

    $("aw18-gps-once").disabled = true;

    $("aw18-gps-live").disabled = true;

    $("aw18-gps-status").textContent =

      "Requesting your location...";

    const success = result => {

      if (token !== locationToken) {

        return;
      }

      const c = result.coords;

      if (

        !Number.isFinite(c.latitude) ||

        !Number.isFinite(c.longitude) ||

        !Number.isFinite(c.accuracy)

      ) {

        stopGPS("Invalid location.");

        return;
      }

      position = {

        lat: c.latitude,

        lon: c.longitude,

        accuracy: c.accuracy,

        timestamp: result.timestamp
      };

      $("aw18-gps-status").textContent =

        (live

          ? "Live tracking · "

          : "Location received · ") +

        "Accuracy " +

        Math.ceil(c.accuracy) +

        " m";

      if (!live) {

        $("aw18-gps-once").disabled =
          false;

        $("aw18-gps-live").disabled =
          false;
      }

      renderGPS();
    };

    const failure = error => {

      if (token !== locationToken) return;

      const messages = {

        1: "Location permission denied.",

        2: "Location unavailable.",

        3: "Location request timed out."
      };

      stopGPS(

        messages[error.code] ||

        "Location unavailable."
      );
    };

    const options = {

      enableHighAccuracy: true,

      timeout: 20000,

      maximumAge: 0
    };

    try {

      if (live) {

        watchId =

          navigator.geolocation.watchPosition(

            success,

            failure,

            options
          );

      } else {

        navigator.geolocation.getCurrentPosition(

          success,

          failure,

          options
        );
      }

    } catch (error) {

      failure(error);
    }
  }

  /* ==============================
     Real DEM
  ============================== */

  async function getTerrain() {

    const points = [];

    const spacing = 90;

    const factor = 111195;

    for (let r = -1; r <= 1; r++) {

      for (let c = -1; c <= 1; c++) {

        points.push([

          PARK.lat +

          r * spacing / factor,

          PARK.lon +

          c * spacing /

          (

            factor *

            Math.cos(

              PARK.lat * Math.PI / 180
            )
          )
        ]);
      }
    }

    const params =
      new URLSearchParams({

        latitude: points.map(

          p => p[0].toFixed(7)

        ).join(","),

        longitude: points.map(

          p => p[1].toFixed(7)

        ).join(",")
      });

    const result = await fetchJSON(

      "https://api.open-meteo.com/v1/elevation?" +

      params.toString()
    );

    const e = result.elevation;

    if (

      !Array.isArray(e) ||

      e.length !== 9 ||

      !e.every(Number.isFinite)

    ) {

      throw new Error("Incomplete DEM");
    }

    const grades = [];

    function add(a, b) {

      grades.push(

        Math.abs(e[a] - e[b]) /

        distance(points[a], points[b]) *

        100
      );
    }

    for (let r = 0; r < 3; r++) {

      for (let c = 0; c < 3; c++) {

        const i = r * 3 + c;

        if (r < 2) add(i, i + 3);

        if (c < 2) add(i, i + 1);
      }
    }

    return {

      elevation: e[4],

      grade: grades.reduce(

        (sum, g) => sum + g,

        0

      ) / grades.length
    };
  }

  /* ==============================
     Real vegetation data
  ============================== */

  async function getVegetation() {

    const area =

      `(around:${PARK.radius},` +

      `${PARK.lat},${PARK.lon})`;

    const query = `

      [out:json][timeout:20];

      (

        nwr["natural"="tree"]${area};

        nwr["natural"="tree_row"]${area};

        nwr["natural"="wood"]${area};

        nwr["landuse"="forest"]${area};

      );

      out tags;

    `;

    const data =
      await queryOSM(query);

    return data.length;
  }

  async function loadConditions() {

    if (conditionsLoading) return;

    if (

      Date.now() - lastConditionRequest <

      60000

    ) {

      $("aw18-condition-status").textContent =

        "Please wait before refreshing.";

      return;
    }

    conditionsLoading = true;

    lastConditionRequest =
      Date.now();

    $("aw18-conditions").disabled = true;

    $("aw18-condition-status").textContent =

      "Loading environmental data...";

    try {

      const [terrain, plants] =

        await Promise.allSettled([

          getTerrain(),

          getVegetation()
        ]);

      if (terrain.status === "fulfilled") {

        $("aw18-elevation").textContent =

          terrain.value.elevation.toFixed(1) +

          " m";

        $("aw18-grade").textContent =

          terrain.value.grade.toFixed(1) +

          "% · Estimated";

      } else {

        $("aw18-elevation").textContent =
          "Unavailable";

        $("aw18-grade").textContent =
          "Unavailable";
      }

      if (plants.status === "fulfilled") {

        $("aw18-trees").textContent =

          plants.value +

          " mapped features";

        $("aw18-shade").textContent =

          plants.value > 0

            ? "Possible near vegetation"

            : "Unknown";

      } else {

        $("aw18-trees").textContent =
          "Unknown";

        $("aw18-shade").textContent =
          "Unknown";
      }

      $("aw18-condition-status").textContent =

        "Available estimates are shown.";

    } finally {

      conditionsLoading = false;

      $("aw18-conditions").disabled = false;

      $("aw18-conditions").textContent =
        "Refresh environmental data";
    }
  }

  /* ==============================
     Events
  ============================== */

  function bindEvents() {

    $("aw18-park").onclick = () => {

      map?.setView(

        [PARK.lat, PARK.lon],

        PARK.zoom
      );
    };

    $("aw18-location").onclick = () => {

      if (

        position &&

        Date.now() - position.timestamp

          <= 30000

      ) {

        map?.setView(

          [position.lat, position.lon],

          18
        );

      } else {

        requestGPS(false, true);
      }
    };

    $("aw18-gps-once").onclick = () =>

      requestGPS(false, true);

    $("aw18-gps-live").onclick = () =>

      requestGPS(true, false);

    $("aw18-gps-stop").onclick = () =>

      stopGPS();

    $("aw18-conditions").onclick =

      loadConditions;

    $("aw18-retry").onclick = () => {

      if (!map) {

        initializeMap();

      } else {

        baseLayer?.redraw();

        loadPaths();
      }
    };

    const observer = new MutationObserver(

      () => {

        if ($("home").hidden) {

          stopGPS();

        } else {

          initializeMap();

          requestAnimationFrame(() => {

            map?.invalidateSize();
          });
        }

        if (

          !$("recommendation").hidden

        ) {

          showRecommendation();
        }
      }
    );

    [

      $("home"),

      $("recommendation")

    ].forEach(screen => {

      observer.observe(screen, {

        attributes: true,

        attributeFilter: ["hidden"]
      });
    });

    window.addEventListener(

      "resize",

      () => {

        map?.invalidateSize();

        resultMap?.invalidateSize();
      }
    );

    document.addEventListener(

      "visibilitychange",

      () => {

        if (document.hidden) {

          stopGPS();

        } else {

          initializeMap();
        }
      }
    );

    window.addEventListener(

      "pagehide",

      () => stopGPS()
    );
  }

  /* ==============================
     Initialization
  ============================== */

  function initialize() {

    if (!createInterface()) return;

    installStyles();

    bindEvents();

    initializeMap();

    const version =

      document.querySelector(

        ".menu-about small"
      );

    if (version) {

      version.textContent =

        "AllWays · v1.8";
    }

    setInterval(() => {

      if (!document.hidden) {

        renderGPS();
      }

    }, 15000);

    console.info(

      "AllWays v1.8 ready."
    );
  }

  initialize();

})();
