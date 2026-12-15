
"use strict";

/*
 * AllWays v1.7
 * Yurim Cultural Park
 *
 * Live OSM map
 * Field-surveyed routes
 * GPS / DEM / Vegetation / Solar position
 */

(() => {

  const PARK = {
    name: "Yurim Cultural Park",
    lat: 36.36096,
    lon: 127.35771,
    zoom: 17,
    radius: 450
  };

  const ROUTES = {
    A: {
      name: "Route A",
      description: "Fringe Tree Path",
      color: "#DC7629"
    },
    B: {
      name: "Route B",
      description: "Metasequoia Path",
      color: "#C7A21B"
    },
    C: {
      name: "Route C",
      description: "Waterside Path",
      color: "#285C43"
    }
  };

  const STORAGE = "allways.yurim.routes.v1";

  const CDN = [
    "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/",
    "https://unpkg.com/leaflet@1.9.4/dist/"
  ];

  const OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  const $ = id =>
    document.getElementById(id);

  let map = null;
  let tiles = null;
  let pathsLayer = null;
  let routesLayer = null;
  let editingLayer = null;
  let gpsMarker = null;
  let gpsCircle = null;

  let osmPaths = [];
  let selectedRoute = "all";
  let editingRoute = null;
  let editingPoints = [];

  let watchId = null;
  let requestId = 0;
  let position = null;

  let vegetation = null;

  let mapLoading = false;
  let pathsLoading = false;
  let conditionsLoading = false;
  let libraryPromise = null;
  let lastPathRequest = 0;
  let lastConditionsRequest = 0;

  let routeData = {
    A: [],
    B: [],
    C: []
  };

  /* =============================
     Geographic calculations
  ============================= */

  function distance(a, b) {

    const R = 6371000;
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

    return 2 * R *
      Math.asin(
        Math.sqrt(Math.min(1, h))
      );
  }

  function routeLength(points) {

    let total = 0;

    for (let i = 1; i < points.length; i++) {

      total += distance(
        points[i - 1],
        points[i]
      );
    }

    return total;
  }

  function validPoint(p) {

    return (
      Array.isArray(p) &&
      p.length === 2 &&
      p.every(Number.isFinite) &&
      Math.abs(p[0]) <= 90 &&
      Math.abs(p[1]) <= 180 &&
      distance(
        p,
        [PARK.lat, PARK.lon]
      ) <= 1200
    );
  }

  function validateRoutes(data) {

    const source =
      data?.routes || data;

    if (!source ||
        typeof source !== "object") {

      throw new Error(
        "Invalid route data"
      );
    }

    const result = {};

    for (const id of ["A", "B", "C"]) {

      const points = source[id];

      if (
        !Array.isArray(points) ||
        points.length > 3000 ||
        !points.every(validPoint)
      ) {

        throw new Error(
          "Invalid coordinates for Route " + id
        );
      }

      if (points.length === 1) {

        throw new Error(
          "A route needs at least two points"
        );
      }

      result[id] = points.map(p => [

        Number(p[0].toFixed(7)),
        Number(p[1].toFixed(7))
      ]);
    }

    return result;
  }

  /* =============================
     Route persistence
  ============================= */

  function saveRoutes() {

    try {

      localStorage.setItem(
        STORAGE,
        JSON.stringify(routeData)
      );

      return true;

    } catch (error) {

      return false;
    }
  }

  async function loadRoutes() {

    try {

      const saved =
        localStorage.getItem(STORAGE);

      if (saved) {

        routeData =
          validateRoutes(
            JSON.parse(saved)
          );

        return;
      }

    } catch (error) {

      console.warn(error);
    }

    try {

      const response = await fetch(
        "./routes.json",
        { cache: "no-cache" }
      );

      if (!response.ok) return;

      routeData =
        validateRoutes(
          await response.json()
        );

    } catch (error) {

      console.warn(
        "Shared routes are unavailable.",
        error
      );
    }
  }

  /* =============================
     Leaflet loader
  ============================= */

  function loadResource(url, type) {

    return new Promise(
      (resolve, reject) => {

        const el =
          document.createElement(
            type === "css"
              ? "link"
              : "script"
          );

        if (type === "css") {

          el.rel = "stylesheet";
          el.href = url;

        } else {

          el.src = url;
        }

        const timer = setTimeout(() => {

          el.remove();

          reject(
            new Error("Resource timeout")
          );

        }, 15000);

        el.onload = () => {

          clearTimeout(timer);
          resolve();
        };

        el.onerror = () => {

          clearTimeout(timer);

          el.remove();

          reject(
            new Error("Resource unavailable")
          );
        };

        document.head.appendChild(el);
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
          "Leaflet unavailable"
        );

      })().catch(error => {

        libraryPromise = null;

        throw error;
      });
    }

    return libraryPromise;
  }

  /* =============================
     Interface
  ============================= */

  function createInterface() {

    const home = $("home");

    if (!home ||
        $("environment-section")) {

      return false;
    }

    const fields =
      home.querySelector(".field-group");

    if (!fields) return false;

    const section =
      document.createElement("section");

    section.id = "environment-section";

    section.innerHTML = `

      <div class="aw-map-heading">
        <h2>Park Map</h2>
        <p>Yurim Cultural Park</p>
      </div>

      <div class="aw-map-frame">
        <div id="aw-live-map"
             aria-label="Yurim Park walking route map">
        </div>
      </div>

      <p id="aw-map-status"
         class="aw-note"
         role="status">
        Loading map...
      </p>

      <div class="aw-controls">

        <button id="aw-center-park"
                class="secondary-button">
          Park
        </button>

        <button id="aw-center-gps"
                class="secondary-button">
          My location
        </button>

      </div>

      <div class="aw-route-tabs"
           aria-label="Select route">

        <button data-route="all"
                aria-pressed="true">
          All
        </button>

        <button data-route="A"
                aria-pressed="false">
          Route A
        </button>

        <button data-route="B"
                aria-pressed="false">
          Route B
        </button>

        <button data-route="C"
                aria-pressed="false">
          Route C
        </button>

      </div>

      <div id="aw-route-list"></div>

      <label class="aw-checkbox">

        <input type="checkbox"
               id="aw-show-paths"
               checked>

        Show mapped walking paths

      </label>

      <button id="aw-retry"
              class="text-button"
              hidden>
        Retry map data
      </button>

      <details class="aw-details"
               id="aw-editor">

        <summary>Route setup</summary>

        <p class="aw-note">
          Select a surveyed route, then tap
          its actual walking path on the map.
          Add points in walking order.
        </p>

        <label for="aw-edit-route">
          Select route
        </label>

        <select id="aw-edit-route">

          <option value="A">
            Route A — Fringe Tree Path
          </option>

          <option value="B">
            Route B — Metasequoia Path
          </option>

          <option value="C">
            Route C — Waterside Path
          </option>

        </select>

        <div class="aw-controls">

          <button id="aw-edit-start"
                  class="secondary-button">
            Edit route
          </button>

          <button id="aw-edit-new"
                  class="secondary-button">
            Draw new route
          </button>

        </div>

        <div id="aw-edit-controls" hidden>

          <label class="aw-checkbox">

            <input id="aw-snap"
                   type="checkbox"
                   checked>

            Snap to mapped paths

          </label>

          <p class="aw-note"
             id="aw-edit-status"
             role="status">
          </p>

          <div class="aw-controls">

            <button id="aw-undo"
                    class="secondary-button">
              Undo point
            </button>

            <button id="aw-cancel"
                    class="secondary-button">
              Cancel
            </button>

          </div>

          <button id="aw-save"
                  class="primary-button">
            Save route
          </button>

        </div>

        <div class="aw-controls">

          <button id="aw-export"
                  class="secondary-button">
            Export routes
          </button>

          <button id="aw-import"
                  class="secondary-button">
            Import routes
          </button>

        </div>

        <textarea id="aw-json"
                  rows="8"
                  aria-label="Route JSON data"
                  placeholder="Route data will appear here."
                  hidden></textarea>

        <button id="aw-download"
                class="text-button"
                hidden>
          Download routes.json
        </button>

        <button id="aw-apply-json"
                class="secondary-button"
                hidden>
          Apply imported data
        </button>

        <p class="aw-note"
           id="aw-editor-message"
           role="status"></p>

        <p class="aw-note">
          Routes are manually aligned to
          the map using field observations.
          They are not survey-grade GPS
          recordings or certified accessible
          routes.
        </p>

      </details>

      <section class="aw-section">

        <div class="aw-section-heading">

          <h2>Current location</h2>

          <span id="aw-gps-state">
            Not enabled
          </span>

        </div>

        <div class="aw-controls">

          <button id="aw-gps-once"
                  class="secondary-button">
            Get location
          </button>

          <button id="aw-gps-live"
                  class="secondary-button">
            Live tracking
          </button>

        </div>

        <button id="aw-gps-stop"
                class="secondary-button"
                hidden>
          Stop location access
        </button>

        <dl class="aw-data">

          <div>
            <dt>Latitude</dt>
            <dd id="env-latitude">—</dd>
          </div>

          <div>
            <dt>Longitude</dt>
            <dd id="env-longitude">—</dd>
          </div>

          <div>
            <dt>Accuracy</dt>
            <dd id="env-accuracy">—</dd>
          </div>

          <div>
            <dt>Last updated</dt>
            <dd id="env-gps-time">—</dd>
          </div>

        </dl>

        <p id="env-gps-message"
           class="aw-note"
           role="status">

          Location access is optional.

        </p>

        <p class="aw-note">
          GPS coordinates are not stored.
          Centering the map on your location
          requests tiles for that area.
        </p>

      </section>

      <section class="aw-section">

        <div class="aw-section-heading">

          <h2>Park Conditions</h2>

          <button id="aw-conditions-load"
                  class="text-button">
            Load data
          </button>

        </div>

        <p id="aw-conditions-status"
           class="aw-note"
           role="status">

          Public environmental estimates
          for Yurim Park.

        </p>

        <dl class="aw-data">

          <div>
            <dt>Elevation</dt>
            <dd id="aw-elevation">—</dd>
          </div>

          <div>
            <dt>Elevation range</dt>
            <dd id="aw-elevation-range">—</dd>
          </div>

          <div>
            <dt>Mean terrain grade</dt>
            <dd id="aw-slope">—</dd>
          </div>

          <div>
            <dt>Maximum sampled grade</dt>
            <dd id="aw-max-slope">—</dd>
          </div>

          <div>
            <dt>DEM resolution</dt>
            <dd>90 m</dd>
          </div>

          <div>
            <dt>Mapped trees</dt>
            <dd id="aw-trees">—</dd>
          </div>

          <div>
            <dt>Mapped wooded features</dt>
            <dd id="aw-woods">—</dd>
          </div>

          <div>
            <dt>Shade potential</dt>
            <dd id="aw-shade">Unknown</dd>
          </div>

          <div>
            <dt>Sun elevation</dt>
            <dd id="aw-sun">—</dd>
          </div>

          <div>
            <dt>Sun direction</dt>
            <dd id="aw-sun-direction">—</dd>
          </div>

        </dl>

        <details class="aw-details">

          <summary>Data sources</summary>

          <p class="aw-note">
            Map and walking paths:
            OpenStreetMap contributors.
          </p>

          <p class="aw-note">
            Elevation:
            Copernicus DEM GLO-90,
            provided by Open-Meteo.
          </p>

          <p class="aw-note">
            Terrain grades are estimated
            from DEM samples, not measured
            walking-path slopes.
          </p>

          <p class="aw-note">
            Mapped vegetation indicates
            possible shade. Actual shade
            coverage is not calculated.
          </p>

          <a href="https://www.openstreetmap.org/copyright"
             target="_blank"
             rel="noopener noreferrer">
            OpenStreetMap attribution
          </a>

        </details>

      </section>

    `;

    fields.insertAdjacentElement(
      "afterend",
      section
    );

    return true;
  }

  /* =============================
     Minimal design
  ============================= */

  function installStyles() {

    const style =
      document.createElement("style");

    style.textContent = `

      #environment-section {
        margin: 24px 0;
      }

      .aw-map-heading {
        margin-bottom: 12px;
      }

      .aw-map-heading h2 {
        font-size: 21px;
        color: #173F2D;
      }

      .aw-map-heading p {
        font-size: 13px;
        margin-top: 4px;
        color: #59695E;
      }

      .aw-map-frame {
        overflow: hidden;
        isolation: isolate;
        border: 1px solid #D5DED2;
        border-radius: 7px;
        background: #E7EEE2;
      }

      #aw-live-map {
        width: 100%;
        height: 440px;
        z-index: 1;
        background: #E7EEE2;
        font-family: inherit;
      }

      #aw-live-map .leaflet-tile-pane {
        filter: saturate(0.65);
      }

      #aw-live-map .leaflet-bar a {
        width: 44px;
        height: 44px;
        line-height: 44px;
      }

      #aw-live-map
      .leaflet-control-attribution {
        font-size: 10px;
      }

      .aw-note {
        margin: 10px 0;
        color: #59695E;
        font-size: 12px;
        line-height: 1.7;
      }

      .aw-controls {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin: 12px 0;
      }

      .aw-controls button {
        margin: 0;
        min-height: 46px;
        font-size: 14px;
      }

      .aw-route-tabs {
        display: grid;
        grid-template-columns:
          repeat(4, minmax(0, 1fr));

        gap: 4px;
        margin: 18px 0 8px;
        border-bottom: 1px solid #D5DED2;
      }

      .aw-route-tabs button {
        min-height: 46px;
        padding: 8px 4px;
        border: 0;
        border-bottom: 2px solid transparent;
        background: transparent;
        color: #59695E;
        font-size: 13px;
      }

      .aw-route-tabs
      button[aria-pressed="true"] {
        color: #285C43;
        border-bottom-color: #285C43;
        font-weight: 700;
      }

      .aw-route-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 0;
        border-bottom: 1px solid #D5DED2;
      }

      .aw-route-color {
        width: 26px;
        height: 5px;
        border-radius: 3px;
        flex-shrink: 0;
      }

      .aw-route-copy {
        flex: 1;
      }

      .aw-route-copy strong,
      .aw-route-copy small {
        display: block;
      }

      .aw-route-copy strong {
        font-size: 14px;
      }

      .aw-route-copy small {
        font-size: 12px;
        color: #59695E;
        margin-top: 3px;
      }

      .aw-route-distance {
        font-size: 13px;
        color: #59695E;
        text-align: right;
      }

      .aw-checkbox {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 44px;
        font-size: 14px;
      }

      .aw-checkbox input {
        width: 19px;
        height: 19px;
        accent-color: #285C43;
      }

      .aw-details {
        margin: 12px 0;
        border-bottom: 1px solid #D5DED2;
      }

      .aw-details summary {
        min-height: 44px;
        padding: 12px 0;
        color: #285C43;
        font-weight: 600;
        font-size: 14px;
        cursor: pointer;
      }

      .aw-details select {
        width: 100%;
        min-height: 48px;
        margin-top: 8px;
        padding: 10px;
        border: 1px solid #D5DED2;
        border-radius: 6px;
        background: white;
      }

      #aw-json {
        width: 100%;
        margin: 12px 0;
        padding: 12px;
        border: 1px solid #D5DED2;
        border-radius: 6px;
        font-family: monospace;
        font-size: 13px;
      }

      .aw-section {
        margin-top: 24px;
        padding-top: 18px;
        border-top: 1px solid #D5DED2;
      }

      .aw-section-heading {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
      }

      .aw-section-heading h2 {
        font-size: 18px;
      }

      .aw-section-heading span {
        font-size: 12px;
        color: #59695E;
      }

      .aw-data {
        margin: 12px 0;
      }

      .aw-data > div {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 14px;
        padding: 12px 0;
        border-bottom: 1px solid #D5DED2;
      }

      .aw-data dt {
        font-size: 13px;
        color: #59695E;
      }

      .aw-data dd {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
        text-align: right;
        max-width: 55%;
        overflow-wrap: anywhere;
      }

      #environment-section [hidden] {
        display: none !important;
      }

      @media (min-width: 700px) {
        #aw-live-map {
          height: 520px;
        }
      }

      @media (max-width: 360px) {
        #aw-live-map {
          height: 350px;
        }
      }

    `;

    document.head.appendChild(style);
  }

  /* =============================
     Network access
  ============================= */

  async function fetchJSON(url, timeout = 20000) {

    const controller =
      new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      timeout
    );

    try {

      const response = await fetch(url, {

        signal: controller.signal,
        credentials: "omit",
        cache: "no-store"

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

  async function overpass(query) {

    for (const endpoint of OVERPASS) {

      try {

        const data = await fetchJSON(

          endpoint + "?data=" +
          encodeURIComponent(query),

          25000
        );

        if (
          data.remark ||
          !Array.isArray(data.elements)
        ) {

          throw new Error(
            "Incomplete map response"
          );
        }

        return data.elements;

      } catch (error) {

        console.warn(error);
      }
    }

    throw new Error(
      "OSM data unavailable"
    );
  }

  /* =============================
     Live map
  ============================= */

  async function initializeMap() {

    if (
      mapLoading ||
      $("home").hidden ||
      $("environment-section").hidden
    ) return;

    if (map) {

      map.invalidateSize({
        pan: false
      });

      return;
    }

    mapLoading = true;

    try {

      const L = await loadLeaflet();

      if (
        $("home").hidden ||
        $("environment-section").hidden
      ) return;

      map = L.map("aw-live-map", {

        scrollWheelZoom: false,
        touchZoom: true,
        keyboard: true,

        minZoom: 4,
        maxZoom: 20

      }).setView(

        [PARK.lat, PARK.lon],
        PARK.zoom
      );

      tiles = L.tileLayer(

        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

        {
          maxZoom: 20,
          maxNativeZoom: 19,

          attribution:

            '&copy; <a href="https://www.openstreetmap.org/copyright">' +
            'OpenStreetMap contributors</a>'
        }
      );

      let receivedTile = false;

      tiles.on("tileload", () => {

        receivedTile = true;
      });

      tiles.on("tileerror", () => {

        if (!receivedTile) {

          $("aw-map-status").textContent =

            "Base map tiles unavailable. " +
            "Check your connection.";

          $("aw-retry").hidden = false;
        }
      });

      tiles.addTo(map);

      pathsLayer =
        L.layerGroup().addTo(map);

      routesLayer =
        L.layerGroup().addTo(map);

      editingLayer =
        L.layerGroup().addTo(map);

      map.on("click", event => {

        if (editingRoute) {

          addEditingPoint(
            event.latlng
          );
        }
      });

      renderRoutes();

      await loadWalkingPaths();

      syncGPS();

      requestAnimationFrame(() => {

        map.invalidateSize({
          pan: false
        });
      });

    } catch (error) {

      console.warn(error);

      if (map) {

        map.remove();
        map = null;
        tiles = null;
        pathsLayer = null;
        routesLayer = null;
        editingLayer = null;
        gpsMarker = null;
        gpsCircle = null;
      }

      $("aw-map-status").textContent =

        "Map could not be loaded. " +
        "Check the internet connection.";

      $("aw-retry").hidden = false;

    } finally {

      mapLoading = false;
    }
  }

  /* =============================
     Actual mapped walking paths
  ============================= */

  async function loadWalkingPaths() {

    if (
      pathsLoading ||
      !pathsLayer
    ) return;

    if (
      Date.now() - lastPathRequest < 30000
    ) return;

    pathsLoading = true;
    lastPathRequest = Date.now();

    $("aw-map-status").textContent =
      "Loading walking paths...";

    const query = `
      [out:json][timeout:20];

      way["highway"~
        "^(footway|path|pedestrian|steps|track|cycleway|living_street)$"]
        (around:${PARK.radius},${PARK.lat},${PARK.lon});

      out geom;
    `;

    try {

      const elements =
        await overpass(query);

      osmPaths = [];

      pathsLayer.clearLayers();

      for (const element of elements) {

        const tags = element.tags || {};

        if (
          ["private", "no"].includes(tags.foot) ||
          ["private", "no"].includes(tags.access)
        ) continue;

        if (
          tags.highway === "cycleway" &&
          !["yes", "designated", "permissive"]
            .includes(tags.foot)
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

        osmPaths.push({
          points,
          stairs: tags.highway === "steps"
        });

        L.polyline(points, {

          color: "#FFFFFF",
          weight: 6,
          opacity: 0.95,
          interactive: false

        }).addTo(pathsLayer);

        L.polyline(points, {

          color:
            tags.highway === "steps"
              ? "#A07845"
              : "#859A82",

          weight: 3,

          dashArray:
            tags.highway === "steps"
              ? "4 6"
              : undefined,

          opacity: 0.9,
          interactive: false

        }).addTo(pathsLayer);
      }

      renderRoutes();

      $("aw-map-status").textContent =

        osmPaths.length

          ? osmPaths.length +
            " mapped path features. " +
            "Accessibility is unverified."

          : "No mapped paths returned. " +
            "Use the base map for route setup.";

      $("aw-retry").hidden =
        osmPaths.length > 0;

    } catch (error) {

      $("aw-map-status").textContent =

        "Walking path data unavailable. " +
        "The base map can still be used.";

      $("aw-retry").hidden = false;

    } finally {

      pathsLoading = false;
    }
  }

  /* =============================
     Route display
  ============================= */

  function renderRouteList() {

    const list = $("aw-route-list");

    list.replaceChildren();

    for (const id of ["A", "B", "C"]) {

      const route = ROUTES[id];
      const points = routeData[id];

      const row =
        document.createElement("div");

      row.className =
        "aw-route-row";

      const swatch =
        document.createElement("span");

      swatch.className =
        "aw-route-color";

      swatch.style.background =
        route.color;

      const copy =
        document.createElement("div");

      copy.className =
        "aw-route-copy";

      const name =
        document.createElement("strong");

      name.textContent =
        route.name;

      const desc =
        document.createElement("small");

      desc.textContent =
        route.description;

      copy.append(name, desc);

      const length =
        document.createElement("span");

      length.className =
        "aw-route-distance";

      length.textContent =

        points.length >= 2

          ? Math.round(
              routeLength(points)
            ) + " m"

          : "Not mapped";

      row.append(
        swatch,
        copy,
        length
      );

      list.appendChild(row);
    }
  }

  function renderRoutes() {

    renderRouteList();

    if (!routesLayer) return;

    routesLayer.clearLayers();

    for (const id of ["A", "B", "C"]) {

      if (editingRoute === id) continue;

      const points =
        routeData[id];

      if (points.length < 2) continue;

      const active =

        selectedRoute === "all" ||
        selectedRoute === id;

      const weight =

        selectedRoute === id
          ? 9
          : 6;

      L.polyline(points, {

        color: "#FFFFFF",

        weight: weight + 4,

        opacity: active ? 1 : 0.35,

        interactive: false,

        lineCap: "round",
        lineJoin: "round"

      }).addTo(routesLayer);

      L.polyline(points, {

        color: ROUTES[id].color,

        weight,

        opacity: active ? 1 : 0.28,

        lineCap: "round",
        lineJoin: "round"

      })

      .addTo(routesLayer)

      .bindPopup(

        ROUTES[id].name + "<br>" +

        ROUTES[id].description +

        "<br>Manually mapped field route"
      );

      L.circleMarker(points[0], {

        radius: 6,

        color: ROUTES[id].color,

        weight: 3,

        fillColor: "#FFFFFF",
        fillOpacity: 1,

        opacity: active ? 1 : 0.3

      }).addTo(routesLayer);

      L.circleMarker(
        points[points.length - 1],

        {

          radius: 6,

          color: "#FFFFFF",

          weight: 2,

          fillColor: ROUTES[id].color,

          fillOpacity: active ? 1 : 0.3

        }

      ).addTo(routesLayer);
    }

    syncGPS();
  }

  function selectRoute(id) {

    selectedRoute = id;

    document.querySelectorAll(
      "[data-route]"
    ).forEach(button => {

      button.setAttribute(

        "aria-pressed",

        String(
          button.dataset.route === id
        )
      );
    });

    renderRoutes();

    if (
      map &&
      id !== "all" &&
      routeData[id].length >= 2
    ) {

      map.fitBounds(

        L.latLngBounds(routeData[id]),

        {
          padding: [35, 35],
          maxZoom: 19
        }
      );
    }
  }

  /* =============================
     Snap points to mapped paths
  ============================= */

  function snapToPath(latlng) {

    if (
      !map ||
      !osmPaths.length ||
      !$("aw-snap").checked
    ) {

      return [latlng.lat, latlng.lng];
    }

    const target =
      map.latLngToLayerPoint(latlng);

    let best = null;
    let bestDistance = 14;

    for (const path of osmPaths) {

      for (
        let i = 1;
        i < path.points.length;
        i++
      ) {

        const a =
          map.latLngToLayerPoint(
            path.points[i - 1]
          );

        const b =
          map.latLngToLayerPoint(
            path.points[i]
          );

        const dx = b.x - a.x;
        const dy = b.y - a.y;

        const denominator =
          dx * dx + dy * dy;

        if (!denominator) continue;

        const t = Math.max(

          0,

          Math.min(

            1,

            (
              (target.x - a.x) * dx +
              (target.y - a.y) * dy
            ) / denominator
          )
        );

        const x = a.x + t * dx;
        const y = a.y + t * dy;

        const d =
          Math.hypot(
            target.x - x,
            target.y - y
          );

        if (d < bestDistance) {

          bestDistance = d;

          best = L.point(x, y);
        }
      }
    }

    if (!best) {

      return [latlng.lat, latlng.lng];
    }

    const point =
      map.layerPointToLatLng(best);

    return [point.lat, point.lng];
  }

  /* =============================
     Route editing
  ============================= */

  function startEditing(reset) {

    if (!map) {

      $("aw-editor-message").textContent =
        "Load the map first.";

      return;
    }

    editingRoute =
      $("aw-edit-route").value;

    editingPoints = reset

      ? []

      : routeData[editingRoute]
          .map(p => [...p]);

    $("aw-edit-controls").hidden =
      false;

    $("aw-edit-route").disabled = true;

    $("aw-edit-start").disabled = true;

    $("aw-edit-new").disabled = true;

    renderRoutes();
    renderEditing();

    $("aw-live-map").scrollIntoView({

      behavior: "auto",
      block: "center"
    });
  }

  function addEditingPoint(latlng) {

    const point =
      snapToPath(latlng);

    if (!validPoint(point)) {

      $("aw-edit-status").textContent =

        "Select a point near Yurim Park.";

      return;
    }

    if (editingPoints.length >= 3000) {

      return;
    }

    editingPoints.push(point);

    renderEditing();
  }

  function renderEditing() {

    if (!editingLayer) return;

    editingLayer.clearLayers();

    if (!editingRoute) return;

    const color =
      ROUTES[editingRoute].color;

    if (editingPoints.length >= 2) {

      L.polyline(editingPoints, {

        color: "#FFFFFF",

        weight: 10,

        interactive: false

      }).addTo(editingLayer);

      L.polyline(editingPoints, {

        color,

        weight: 6,

        interactive: false

      }).addTo(editingLayer);
    }

    editingPoints.forEach(point => {

      L.circleMarker(point, {

        radius: 4,

        color,

        weight: 2,

        fillColor: "#FFFFFF",
        fillOpacity: 1,

        interactive: false

      }).addTo(editingLayer);
    });

    $("aw-edit-status").textContent =

      "Editing Route " + editingRoute +

      " · " + editingPoints.length +

      " points · " +

      Math.round(
        routeLength(editingPoints)
      ) + " m";

    $("aw-save").disabled =
      editingPoints.length < 2;

    $("aw-undo").disabled =
      editingPoints.length === 0;
  }

  function finishEditing(save) {

    if (!editingRoute) return;

    if (save) {

      if (editingPoints.length < 2) {

        return;
      }

      routeData[editingRoute] =

        editingPoints.map(p => [

          Number(p[0].toFixed(7)),
          Number(p[1].toFixed(7))
        ]);

      const stored = saveRoutes();

      $("aw-editor-message").textContent =

        stored

          ? "Route saved on this device."

          : "Route saved for this session. " +
            "Export it before closing.";
    }

    editingRoute = null;

    editingPoints = [];

    editingLayer?.clearLayers();

    $("aw-edit-controls").hidden = true;

    $("aw-edit-route").disabled = false;

    $("aw-edit-start").disabled = false;

    $("aw-edit-new").disabled = false;

    renderRoutes();
  }

  /* =============================
     Export / Import
  ============================= */

  function exportRoutes() {

    const data = {

      park: "Yurim Cultural Park",

      coordinateOrder: "latitude, longitude",

      source:
        "Manually mapped field-surveyed routes",

      routes: routeData

    };

    $("aw-json").value =

      JSON.stringify(data, null, 2);

    $("aw-json").hidden = false;

    $("aw-download").hidden = false;

    $("aw-apply-json").hidden = true;

    $("aw-editor-message").textContent =

      "Copy or download this JSON and " +
      "publish it as routes.json.";
  }

  function downloadRoutes() {

    exportRoutes();

    const blob = new Blob(

      [$("aw-json").value],

      { type: "application/json" }
    );

    const url =
      URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;

    link.download = "routes.json";

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );
  }

  function importRoutes() {

    if (editingRoute) {

      $("aw-editor-message").textContent =
        "Finish or cancel route editing first.";

      return;
    }

    try {

      routeData = validateRoutes(

        JSON.parse(
          $("aw-json").value
        )
      );

      saveRoutes();

      renderRoutes();

      $("aw-editor-message").textContent =
        "Route data imported.";

    } catch (error) {

      $("aw-editor-message").textContent =
        "Invalid JSON or route coordinates.";
    }
  }

  /* =============================
     GPS
  ============================= */

  function clearGPS() {

    gpsMarker?.remove();
    gpsCircle?.remove();

    gpsMarker = null;
    gpsCircle = null;
  }

  function stopLocation(message) {

    requestId++;

    if (watchId !== null) {

      navigator.geolocation.clearWatch(
        watchId
      );

      watchId = null;
    }

    position = null;

    clearGPS();

    [

      "env-latitude",
      "env-longitude",
      "env-accuracy",
      "env-gps-time"

    ].forEach(id => {

      $(id).textContent = "—";
    });

    $("aw-gps-state").textContent =
      "Not enabled";

    $("aw-gps-once").disabled = false;

    $("aw-gps-live").disabled = false;

    $("aw-gps-stop").hidden = true;

    $("env-gps-message").textContent =

      message || "Location access stopped.";
  }

  function syncGPS() {

    if (!map || !position) {

      clearGPS();
      return;
    }

    const stale =

      Date.now() - position.timestamp >
      30000;

    const color =

      stale
        ? "#8794A3"
        : "#387ECF";

    const coords = [

      position.lat,
      position.lon
    ];

    if (!gpsMarker) {

      gpsMarker = L.circleMarker(

        coords,

        {

          radius: 7,

          color: "#FFFFFF",

          weight: 2,

          fillColor: color,

          fillOpacity: 1

        }

      ).addTo(map);

    } else {

      gpsMarker.setLatLng(coords);

      gpsMarker.setStyle({

        fillColor: color
      });
    }

    if (!gpsCircle) {

      gpsCircle = L.circle(

        coords,

        {

          radius: position.accuracy,

          color,

          fillColor: color,

          fillOpacity: 0.12,

          weight: 1,

          interactive: false

        }

      ).addTo(map);

    } else {

      gpsCircle.setLatLng(coords);

      gpsCircle.setRadius(
        position.accuracy
      );

      gpsCircle.setStyle({

        color,

        fillColor: color
      });
    }

    gpsMarker.bringToFront();

    if (stale) {

      $("env-gps-message").textContent =

        "Last known location. " +
        "Update your position.";
    }
  }

  function requestLocation(live) {

    if (
      !window.isSecureContext ||
      !navigator.geolocation
    ) {

      $("env-gps-message").textContent =

        "Location requires HTTPS " +
        "and a supported browser.";

      return;
    }

    stopLocation();

    const token = requestId;

    $("aw-gps-state").textContent =
      "Requesting";

    $("aw-gps-once").disabled = true;

    $("aw-gps-live").disabled = true;

    $("aw-gps-stop").hidden = false;

    $("env-gps-message").textContent =
      "Waiting for location permission.";

    const success = result => {

      if (token !== requestId) return;

      const c = result.coords;

      if (
        !Number.isFinite(c.latitude) ||
        !Number.isFinite(c.longitude) ||
        !Number.isFinite(c.accuracy)
      ) return;

      position = {

        lat: c.latitude,

        lon: c.longitude,

        accuracy: c.accuracy,

        timestamp: result.timestamp

      };

      $("env-latitude").textContent =
        c.latitude.toFixed(6);

      $("env-longitude").textContent =
        c.longitude.toFixed(6);

      $("env-accuracy").textContent =
        Math.ceil(c.accuracy) + " m";

      $("env-gps-time").textContent =

        new Date(
          result.timestamp
        ).toLocaleTimeString("en-GB");

      $("aw-gps-state").textContent =

        live
          ? "Tracking"
          : "Location received";

      $("env-gps-message").textContent =

        c.accuracy > 50

          ? "Low location accuracy."

          : "Location received.";

      if (!live) {

        $("aw-gps-once").disabled =
          false;

        $("aw-gps-live").disabled =
          false;
      }

      syncGPS();
    };

    const failure = error => {

      if (token !== requestId) return;

      const messages = {

        1: "Location permission denied.",

        2: "Location unavailable.",

        3: "Location request timed out."
      };

      stopLocation(

        messages[error.code] ||

        "Location could not be received."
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

  /* =============================
     DEM terrain analysis
  ============================= */

  async function fetchTerrain() {

    const spacing = 90;

    const points = [];

    const metersPerDegree = 111195;

    for (let r = -1; r <= 1; r++) {

      for (let c = -1; c <= 1; c++) {

        points.push([

          PARK.lat +
          r * spacing / metersPerDegree,

          PARK.lon +
          c * spacing /
          (
            metersPerDegree *
            Math.cos(
              PARK.lat * Math.PI / 180
            )
          )
        ]);
      }
    }

    const params = new URLSearchParams({

      latitude: points.map(
        p => p[0].toFixed(7)
      ).join(","),

      longitude: points.map(
        p => p[1].toFixed(7)
      ).join(",")
    });

    const data = await fetchJSON(

      "https://api.open-meteo.com/v1/elevation?" +

      params.toString()
    );

    const e = data.elevation;

    if (
      !Array.isArray(e) ||
      e.length !== 9 ||
      !e.every(Number.isFinite)
    ) {

      throw new Error("Incomplete DEM");
    }

    const grades = [];

    function calculate(a, b) {

      const d =
        distance(points[a], points[b]);

      grades.push(

        Math.abs(e[a] - e[b]) / d * 100
      );
    }

    for (let r = 0; r < 3; r++) {

      for (let c = 0; c < 3; c++) {

        const i = r * 3 + c;

        if (r < 2) calculate(i, i + 3);

        if (c < 2) calculate(i, i + 1);
      }
    }

    return {

      elevation: e[4],

      min: Math.min(...e),

      max: Math.max(...e),

      average:

        grades.reduce(
          (a, b) => a + b, 0
        ) / grades.length,

      maximum: Math.max(...grades)
    };
  }

  /* =============================
     Mapped vegetation
  ============================= */

  async function fetchVegetation() {

    const area =

      `(around:${PARK.radius},${PARK.lat},${PARK.lon})`;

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

    const data = await overpass(query);

    let trees = 0;
    let woods = 0;

    data.forEach(element => {

      const tags = element.tags || {};

      if (tags.natural === "tree") {

        trees++;

      } else {

        woods++;
      }
    });

    return { trees, woods };
  }

  /* =============================
     Approximate solar position
  ============================= */

  function renderSun() {

    const now = new Date();

    const year = now.getUTCFullYear();

    const day =
      (
        now.getTime() -
        Date.UTC(year, 0, 1)
      ) / 86400000;

    const rad = Math.PI / 180;

    const utcHour =

      now.getUTCHours() +

      now.getUTCMinutes() / 60 +

      now.getUTCSeconds() / 3600;

    const gamma =

      2 * Math.PI / 365 *

      (day + (utcHour - 12) / 24);

    const eqTime = 229.18 * (

      0.000075 +

      0.001868 * Math.cos(gamma) -

      0.032077 * Math.sin(gamma) -

      0.014615 * Math.cos(2 * gamma) -

      0.040849 * Math.sin(2 * gamma)
    );

    const declination =

      0.006918 -

      0.399912 * Math.cos(gamma) +

      0.070257 * Math.sin(gamma) -

      0.006758 * Math.cos(2 * gamma) +

      0.000907 * Math.sin(2 * gamma) -

      0.002697 * Math.cos(3 * gamma) +

      0.00148 * Math.sin(3 * gamma);

    const solarMinutes =

      (
        (
          utcHour * 60 +
          eqTime +
          4 * PARK.lon
        ) % 1440 + 1440
      ) % 1440;

    const hourAngle =

      (solarMinutes / 4 - 180) * rad;

    const lat = PARK.lat * rad;

    const altitude = Math.asin(

      Math.max(-1, Math.min(1,

        Math.sin(lat) *

        Math.sin(declination) +

        Math.cos(lat) *

        Math.cos(declination) *

        Math.cos(hourAngle)

      ))

    ) / rad;

    const azimuth =

      (
        Math.atan2(

          Math.sin(hourAngle),

          Math.cos(hourAngle) *
          Math.sin(lat) -

          Math.tan(declination) *
          Math.cos(lat)

        ) / rad + 180 + 360
      ) % 360;

    $("aw-sun").textContent =

      altitude.toFixed(1) + "°";

    $("aw-sun-direction").textContent =

      altitude > 0

        ? Math.round(azimuth) + "°"

        : "Below horizon";

    $("aw-shade").textContent =

      altitude <= 0

        ? "Nighttime"

        : vegetation &&
          vegetation.trees + vegetation.woods > 0

          ? "Possible near vegetation"

          : "Unknown";
  }

  /* =============================
     Environment refresh
  ============================= */

  async function loadConditions() {

    if (conditionsLoading) return;

    if (
      Date.now() - lastConditionsRequest
        < 60000
    ) {

      $("aw-conditions-status").textContent =

        "Please wait before refreshing.";

      return;
    }

    conditionsLoading = true;
    lastConditionsRequest = Date.now();

    $("aw-conditions-load").disabled = true;

    $("aw-conditions-status").textContent =

      "Loading environmental data...";

    try {

      const [terrain, trees] =

        await Promise.allSettled([

          fetchTerrain(),

          fetchVegetation()
        ]);

      if (terrain.status === "fulfilled") {

        const t = terrain.value;

        $("aw-elevation").textContent =

          t.elevation.toFixed(1) + " m";

        $("aw-elevation-range").textContent =

          t.min.toFixed(1) + "–" +

          t.max.toFixed(1) + " m";

        $("aw-slope").textContent =

          t.average.toFixed(1) + "%";

        $("aw-max-slope").textContent =

          t.maximum.toFixed(1) + "%";

      } else {

        [

          "aw-elevation",
          "aw-elevation-range",
          "aw-slope",
          "aw-max-slope"

        ].forEach(id => {

          $(id).textContent = "Unavailable";
        });
      }

      if (trees.status === "fulfilled") {

        vegetation = trees.value;

        $("aw-trees").textContent =
          vegetation.trees;

        $("aw-woods").textContent =
          vegetation.woods;

      } else {

        vegetation = null;

        $("aw-trees").textContent =
          "Unknown";

        $("aw-woods").textContent =
          "Unknown";
      }

      renderSun();

      const loaded =

        [terrain, trees].filter(
          r => r.status === "fulfilled"
        ).length;

      $("aw-conditions-status").textContent =

        loaded === 2

          ? "Public environmental estimates loaded."

          : loaded === 1

            ? "Partial environmental data loaded."

            : "Environmental data unavailable.";

    } finally {

      conditionsLoading = false;

      $("aw-conditions-load").disabled = false;

      $("aw-conditions-load").textContent =
        "Refresh data";
    }
  }

  /* =============================
     Events
  ============================= */

  function bindEvents() {

    $("aw-center-park").onclick = () => {

      map?.setView(

        [PARK.lat, PARK.lon],

        PARK.zoom
      );
    };

    $("aw-center-gps").onclick = () => {

      if (!position) {

        requestLocation(false);

        return;
      }

      if (
        Date.now() - position.timestamp >
        30000
      ) {

        $("env-gps-message").textContent =
          "Update your position first.";

        return;
      }

      map?.setView(

        [position.lat, position.lon],

        18
      );
    };

    document.querySelectorAll(
      "[data-route]"
    ).forEach(button => {

      button.onclick = () =>

        selectRoute(
          button.dataset.route
        );
    });

    $("aw-show-paths").onchange = event => {

      if (!map || !pathsLayer) return;

      if (event.target.checked) {

        pathsLayer.addTo(map);

      } else {

        map.removeLayer(pathsLayer);
      }
    };

    $("aw-edit-start").onclick = () =>

      startEditing(false);

    $("aw-edit-new").onclick = () =>

      startEditing(true);

    $("aw-undo").onclick = () => {

      editingPoints.pop();

      renderEditing();
    };

    $("aw-cancel").onclick = () =>

      finishEditing(false);

    $("aw-save").onclick = () =>

      finishEditing(true);

    $("aw-export").onclick =

      exportRoutes;

    $("aw-download").onclick =

      downloadRoutes;

    $("aw-import").onclick = () => {

      $("aw-json").hidden = false;

      $("aw-json").value = "";

      $("aw-apply-json").hidden = false;

      $("aw-download").hidden = true;
    };

    $("aw-apply-json").onclick =

      importRoutes;

    $("aw-gps-once").onclick = () =>

      requestLocation(false);

    $("aw-gps-live").onclick = () =>

      requestLocation(true);

    $("aw-gps-stop").onclick = () =>

      stopLocation();

    $("aw-conditions-load").onclick =

      loadConditions;

    $("aw-retry").onclick = () => {

      if (!map) {

        initializeMap();

      } else {

        tiles?.redraw();

        loadWalkingPaths();
      }
    };

    const observer = new MutationObserver(

      () => {

        if (
          $("home").hidden ||
          $("environment-section").hidden
        ) {

          stopLocation();

          return;
        }

        initializeMap();

        requestAnimationFrame(() => {

          map?.invalidateSize({
            pan: false
          });
        });
      }
    );

    [

      $("home"),
      $("environment-section")

    ].forEach(element => {

      observer.observe(element, {

        attributes: true,

        attributeFilter: ["hidden"]
      });
    });

    window.addEventListener(

      "resize",

      () => map?.invalidateSize()
    );

    document.addEventListener(

      "visibilitychange",

      () => {

        if (document.hidden) {

          stopLocation();

        } else {

          renderSun();

          initializeMap();
        }
      }
    );

    window.addEventListener(

      "pagehide",

      () => stopLocation()
    );
  }

  /* =============================
     Initialize
  ============================= */

  async function initialize() {

    if (!createInterface()) return;

    installStyles();

    bindEvents();

    renderSun();

    await loadRoutes();

    renderRouteList();

    initializeMap();

    setInterval(() => {

      if (!document.hidden) {

        renderSun();

        syncGPS();
      }

    }, 15000);

    console.info(

      "AllWays v1.7 Yurim module ready."
    );
  }

  initialize();

})();
