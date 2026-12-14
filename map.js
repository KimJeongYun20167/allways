
"use strict";

/*
 * AllWays v1.5
 * Interactive Map & Official Park Plan
 *
 * Map: OpenStreetMap / Leaflet
 * GPS: Existing environment.js
 * Official plan: Daejeon Metropolitan City
 *
 * Planning documents are not verified
 * as-built accessibility maps.
 */

(() => {

  const PARK = {
    name: "Eungubi Park",
    latitude: 36.375038,
    longitude: 127.323363,
    zoom: 17
  };

  const PLAN = {

    authority:
      "Daejeon Metropolitan City",

    noticeNumber:
      "2026-85",

    noticeDate:
      "April 9, 2026",

    approvalNumber:
      "2026-103",

    approvalDate:
      "April 28, 2026",

    noticeURL:
      "https://www.eum.go.kr/web/gs/gv/" +
      "gvGosiDet.jsp?seq=642717",

    approvalURL:
      "https://www.eum.go.kr/web/gs/gv/" +
      "gvGosiDet.jsp?seq=642746",

    cityURL:
      "https://www.daejeon.go.kr/drh/" +
      "drhGosiView.do?sno=55143",

    drawingURL: null,

    drawingFile: null
  };

  const LEAFLET_BASE =
    "https://unpkg.com/leaflet@1.9.4/dist/";

  const TILE_URL =
    "https://tile.openstreetmap.org/" +
    "{z}/{x}/{y}.png";

  const $ = id =>
    document.getElementById(id);

  let map = null;
  let tiles = null;
  let marker = null;
  let accuracyCircle = null;

  let loading = false;
  let initialized = false;
  let activeTab = "live";
  let leafletPromise = null;
  let mapLoadTimer = null;
  let tileReceived = false;

  /* ==============================
     Library loading
  ============================== */

  function loadResource(type, url, id) {

    return new Promise((resolve, reject) => {

      const previous = $(id);

      if (previous) {

        previous.remove();
      }

      const element =
        document.createElement(
          type === "css" ? "link" : "script"
        );

      element.id = id;

      if (type === "css") {

        element.rel = "stylesheet";
        element.href = url;

      } else {

        element.src = url;
        element.async = true;
      }

      element.crossOrigin = "anonymous";

      const timer = setTimeout(() => {

        element.remove();

        reject(
          new Error(
            "Map resource timed out"
          )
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
          new Error(
            "Map resource unavailable"
          )
        );
      };

      document.head.appendChild(element);
    });
  }

  function loadLeaflet() {

    if (window.L &&
        $("aw-leaflet-css")?.sheet) {

      return Promise.resolve(window.L);
    }

    if (!leafletPromise) {

      leafletPromise = Promise.all([

        loadResource(
          "css",
          LEAFLET_BASE + "leaflet.css",
          "aw-leaflet-css"
        ),

        loadResource(
          "js",
          LEAFLET_BASE + "leaflet.js",
          "aw-leaflet-js"
        )

      ])

      .then(() => {

        if (!window.L) {

          throw new Error(
            "Leaflet unavailable"
          );
        }

        return window.L;
      })

      .catch(error => {

        leafletPromise = null;

        throw error;
      });
    }

    return leafletPromise;
  }

  /* ==============================
     Interface
  ============================== */

  function createInterface() {

    const environment =
      $("environment-section");

    if (!environment) {
      return false;
    }

    const section =
      document.createElement("section");

    section.id = "aw-park-section";

    section.setAttribute(
      "aria-label",
      "Park map and planning documents"
    );

    section.innerHTML = `

      <div class="aw-heading">

        <div>

          <h2>Eungubi Park</h2>

          <p>Daejeon, South Korea</p>

        </div>

      </div>

      <div
        class="aw-tabs"
        role="tablist"
        aria-label="Map view">

        <button
          type="button"
          id="aw-live-tab"
          role="tab"
          aria-selected="true"
          aria-controls="aw-live-panel">

          Live Map

        </button>

        <button
          type="button"
          id="aw-plan-tab"
          role="tab"
          aria-selected="false"
          aria-controls="aw-plan-panel"
          tabindex="-1">

          Official Plan

        </button>

      </div>

      <!-- LIVE MAP -->

      <div
        id="aw-live-panel"
        role="tabpanel"
        aria-labelledby="aw-live-tab">

        <div class="aw-map-frame">

          <div
            id="aw-park-map"
            aria-label="Interactive map of Eungubi Park">
          </div>

          <div id="aw-map-overlay">

            <p id="aw-map-message">
              Loading map...
            </p>

            <button
              type="button"
              class="text-button"
              id="aw-map-retry"
              hidden>

              Retry

            </button>

          </div>

        </div>

        <div class="aw-map-actions">

          <button
            type="button"
            class="secondary-button"
            id="aw-center-park">

            Park

          </button>

          <button
            type="button"
            class="secondary-button"
            id="aw-center-location">

            My location

          </button>

        </div>

        <p
          id="aw-location-status"
          class="aw-note"
          role="status">

          Location is not enabled.

        </p>

        <details class="aw-details">

          <summary>Map information</summary>

          <p>
            The blue dot shows your estimated
            position. Its surrounding circle
            represents reported location accuracy.
          </p>

          <p>
            Paths shown on this map have not
            been verified for accessibility.
          </p>

          <p>
            Moving the map to your location
            may disclose the viewed area
            to the map tile provider.
          </p>

          <p>
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer">

              OpenStreetMap data and attribution

            </a>
          </p>

        </details>

      </div>

      <!-- OFFICIAL PLAN -->

      <div
        id="aw-plan-panel"
        role="tabpanel"
        aria-labelledby="aw-plan-tab"
        hidden>

        <div class="aw-plan-title">

          <h2>Official Park Plan</h2>

          <p>
            Daejeon Metropolitan City
          </p>

        </div>

        <dl class="aw-plan-data">

          <div>

            <dt>Planning notice</dt>

            <dd>2026-85</dd>

          </div>

          <div>

            <dt>Published</dt>

            <dd>April 9, 2026</dd>

          </div>

          <div>

            <dt>Project approval</dt>

            <dd>2026-103</dd>

          </div>

          <div>

            <dt>Approval date</dt>

            <dd>April 28, 2026</dd>

          </div>

        </dl>

        <div class="aw-plan-section">

          <h3>Planned improvements</h3>

          <div class="aw-plan-feature">

            <strong>Ecological pond</strong>

            <span>
              Completion not verified
            </span>

          </div>

          <div class="aw-plan-feature">

            <strong>Observation deck</strong>

            <span>
              Completion not verified
            </span>

          </div>

          <p class="aw-note">

            The project aims to conserve
            the habitat of endangered
            narrow-mouthed toads and provide
            an ecological learning space.

          </p>

        </div>

        <div class="aw-plan-section">

          <h3>Planning drawing</h3>

          <div id="aw-drawing-view">

            <p class="aw-note">

              Original and revised planning
              drawings are available through
              the official government notice.

            </p>

            <p class="aw-note">

              An in-app drawing is not yet
              available. Geographic alignment
              and reuse permissions must
              be verified first.

            </p>

          </div>

          <a
            class="aw-document-link"
            href="${PLAN.noticeURL}"
            target="_blank"
            rel="noopener noreferrer">

            View official plan

          </a>

          <a
            class="aw-document-link"
            href="${PLAN.approvalURL}"
            target="_blank"
            rel="noopener noreferrer">

            View project approval

          </a>

          <a
            class="aw-document-link"
            href="${PLAN.cityURL}"
            target="_blank"
            rel="noopener noreferrer">

            View city government notice

          </a>

        </div>

        <details class="aw-details">

          <summary>About this source</summary>

          <p>

            Source: Daejeon Metropolitan City,
            Official Notices 2026-85 and 2026-103.

          </p>

          <p>

            These documents describe approved
            planning changes. They do not
            establish whether all proposed
            facilities have been completed.

          </p>

          <p>

            Walking paths, stairs, slopes,
            path widths and surface conditions
            require additional data.

          </p>

          <p>

            Planning information is not
            used to calculate or certify
            accessible walking routes.

          </p>

        </details>

      </div>

    `;

    environment.prepend(section);

    return true;
  }

  /* ==============================
     Minimal styles
  ============================== */

  function installStyles() {

    const style =
      document.createElement("style");

    style.id = "aw-map-plan-styles";

    style.textContent = `

      #aw-park-section {
        margin: 24px 0;
      }

      .aw-heading {
        margin-bottom: 16px;
      }

      .aw-heading h2 {
        font-size: 22px;
        font-weight: 650;
        letter-spacing: -0.4px;
        color: var(--dark, #173F2D);
      }

      .aw-heading p {
        margin-top: 4px;
        font-size: 13px;
        color: var(--muted, #59695E);
      }

      .aw-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        margin-bottom: 16px;
        border-bottom:
          1px solid var(--border, #D5DED2);
      }

      .aw-tabs button {
        position: relative;
        min-height: 48px;
        padding: 10px 8px;
        border: 0;
        background: transparent;
        color: var(--muted, #59695E);
        font-size: 14px;
        font-weight: 500;
      }

      .aw-tabs button[aria-selected="true"] {
        color: var(--primary, #285C43);
        font-weight: 650;
      }

      .aw-tabs
      button[aria-selected="true"]::after {
        content: "";
        position: absolute;
        bottom: -1px;
        left: 0;
        right: 0;
        height: 2px;
        background: var(--primary, #285C43);
      }

      .aw-map-frame {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        border: 1px solid
          var(--border, #D5DED2);
        border-radius: 6px;
        background: #E7EEE2;
      }

      #aw-park-map {
        width: 100%;
        height: 360px;
        z-index: 1;
        background: #E7EEE2;
        font-family: inherit;
      }

      #aw-map-overlay {
        position: absolute;
        inset: 0;
        z-index: 500;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 24px;
        background: #E7EEE2;
        text-align: center;
        font-size: 14px;
      }

      .aw-map-actions {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-top: 10px;
      }

      .aw-map-actions button {
        margin: 0;
        min-height: 46px;
        font-size: 14px;
      }

      .aw-note {
        margin: 12px 0;
        color: var(--muted, #59695E);
        font-size: 12px;
        line-height: 1.7;
      }

      .aw-plan-title {
        padding: 8px 0 14px;
      }

      .aw-plan-title h2 {
        font-size: 19px;
        color: var(--dark, #173F2D);
      }

      .aw-plan-title p {
        margin-top: 6px;
        font-size: 13px;
      }

      .aw-plan-data {
        margin: 8px 0 24px;
      }

      .aw-plan-data > div {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 16px;
        padding: 13px 0;
        border-bottom: 1px solid
          var(--border, #D5DED2);
      }

      .aw-plan-data dt {
        color: var(--muted, #59695E);
        font-size: 13px;
      }

      .aw-plan-data dd {
        margin: 0;
        color: var(--text, #24362C);
        font-size: 14px;
        font-weight: 600;
        text-align: right;
      }

      .aw-plan-section {
        margin: 24px 0;
      }

      .aw-plan-section h3 {
        margin-bottom: 12px;
        font-size: 16px;
        font-weight: 650;
      }

      .aw-plan-feature {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 13px 0;
        border-bottom: 1px solid
          var(--border, #D5DED2);
      }

      .aw-plan-feature strong {
        font-size: 14px;
        font-weight: 600;
      }

      .aw-plan-feature span {
        font-size: 12px;
        color: var(--muted, #59695E);
      }

      #aw-drawing-view {
        padding: 12px 15px;
        margin-bottom: 12px;
        border-left: 2px solid
          var(--sage, #A8BDA3);
        background: #EDF0E9;
      }

      .aw-document-link {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 48px;
        margin-top: 8px;
        padding: 12px;
        border: 1px solid
          var(--border, #D5DED2);
        border-radius: 6px;
        color: var(--primary, #285C43);
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
      }

      .aw-document-link:hover {
        background: #E7EEE2;
      }

      .aw-details {
        margin-top: 12px;
      }

      .aw-details summary {
        min-height: 44px;
        padding: 12px 0;
        font-size: 13px;
        font-weight: 600;
        color: var(--primary, #285C43);
        cursor: pointer;
      }

      .aw-details p {
        margin: 8px 0 12px;
        font-size: 12px;
        line-height: 1.7;
      }

      .aw-details a {
        color: var(--primary, #285C43);
      }

      #aw-park-map .leaflet-bar a {
        width: 44px;
        height: 44px;
        line-height: 44px;
      }

      #aw-park-map
      .leaflet-control-attribution {
        font-size: 10px;
      }

      #aw-park-section [hidden] {
        display: none !important;
      }

      @media (min-width: 700px) {

        #aw-park-map {
          height: 430px;
        }
      }

      @media (max-width: 360px) {

        #aw-park-map {
          height: 300px;
        }
      }

    `;

    document.head.appendChild(style);
  }

  /* ==============================
     View state
  ============================== */

  function isVisible() {

    return Boolean(

      $("home") &&
      !$("home").hidden &&

      $("environment-section") &&
      !$("environment-section").hidden &&

      $("park-select")?.value ===
        "eungubi" &&

      !document.hidden
    );
  }

  function setMapStatus(message) {

    $("aw-location-status").textContent =
      message;
  }

  function setOverlay(
    visible,
    message = "Loading map...",
    retry = false
  ) {

    $("aw-map-overlay").hidden =
      !visible;

    $("aw-map-message").textContent =
      message;

    $("aw-map-retry").hidden =
      !retry;
  }

  function showTab(tab, focus = false) {

    activeTab = tab;

    const live =
      tab === "live";

    $("aw-live-panel").hidden =
      !live;

    $("aw-plan-panel").hidden =
      live;

    $("aw-live-tab").setAttribute(
      "aria-selected",
      String(live)
    );

    $("aw-plan-tab").setAttribute(
      "aria-selected",
      String(!live)
    );

    $("aw-live-tab").tabIndex =
      live ? 0 : -1;

    $("aw-plan-tab").tabIndex =
      live ? -1 : 0;

    if (focus) {

      $(
        live
          ? "aw-live-tab"
          : "aw-plan-tab"
      ).focus();
    }

    if (live) {

      initializeMap();

      requestAnimationFrame(() => {

        map?.invalidateSize({
          pan: false
        });
      });
    }
  }

  /* ==============================
     Initialize actual map
  ============================== */

  async function initializeMap() {

    if (
      loading ||
      !isVisible() ||
      activeTab !== "live"
    ) {
      return;
    }

    if (map) {

      map.invalidateSize({
        pan: false
      });

      return;
    }

    loading = true;

    setOverlay(true);

    try {

      const L = await loadLeaflet();

      if (
        !isVisible() ||
        activeTab !== "live"
      ) {
        return;
      }

      map = L.map("aw-park-map", {

        zoomControl: true,
        attributionControl: true,

        scrollWheelZoom: false,

        dragging: true,
        touchZoom: true,

        keyboard: true,

        minZoom: 3,
        maxZoom: 19

      }).setView(

        [
          PARK.latitude,
          PARK.longitude
        ],

        PARK.zoom
      );

      tiles = L.tileLayer(TILE_URL, {

        maxZoom: 19,

        attribution:

          '&copy; <a href="' +
          'https://www.openstreetmap.org/copyright' +
          '">OpenStreetMap contributors</a>'

      });

      tileReceived = false;

      tiles.on("tileload", () => {

        tileReceived = true;

        clearTimeout(mapLoadTimer);

        setOverlay(false);
      });

      tiles.on("tileerror", () => {

        if (!tileReceived) {

          setOverlay(

            true,

            "Map tiles are unavailable. " +
            "Check your connection.",

            true
          );
        }
      });

      tiles.addTo(map);

      L.circleMarker(

        [
          PARK.latitude,
          PARK.longitude
        ],

        {

          radius: 7,

          color: "#FFFFFF",

          weight: 2,

          fillColor: "#285C43",

          fillOpacity: 1

        }

      ).addTo(map)

        .bindPopup(

          "<strong>Eungubi Park</strong>" +
          "<br>Park reference location"

        );

      mapLoadTimer = setTimeout(() => {

        if (!tileReceived) {

          setOverlay(

            true,

            "Map loading timed out.",

            true
          );
        }

      }, 20000);

      requestAnimationFrame(() => {

        map?.invalidateSize({
          pan: false
        });
      });

      syncGPS();

    } catch (error) {

      if (map) {

        map.remove();

        map = null;
        tiles = null;
        marker = null;
        accuracyCircle = null;
      }

      setOverlay(

        true,

        "Unable to load the map. " +
        "Check your internet connection.",

        true
      );

      console.warn(
        "AllWays map error",
        error
      );

    } finally {

      loading = false;
    }
  }

  /* ==============================
     GPS integration
  ============================== */

  function readGPS() {

    const lat =
      $("env-latitude")
        ?.textContent.trim();

    const lon =
      $("env-longitude")
        ?.textContent.trim();

    if (!lat || !lon ||
        lat === "—" || lon === "—") {

      return null;
    }

    const latitude = Number(lat);
    const longitude = Number(lon);

    const accuracy = parseFloat(

      $("env-accuracy")
        ?.textContent || ""

    );

    if (

      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||

      latitude < -90 ||
      latitude > 90 ||

      longitude < -180 ||
      longitude > 180

    ) {
      return null;
    }

    const message =
      $("env-gps-message")
        ?.textContent || "";

    return {

      latitude,
      longitude,

      accuracy:

        Number.isFinite(accuracy) &&
        accuracy >= 0

          ? accuracy

          : null,

      stale:

        /older than|no longer represent/i
          .test(message)
    };
  }

  function clearGPS() {

    if (marker) {

      marker.remove();
      marker = null;
    }

    if (accuracyCircle) {

      accuracyCircle.remove();
      accuracyCircle = null;
    }

    setMapStatus(
      "Location is not enabled."
    );
  }

  function syncGPS() {

    if (!map || !window.L) {
      return;
    }

    const position = readGPS();

    if (!position || !isVisible()) {

      clearGPS();

      return;
    }

    const coordinates = [

      position.latitude,

      position.longitude

    ];

    const color =
      position.stale

        ? "#8794A3"

        : "#387ECF";

    if (!marker) {

      marker = L.circleMarker(

        coordinates,

        {

          radius: 7,
          color: "#FFFFFF",
          weight: 2,

          fillColor: color,

          fillOpacity: 1
        }

      ).addTo(map);

      marker.bindPopup(
        "Estimated current location"
      );

    } else {

      marker.setLatLng(coordinates);

      marker.setStyle({

        fillColor: color
      });
    }

    if (position.accuracy !== null) {

      if (!accuracyCircle) {

        accuracyCircle = L.circle(

          coordinates,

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

        accuracyCircle.setLatLng(
          coordinates
        );

        accuracyCircle.setRadius(
          position.accuracy
        );

        accuracyCircle.setStyle({

          color,

          fillColor: color
        });
      }

    } else if (accuracyCircle) {

      accuracyCircle.remove();

      accuracyCircle = null;
    }

    marker.bringToFront();

    if (position.stale) {

      setMapStatus(

        "Last known position. " +
        "Location may be outdated."

      );

    } else if (
      position.accuracy !== null
    ) {

      setMapStatus(

        "Estimated location accuracy: " +

        Math.ceil(position.accuracy) +

        " m radius."

      );

    } else {

      setMapStatus(
        "Location received."
      );
    }
  }

  /* ==============================
     Map controls
  ============================== */

  function centerPark() {

    if (!map) {

      initializeMap();
      return;
    }

    map.setView(

      [
        PARK.latitude,
        PARK.longitude
      ],

      PARK.zoom,

      {
        animate: false
      }
    );
  }

  function centerLocation() {

    const position = readGPS();

    if (!position) {

      const toggle =
        $("env-location-toggle");

      const panel =
        $("env-location-panel");

      if (toggle && panel?.hidden) {

        toggle.click();
      }

      toggle?.scrollIntoView({

        behavior: "auto",

        block: "center"
      });

      setMapStatus(
        "Enable location access first."
      );

      return;
    }

    if (position.stale) {

      setMapStatus(
        "Update your location first."
      );

      return;
    }

    if (!map) {

      initializeMap();

      return;
    }

    map.setView(

      [
        position.latitude,
        position.longitude
      ],

      17,

      {
        animate: false
      }
    );

    syncGPS();
  }

  function retryMap() {

    if (map && tiles) {

      tileReceived = false;

      clearTimeout(mapLoadTimer);

      setOverlay(true);

      tiles.redraw();

      mapLoadTimer = setTimeout(() => {

        if (!tileReceived) {

          setOverlay(

            true,

            "Map loading timed out.",

            true
          );
        }

      }, 20000);

    } else {

      initializeMap();
    }
  }

  /* ==============================
     Optional authorized drawing

     No unverified document is embedded.
     A future licensed PDF can be loaded
     here without replacing the map.
  ============================== */

  function renderAuthorizedDrawing() {

    const container =
      $("aw-drawing-view");

    if (!PLAN.drawingFile) {

      return;
    }

    const link =
      document.createElement("a");

    link.href =
      PLAN.drawingFile;

    link.target =
      "_blank";

    link.rel =
      "noopener noreferrer";

    link.className =
      "aw-document-link";

    link.textContent =
      "Open planning drawing PDF";

    const note =
      document.createElement("p");

    note.className =
      "aw-note";

    note.textContent =

      "Reference planning document. " +
      "Not aligned with live GPS coordinates.";

    container.replaceChildren(
      link,
      note
    );
  }

  /* ==============================
     Events
  ============================== */

  function bindEvents() {

    $("aw-live-tab")
      .addEventListener(

        "click",

        () => showTab("live")
      );

    $("aw-plan-tab")
      .addEventListener(

        "click",

        () => showTab("plan")
      );

    document.querySelector(".aw-tabs")

      .addEventListener(

        "keydown",

        event => {

          if (
            event.key === "ArrowLeft" ||
            event.key === "ArrowRight"
          ) {

            event.preventDefault();

            showTab(

              activeTab === "live"
                ? "plan"
                : "live",

              true
            );
          }

          if (event.key === "Home") {

            event.preventDefault();

            showTab("live", true);
          }

          if (event.key === "End") {

            event.preventDefault();

            showTab("plan", true);
          }
        }
      );

    $("aw-center-park")
      .addEventListener(

        "click",

        centerPark
      );

    $("aw-center-location")
      .addEventListener(

        "click",

        centerLocation
      );

    $("aw-map-retry")
      .addEventListener(

        "click",

        retryMap
      );

    const gpsObserver =
      new MutationObserver(syncGPS);

    [

      "env-latitude",

      "env-longitude",

      "env-accuracy",

      "env-gps-message"

    ].forEach(id => {

      const target = $(id);

      if (target) {

        gpsObserver.observe(

          target,

          {

            childList: true,

            subtree: true,

            characterData: true

          }
        );
      }
    });

    function handleVisibility() {

      if (!isVisible()) {

        clearGPS();

        return;
      }

      if (activeTab === "live") {

        initializeMap();

        requestAnimationFrame(() => {

          map?.invalidateSize({
            pan: false
          });
        });
      }

      syncGPS();
    }

    const screenObserver =
      new MutationObserver(
        handleVisibility
      );

    [

      $("home"),

      $("environment-section")

    ].forEach(element => {

      if (element) {

        screenObserver.observe(

          element,

          {

            attributes: true,

            attributeFilter: [
              "hidden",
              "class"
            ]

          }
        );
      }
    });

    $("park-select")
      ?.addEventListener(

        "change",

        handleVisibility
      );

    document.addEventListener(

      "visibilitychange",

      handleVisibility
    );

    window.addEventListener(

      "resize",

      handleVisibility
    );

    window.addEventListener(

      "pageshow",

      handleVisibility
    );

    window.addEventListener(

      "pagehide",

      clearGPS
    );
  }

  /* ==============================
     Initialize module
  ============================== */

  function initialize() {

    if (initialized) {
      return;
    }

    if (!createInterface()) {
      return;
    }

    initialized = true;

    installStyles();

    bindEvents();

    renderAuthorizedDrawing();

    const version =
      document.querySelector(
        ".menu-about small"
      );

    if (version) {

      version.textContent =
        "AllWays · v1.5";
    }

    initializeMap();

    console.info(
      "AllWays v1.5 Map and Plan ready."
    );
  }

  function waitForEnvironment() {

    if ($("environment-section")) {

      initialize();
      return;
    }

    const observer =
      new MutationObserver(() => {

        if ($("environment-section")) {

          clearTimeout(timer);

          observer.disconnect();

          initialize();
        }
      });

    observer.observe(

      document.body,

      {

        childList: true,

        subtree: true

      }
    );

    const timer = setTimeout(() => {

      observer.disconnect();

      console.warn(
        "Environment module not found."
      );

    }, 30000);
  }

  if (
    document.readyState === "loading"
  ) {

    document.addEventListener(

      "DOMContentLoaded",

      waitForEnvironment,

      { once: true }
    );

  } else {

    waitForEnvironment();
  }

})();
