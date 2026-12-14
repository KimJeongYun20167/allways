
"use strict";

/*
 * AllWays v1.3
 * Environment and location module
 *
 * DEM: Copernicus GLO-90 via Open-Meteo
 * Vegetation: OpenStreetMap / Overpass API
 * Location: Browser Geolocation API
 *
 * Environmental estimates are not verified
 * accessibility measurements.
 */

(() => {

  const PARK = {
    name: "Eungubi Park",
    latitude: 36.375038,
    longitude: 127.323363
  };

  const EARTH_RADIUS = 6371000;
  const DEM_SPACING = 90;
  const SEARCH_RADIUS = 350;

  const DEM_API =
    "https://api.open-meteo.com/v1/elevation";

  const OSM_API =
    "https://overpass-api.de/api/interpreter";

  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;

  let watchId = null;
  let locationRequest = 0;
  let locationMode = "idle";
  let position = null;

  let environmentData = null;
  let lastFetch = 0;
  let loading = false;

  let ui = {};

  const $ = id => document.getElementById(id);

  /* ==============================
     Geographic calculations
  ============================== */

  function distanceBetween(a, b) {

    const lat1 = a.latitude * RAD;
    const lat2 = b.latitude * RAD;

    const dLat =
      (b.latitude - a.latitude) * RAD;

    const dLon =
      (b.longitude - a.longitude) * RAD;

    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(dLon / 2) ** 2;

    return 2 * EARTH_RADIUS *
      Math.asin(Math.sqrt(Math.min(1, h)));
  }

  function offsetPoint(origin, north, east) {

    return {
      latitude:
        origin.latitude +
        north / EARTH_RADIUS * DEG,

      longitude:
        origin.longitude +
        east /
        (
          EARTH_RADIUS *
          Math.cos(origin.latitude * RAD)
        ) * DEG
    };
  }

  function buildSampleGrid() {

    const points = [];

    for (let row = -1; row <= 1; row++) {

      for (let col = -1; col <= 1; col++) {

        points.push(
          offsetPoint(
            PARK,
            -row * DEM_SPACING,
            col * DEM_SPACING
          )
        );
      }
    }

    return points;
  }

  /* ==============================
     Network requests
  ============================== */

  async function fetchJSON(url) {

    const controller =
      new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      25000
    );

    try {

      const response = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer"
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

  /* ==============================
     DEM analysis
  ============================== */

  async function fetchTerrain() {

    const points = buildSampleGrid();

    const params = new URLSearchParams({
      latitude: points.map(
        p => p.latitude.toFixed(7)
      ).join(","),

      longitude: points.map(
        p => p.longitude.toFixed(7)
      ).join(",")
    });

    const data = await fetchJSON(
      DEM_API + "?" + params.toString()
    );

    if (
      !Array.isArray(data.elevation) ||
      data.elevation.length !== 9 ||
      !data.elevation.every(
        value => Number.isFinite(value)
      )
    ) {
      throw new Error(
        "Incomplete DEM response"
      );
    }

    const elevations = data.elevation;

    const slopes = [];

    function addSlope(a, b) {

      const horizontalDistance =
        distanceBetween(
          points[a],
          points[b]
        );

      if (horizontalDistance <= 0) {
        return;
      }

      const elevationDifference =
        Math.abs(
          elevations[b] -
          elevations[a]
        );

      const slope =
        elevationDifference /
        horizontalDistance * 100;

      slopes.push(slope);
    }

    for (let r = 0; r < 3; r++) {

      for (let c = 0; c < 3; c++) {

        const index = r * 3 + c;

        if (c < 2) {
          addSlope(index, index + 1);
        }

        if (r < 2) {
          addSlope(index, index + 3);
        }
      }
    }

    return {
      elevation: elevations[4],

      minimum: Math.min(...elevations),

      maximum: Math.max(...elevations),

      averageSlope:
        slopes.reduce(
          (sum, value) => sum + value,
          0
        ) / slopes.length,

      maximumSlope:
        Math.max(...slopes),

      resolution: 90,

      points,

      elevations,

      source:
        "Copernicus DEM GLO-90 / Open-Meteo"
    };
  }

  /* ==============================
     Vegetation information
  ============================== */

  async function fetchVegetation() {

    const area =
      `(around:${SEARCH_RADIUS},` +
      `${PARK.latitude},` +
      `${PARK.longitude})`;

    const query = `
      [out:json][timeout:20];
      (
        nwr["natural"="tree"]${area};
        nwr["natural"="wood"]${area};
        nwr["natural"="tree_row"]${area};
        nwr["landuse"="forest"]${area};
      );
      out tags center;
    `;

    const params = new URLSearchParams({
      data: query
    });

    const data = await fetchJSON(
      OSM_API + "?" + params.toString()
    );

    if (
      data.remark ||
      !Array.isArray(data.elements)
    ) {
      throw new Error(
        "Incomplete vegetation response"
      );
    }

    let trees = 0;
    let woodedAreas = 0;
    let treeRows = 0;

    data.elements.forEach(element => {

      const tags = element.tags || {};

      if (tags.natural === "tree") {

        trees++;

      } else if (
        tags.natural === "tree_row"
      ) {

        treeRows++;

      } else if (
        tags.natural === "wood" ||
        tags.landuse === "forest"
      ) {

        woodedAreas++;
      }
    });

    return {
      trees,
      woodedAreas,
      treeRows,

      total:
        trees + woodedAreas + treeRows,

      radius: SEARCH_RADIUS,

      source: "OpenStreetMap"
    };
  }

  /* ==============================
     Solar position calculation

     Approximate astronomical method.
     Result uses the selected park's
     fixed coordinates and current UTC.
  ============================== */

  function calculateSunPosition(date) {

    const julianDay =
      date.getTime() / 86400000 +
      2440587.5;

    const t =
      (julianDay - 2451545.0) /
      36525;

    function normalize(value) {
      return ((value % 360) + 360) % 360;
    }

    const meanLongitude = normalize(
      280.46646 +
      36000.76983 * t +
      0.0003032 * t * t
    );

    const meanAnomaly = normalize(
      357.52911 +
      35999.05029 * t -
      0.0001537 * t * t
    );

    const m = meanAnomaly * RAD;

    const center =
      (
        1.914602 -
        0.004817 * t -
        0.000014 * t * t
      ) * Math.sin(m) +

      (
        0.019993 -
        0.000101 * t
      ) * Math.sin(2 * m) +

      0.000289 * Math.sin(3 * m);

    const trueLongitude =
      meanLongitude + center;

    const omega =
      125.04 - 1934.136 * t;

    const apparentLongitude =
      trueLongitude -
      0.00569 -
      0.00478 * Math.sin(omega * RAD);

    const obliquity =
      23.439291 -
      0.0130042 * t +
      0.00256 * Math.cos(omega * RAD);

    const lambda =
      apparentLongitude * RAD;

    const epsilon =
      obliquity * RAD;

    const declination = Math.asin(
      Math.sin(epsilon) *
      Math.sin(lambda)
    );

    const rightAscension =
      Math.atan2(
        Math.cos(epsilon) *
        Math.sin(lambda),

        Math.cos(lambda)
      ) * DEG;

    const siderealTime = normalize(
      280.46061837 +
      360.98564736629 *
      (julianDay - 2451545.0) +
      0.000387933 * t * t -
      t * t * t / 38710000
    );

    const hourAngle = (
      normalize(
        siderealTime +
        PARK.longitude -
        rightAscension +
        180
      ) - 180
    ) * RAD;

    const latitude =
      PARK.latitude * RAD;

    const sinAltitude =
      Math.sin(latitude) *
      Math.sin(declination) +

      Math.cos(latitude) *
      Math.cos(declination) *
      Math.cos(hourAngle);

    const altitude =
      Math.asin(
        Math.max(
          -1,
          Math.min(1, sinAltitude)
        )
      ) * DEG;

    const azimuth = normalize(
      Math.atan2(
        Math.sin(hourAngle),

        Math.cos(hourAngle) *
        Math.sin(latitude) -

        Math.tan(declination) *
        Math.cos(latitude)
      ) * DEG + 180
    );

    return {
      altitude,
      azimuth,

      daylight:
        altitude > 0
    };
  }

  function compassDirection(degrees) {

    const directions = [
      "N", "NE", "E", "SE",
      "S", "SW", "W", "NW"
    ];

    return directions[
      Math.round(degrees / 45) % 8
    ];
  }

  function shadeDescription(vegetation, sun) {

    if (!sun.daylight) {

      return (
        "Not applicable after sunset"
      );
    }

    if (!vegetation) {

      return (
        "Unknown — data unavailable"
      );
    }

    if (vegetation.total === 0) {

      return (
        "Unknown — no mapped vegetation"
      );
    }

    return (
      "Possible — mapped vegetation nearby"
    );
  }

  /* ==============================
     Environment interface
  ============================== */

  function createInterface() {

    const home = $("home");

    const fieldGroup =
      home.querySelector(".field-group");

    const section =
      document.createElement("section");

    section.id = "environment-section";

    section.innerHTML = `

      <button
        type="button"
        class="env-location-toggle"
        id="env-location-toggle"
        aria-expanded="false"
        aria-controls="env-location-panel">

        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true">

          <circle cx="12" cy="12" r="7"/>
          <circle cx="12" cy="12" r="2"/>
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>

        </svg>

        Use my location

      </button>

      <div id="env-location-panel" hidden>

        <div class="env-heading">

          <h2>Current location</h2>

          <span id="env-gps-state">
            Not enabled
          </span>

        </div>

        <p
          id="env-gps-message"
          class="env-note"
          role="status">

          Location access is optional.

        </p>

        <dl class="env-data">

          <div>
            <dt>Latitude</dt>
            <dd id="env-latitude">—</dd>
          </div>

          <div>
            <dt>Longitude</dt>
            <dd id="env-longitude">—</dd>
          </div>

          <div>
            <dt>Estimated accuracy</dt>
            <dd id="env-accuracy">—</dd>
          </div>

          <div>
            <dt>Distance from park center</dt>
            <dd id="env-distance">—</dd>
          </div>

          <div>
            <dt>Last updated</dt>
            <dd id="env-gps-time">—</dd>
          </div>

        </dl>

        <div class="env-buttons">

          <button
            class="secondary-button"
            id="env-gps-once">

            Get current location

          </button>

          <button
            class="secondary-button"
            id="env-gps-live">

            Start live tracking

          </button>

          <button
            class="secondary-button"
            id="env-gps-stop"
            hidden>

            Stop location access

          </button>

        </div>

        <p class="env-note">
          Coordinates remain on this device
          and are cleared when location
          access stops.
        </p>

        <p class="env-note">
          Location does not change your
          selected route or starting point.
        </p>

      </div>

      <div class="env-conditions">

        <div class="env-heading">

          <h2>Park Conditions</h2>

          <button
            class="text-button"
            id="env-refresh">

            Load data

          </button>

        </div>

        <p
          id="env-load-status"
          class="env-note"
          role="status">

          Load public terrain and
          vegetation data for Eungubi Park.

        </p>

        <dl class="env-data">

          <div>
            <dt>Center elevation</dt>
            <dd id="env-elevation">—</dd>
          </div>

          <div>
            <dt>Elevation range</dt>
            <dd id="env-range">—</dd>
          </div>

          <div>
            <dt>Mean terrain grade</dt>
            <dd id="env-slope">—</dd>
          </div>

          <div>
            <dt>Maximum sampled grade</dt>
            <dd id="env-max-slope">—</dd>
          </div>

          <div>
            <dt>DEM resolution</dt>
            <dd>90 m</dd>
          </div>

          <div>
            <dt>Shade potential</dt>
            <dd id="env-shade">Unknown</dd>
          </div>

          <div>
            <dt>Mapped trees</dt>
            <dd id="env-trees">—</dd>
          </div>

          <div>
            <dt>Mapped wooded features</dt>
            <dd id="env-woods">—</dd>
          </div>

          <div>
            <dt>Sun elevation</dt>
            <dd id="env-sun">—</dd>
          </div>

          <div>
            <dt>Sun direction</dt>
            <dd id="env-azimuth">—</dd>
          </div>

        </dl>

        <details class="env-details">

          <summary>
            About these estimates
          </summary>

          <p>
            Terrain grades are calculated
            from neighboring DEM samples.
            They are not walking-path
            slope measurements.
          </p>

          <p>
            Vegetation data covers a
            350-meter radius around the
            park center, including nearby
            areas outside the park.
          </p>

          <p>
            Mapped vegetation indicates
            possible shade, not verified
            shade coverage.
          </p>

          <p>
            Solar position is calculated
            for the current date and time.
            Clouds and actual tree
            dimensions are not included.
          </p>

          <p>
            Stairs, curb heights, surface
            conditions and accessibility
            remain unverified.
          </p>

          <p>
            Elevation:
            <a
              href="https://open-meteo.com/en/docs/elevation-api"
              target="_blank"
              rel="noopener noreferrer">

              Open-Meteo / Copernicus DEM

            </a>
          </p>

          <p>
            Vegetation:
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer">

              © OpenStreetMap contributors

            </a>
          </p>

        </details>

        <p class="env-note">
          Estimated environmental data.
          Not a verified accessible route.
        </p>

      </div>
    `;

    fieldGroup.insertAdjacentElement(
      "afterend",
      section
    );

    ui = {
      panel: $("env-location-panel"),
      toggle: $("env-location-toggle"),

      gpsState: $("env-gps-state"),
      gpsMessage: $("env-gps-message"),

      once: $("env-gps-once"),
      live: $("env-gps-live"),
      stop: $("env-gps-stop"),

      refresh: $("env-refresh"),
      status: $("env-load-status")
    };
  }

  /* ==============================
     Minimal module styles
  ============================== */

  function installStyles() {

    const style =
      document.createElement("style");

    style.textContent = `

      #environment-section {
        margin-top: 12px;
      }

      .env-location-toggle {
        display: flex;
        align-items: center;
        gap: 9px;
        min-height: 48px;
        width: 100%;
        padding: 8px 0;
        border: 0;
        background: transparent;
        color: var(--primary, #285C43);
        text-align: left;
        font-size: 14px;
        font-weight: 600;
      }

      .env-location-toggle svg {
        width: 19px;
        height: 19px;
        flex-shrink: 0;
      }

      #env-location-panel {
        padding: 16px 0;
        border-top:
          1px solid var(--border, #D5DED2);
      }

      .env-conditions {
        margin-top: 16px;
        padding-top: 20px;
        border-top:
          1px solid var(--border, #D5DED2);
      }

      .env-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
      }

      .env-heading h2 {
        font-size: 18px;
      }

      .env-heading > span {
        font-size: 12px;
        color: var(--muted, #59695E);
      }

      .env-note {
        margin: 9px 0;
        color: var(--muted, #59695E);
        font-size: 12px;
        line-height: 1.65;
      }

      .env-data {
        margin: 12px 0;
      }

      .env-data > div {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 14px;
        padding: 13px 0;
        border-bottom:
          1px solid var(--border, #D5DED2);
      }

      .env-data dt {
        flex: 1;
        font-size: 13px;
        color: var(--muted, #59695E);
      }

      .env-data dd {
        max-width: 56%;
        margin: 0;
        font-size: 14px;
        font-weight: 600;
        text-align: right;
        overflow-wrap: anywhere;
        font-variant-numeric:
          tabular-nums;
      }

      .env-buttons {
        display: grid;
        gap: 8px;
        margin-top: 14px;
      }

      .env-buttons button {
        margin: 0;
        min-height: 48px;
      }

      #env-gps-stop {
        color: #A13B33;
        border-color: #A13B33;
      }

      .env-details {
        margin-top: 12px;
        font-size: 13px;
      }

      .env-details summary {
        padding: 12px 0;
        min-height: 44px;
        color: var(--primary, #285C43);
        font-weight: 600;
        cursor: pointer;
      }

      .env-details p {
        margin-bottom: 10px;
        line-height: 1.65;
      }

      .env-details a {
        color: var(--primary, #285C43);
        text-decoration: underline;
      }

      #environment-section [hidden] {
        display: none !important;
      }

    `;

    document.head.appendChild(style);
  }

  /* ==============================
     Render solar information
  ============================== */

  function renderSun() {

    const sun =
      calculateSunPosition(new Date());

    $("env-sun").textContent =
      sun.altitude.toFixed(1) + "°";

    $("env-azimuth").textContent =
      sun.daylight
        ? Math.round(sun.azimuth) +
          "° " +
          compassDirection(sun.azimuth)
        : "Below horizon";

    $("env-shade").textContent =
      shadeDescription(
        environmentData?.vegetation,
        sun
      );
  }

  /* ==============================
     Render terrain information
  ============================== */

  function renderTerrain(terrain) {

    if (!terrain) {

      [
        "env-elevation",
        "env-range",
        "env-slope",
        "env-max-slope"
      ].forEach(id => {

        $(id).textContent =
          "Unavailable";
      });

      return;
    }

    $("env-elevation").textContent =
      terrain.elevation.toFixed(1) +
      " m · Estimated";

    $("env-range").textContent =
      terrain.minimum.toFixed(1) +
      "–" +
      terrain.maximum.toFixed(1) +
      " m";

    $("env-slope").textContent =
      terrain.averageSlope.toFixed(1) +
      "% · Estimated";

    $("env-max-slope").textContent =
      terrain.maximumSlope.toFixed(1) +
      "% · Estimated";
  }

  function renderVegetation(vegetation) {

    if (!vegetation) {

      $("env-trees").textContent =
        "Unknown";

      $("env-woods").textContent =
        "Unknown";

      return;
    }

    $("env-trees").textContent =
      String(vegetation.trees);

    $("env-woods").textContent =
      String(
        vegetation.woodedAreas +
        vegetation.treeRows
      );
  }

  /* ==============================
     Refresh environmental data
  ============================== */

  async function refreshEnvironment() {

    if (loading) {
      return;
    }

    if (
      lastFetch &&
      Date.now() - lastFetch < 60000
    ) {

      ui.status.textContent =
        "Please wait one minute between requests.";

      return;
    }

    loading = true;
    lastFetch = Date.now();

    ui.refresh.disabled = true;
    ui.refresh.textContent = "Loading…";

    ui.status.textContent =
      "Requesting public environmental data.";

    try {

      const results =
        await Promise.allSettled([
          fetchTerrain(),
          fetchVegetation()
        ]);

      const terrain =
        results[0].status === "fulfilled"
          ? results[0].value
          : null;

      const vegetation =
        results[1].status === "fulfilled"
          ? results[1].value
          : null;

      environmentData = {
        terrain,
        vegetation,
        updatedAt: Date.now()
      };

      renderTerrain(terrain);
      renderVegetation(vegetation);
      renderSun();

      if (terrain && vegetation) {

        ui.status.textContent =
          "Public data loaded. " +
          "Results are estimated.";

      } else if (terrain || vegetation) {

        ui.status.textContent =
          "Some data is unavailable. " +
          "Available estimates are shown.";

      } else {

        ui.status.textContent =
          "Environmental data could not " +
          "be retrieved. Try again later.";
      }

      console.info(
        "AllWays environmental results",
        results.map(r => r.status)
      );

    } catch (error) {

      ui.status.textContent =
        "Environmental data is unavailable.";

    } finally {

      loading = false;

      ui.refresh.disabled = false;

      ui.refresh.textContent =
        "Refresh data";
    }
  }

  /* ==============================
     Location controls
  ============================== */

  function cancelLocationRequest() {

    locationRequest++;

    if (watchId !== null) {

      navigator.geolocation.clearWatch(
        watchId
      );

      watchId = null;
    }
  }

  function clearCoordinates() {

    position = null;

    [
      "env-latitude",
      "env-longitude",
      "env-accuracy",
      "env-distance",
      "env-gps-time"
    ].forEach(id => {

      $(id).textContent = "—";
    });
  }

  function setLocationMode(mode) {

    locationMode = mode;

    const labels = {
      idle: "Not enabled",
      requesting: "Requesting",
      single: "Location received",
      tracking: "Tracking active",
      stopped: "Stopped",
      error: "Unavailable"
    };

    ui.gpsState.textContent =
      labels[mode];

    const busy =
      mode === "requesting" ||
      mode === "tracking";

    ui.once.disabled = busy;
    ui.live.disabled = busy;

    ui.stop.hidden =
      !busy && mode !== "single";
  }

  function stopLocation(
    message = "Location access stopped."
  ) {

    cancelLocationRequest();

    clearCoordinates();

    setLocationMode("stopped");

    ui.gpsMessage.textContent =
      message;
  }

  function displayPosition(result, live) {

    const coords = result.coords;

    if (
      !Number.isFinite(coords.latitude) ||
      !Number.isFinite(coords.longitude) ||
      !Number.isFinite(coords.accuracy)
    ) {

      stopLocation(
        "Invalid location received."
      );

      setLocationMode("error");

      return;
    }

    position = {
      latitude: coords.latitude,
      longitude: coords.longitude,

      accuracy: coords.accuracy,

      timestamp: result.timestamp
    };

    $("env-latitude").textContent =
      position.latitude.toFixed(6);

    $("env-longitude").textContent =
      position.longitude.toFixed(6);

    $("env-accuracy").textContent =
      Math.ceil(position.accuracy) +
      " m radius";

    const distance =
      distanceBetween(position, PARK);

    $("env-distance").textContent =
      distance >= 1000
        ? (distance / 1000).toFixed(2) +
          " km · Straight line"
        : Math.round(distance) +
          " m · Straight line";

    $("env-gps-time").textContent =
      new Date(
        result.timestamp
      ).toLocaleTimeString("en-GB");

    setLocationMode(
      live ? "tracking" : "single"
    );

    if (position.accuracy > 50) {

      ui.gpsMessage.textContent =
        "Low estimated accuracy. " +
        "Try again in an open area.";

    } else {

      ui.gpsMessage.textContent =
        live
          ? "Live location tracking is active."
          : "Current location received.";
    }
  }

  function handleLocationError(error) {

    cancelLocationRequest();

    clearCoordinates();

    setLocationMode("error");

    const messages = {

      1:
        "Location permission denied. " +
        "Check your browser settings.",

      2:
        "Location could not be determined.",

      3:
        "Location request timed out."
    };

    ui.gpsMessage.textContent =
      messages[error.code] ||
      "Location is unavailable.";
  }

  function requestLocation(live) {

    if (
      !window.isSecureContext ||
      !navigator.geolocation
    ) {

      setLocationMode("error");

      ui.gpsMessage.textContent =
        "Location requires HTTPS and " +
        "a supported browser.";

      return;
    }

    cancelLocationRequest();
    clearCoordinates();

    const request = locationRequest;

    setLocationMode("requesting");

    ui.gpsMessage.textContent =
      "Waiting for location permission.";

    const success = result => {

      if (
        request !== locationRequest ||
        document.hidden ||
        $("home").hidden
      ) {
        return;
      }

      displayPosition(result, live);
    };

    const failure = error => {

      if (request !== locationRequest) {
        return;
      }

      handleLocationError(error);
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

      handleLocationError(error);
    }
  }

  /* ==============================
     Location freshness
  ============================== */

  function checkPositionAge() {

    if (!position) {
      return;
    }

    if (
      Date.now() -
      position.timestamp >
      30000
    ) {

      ui.gpsMessage.textContent =
        "This location estimate is older " +
        "than 30 seconds. It may no " +
        "longer represent your position.";
    }
  }

  /* ==============================
     Events
  ============================== */

  function bindEvents() {

    ui.toggle.addEventListener(
      "click",
      () => {

        const opening =
          ui.panel.hidden;

        ui.panel.hidden = !opening;

        ui.toggle.setAttribute(
          "aria-expanded",
          String(opening)
        );

        if (!opening) {
          stopLocation();
        }
      }
    );

    ui.once.addEventListener(
      "click",
      () => requestLocation(false)
    );

    ui.live.addEventListener(
      "click",
      () => requestLocation(true)
    );

    ui.stop.addEventListener(
      "click",
      () => stopLocation()
    );

    ui.refresh.addEventListener(
      "click",
      refreshEnvironment
    );

    const observer =
      new MutationObserver(() => {

        if (
          $("home").hidden &&
          (
            position ||
            locationMode === "requesting" ||
            locationMode === "tracking"
          )
        ) {

          stopLocation(
            "Location access stopped " +
            "after leaving Explore."
          );
        }
      });

    observer.observe(
      $("home"),
      {
        attributes: true,
        attributeFilter: ["hidden"]
      }
    );

    document.addEventListener(
      "visibilitychange",
      () => {

        if (document.hidden) {
          stopLocation();
        } else {
          renderSun();
        }
      }
    );

    window.addEventListener(
      "pagehide",
      () => stopLocation()
    );
  }

  /* ==============================
     Initialize module
  ============================== */

  function initialize() {

    if (
      $("environment-section") ||
      !$("home")
    ) {
      return;
    }

    createInterface();
    installStyles();
    bindEvents();

    setLocationMode("idle");

    renderSun();

    setInterval(() => {

      if (!document.hidden) {

        renderSun();
        checkPositionAge();
      }

    }, 15000);

    console.info(
      "AllWays Environment v1.3 ready."
    );
  }

  initialize();

})();
