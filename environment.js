
"use strict";

/*
 * AllWays v3.1
 *
 * Local OSM walking network
 * Local interpolated terrain model
 * Multiple walking course comparison
 * Start and end markers
 * Compatible with v3.0 UI
 */

(() => {

  const $ = id => document.getElementById(id);

  const center = [36.3606715, 127.3579523];

  const green = "#285C43";

  let paths = [];
  let routes = [];

  let homeMap;
  let resultMap;
  let layer;
  let gps;

  let task;
  let leaflet;

  let terrainError = "";
  let pathError = "";

  let revision = 0;

  // =====================================
  // Geographic distance
  // =====================================

  function distance(a, b) {

    const r = Math.PI / 180;

    const h =
      Math.sin((b[0] - a[0]) * r / 2) ** 2 +
      Math.cos(a[0] * r) *
      Math.cos(b[0] * r) *
      Math.sin((b[1] - a[1]) * r / 2) ** 2;

    return 12742000 *
      Math.asin(Math.sqrt(Math.min(1, h)));
  }

  // =====================================
  // Load external resources
  // =====================================

  function resource(url, css = false) {

    return new Promise((resolve, reject) => {

      const element = document.createElement(
        css ? "link" : "script"
      );

      if (css) {

        element.rel = "stylesheet";
        element.href = url;

      } else {

        element.src = url;

      }

      const timer = setTimeout(() => {

        element.remove();

        reject(
          new Error("Resource timeout: " + url)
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
          new Error("Resource unavailable: " + url)
        );

      };

      document.head.appendChild(element);

    });
  }

  // =====================================
  // Leaflet
  // =====================================

  function mapLibrary() {

    if (!leaflet) {

      leaflet = (async () => {

        for (const cdn of [

          "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/",

          "https://unpkg.com/leaflet@1.9.4/dist/"

        ]) {

          try {

            await resource(
              cdn + "leaflet.css",
              true
            );

            if (!window.L) {

              await resource(
                cdn + "leaflet.js"
              );

            }

            if (window.L) return;

          } catch (error) {

            console.warn(error);

          }
        }

        throw new Error(
          "Map library unavailable"
        );

      })().catch(error => {

        leaflet = null;

        throw error;

      });
    }

    return leaflet;
  }

  // =====================================
  // Create real map
  // =====================================

  function makeMap(id) {

    const map = L.map(id, {

      scrollWheelZoom: false,

      touchZoom: true,

      maxZoom: 19

    }).setView(center, 17);

    L.tileLayer(

      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

      {

        maxZoom: 19,

        attribution:

          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'

      }

    ).addTo(map);

    return map;
  }

  // =====================================
  // Walking network construction
  // =====================================

  function generateRoutes(paths) {

    const graph = new Map();

    function add(id, point) {

      if (!graph.has(id)) {

        graph.set(id, {

          p: point,

          edges: []

        });
      }
    }

    for (const way of paths) {

      if (
        !Array.isArray(way.nodes) ||
        !Array.isArray(way.points)
      ) continue;

      for (let i = 1; i < way.nodes.length; i++) {

        const a = way.nodes[i - 1];

        const b = way.nodes[i];

        const p = way.points[i - 1];

        const q = way.points[i];

        if (!p || !q || a === b) continue;

        add(a, p);

        add(b, q);

        const d = distance(p, q);

        if (!Number.isFinite(d) || d <= 0) {
          continue;
        }

        const tags = way.tags || {};

        if (tags["oneway:foot"] !== "-1") {

          graph.get(a).edges.push({

            to: b,

            d,

            tags

          });
        }

        if (

          !["yes", "1", "true"]
            .includes(tags["oneway:foot"])

        ) {

          graph.get(b).edges.push({

            to: a,

            d,

            tags

          });
        }
      }
    }

    if (!graph.size) return [];

    const starts = [...graph.keys()].sort(

      (a, b) =>

        distance(graph.get(a).p, center) -

        distance(graph.get(b).p, center)

    );

    let best = [];

    // =====================================
    // Dijkstra shortest path search
    // =====================================

    for (const start of starts.slice(0, 30)) {

      const dist = new Map([[start, 0]]);

      const prev = new Map();

      const done = new Set();

      while (true) {

        let u = null;

        let min = Infinity;

        for (const [key, d] of dist) {

          if (!done.has(key) && d < min) {

            u = key;

            min = d;

          }
        }

        if (u === null || min > 850) break;

        done.add(u);

        for (const edge of graph.get(u).edges) {

          const d = min + edge.d;

          if (

            d < (dist.get(edge.to) ?? Infinity)

          ) {

            dist.set(edge.to, d);

            prev.set(edge.to, {

              from: u,

              tags: edge.tags

            });
          }
        }
      }

      // =====================================
      // Generate candidate walking courses
      // =====================================

      const used = new Set();

      const out = [];

      for (const target of [150, 280, 430]) {

        const goals = [...done]

          .filter(key =>

            dist.get(key) >= 50 &&

            !used.has(key)

          )

          .sort((a, b) =>

            Math.abs(dist.get(a) - target) -

            Math.abs(dist.get(b) - target)

          );

        for (const goal of goals.slice(0, 8)) {

          used.add(goal);

          let key = goal;

          const points = [];

          let stairs = false;

          let known = true;

          while (key !== start) {

            points.push(
              graph.get(key).p
            );

            const edge = prev.get(key);

            if (!edge) break;

            stairs ||=

              edge.tags.highway === "steps";

            known &&=

              edge.tags.steps === "no" &&

              edge.tags.highway !== "steps";

            key = edge.from;
          }

          if (key !== start) continue;

          points.push(
            graph.get(start).p
          );

          points.reverse();

          out.push({

            points,

            distance: dist.get(goal),

            steps: stairs

              ? true

              : known

                ? false

                : null,

            description:
              "Mapped walking course"

          });
        }
      }

      if (out.length > best.length) {

        best = out;

      }

      if (out.length >= 24) break;
    }

    return best.map((route, i) => ({

      ...route,

      id: String(i + 1),

      name: "Course " + (i + 1)

    }));
  }

  // =====================================
  // Local data loading
  // =====================================

  function status(message) {

    const element = $("aw22-status");

    if (element) {

      element.textContent = message;

    }
  }

  async function data() {

    if (task) return task;

    task = (async () => {

      pathError = "";

      terrainError = "";

      routes = [];

      status("Loading local walking paths...");

      try {

        const response = await fetch(

          "./paths.json?v=2.2"

        );

        if (!response.ok) {

          throw new Error(

            "paths.json HTTP " + response.status

          );

        }

        const json = await response.json();

        if (!Array.isArray(json.elements)) {

          throw new Error(
            "Invalid walking path data"
          );

        }

        paths = json.elements

          .filter(way =>

            Array.isArray(way.geometry) &&

            Array.isArray(way.nodes) &&

            way.geometry.length ===
              way.nodes.length &&

            way.geometry.length >= 2

          )

          .map(way => ({

            ...way,

            tags: way.tags || {},

            points: way.geometry.map(

              p => [p.lat, p.lon]

            )

          }))

          .filter(way =>

            way.points.every(point =>

              point.every(Number.isFinite)

            )

          );

        routes = generateRoutes(paths);

        if (!routes.length) {

          throw new Error(

            "No connected walking courses"

          );

        }

      } catch (error) {

        pathError = error.message;

        status(pathError);

        console.warn(error);

        return;
      }

      status("Analyzing local terrain...");

      try {

        if (!window.AllWaysSlope) {

          await resource(
            "./slope.js?v=2.2"
          );

        }

        routes = await window.AllWaysSlope

          .analyzeRoutes(routes);

      } catch (error) {

        terrainError = error.message;

        console.warn(error);

      }

      const known = routes.filter(

        route =>

          route.slope?.coverage >= 0.999

      ).length;

      status(

        `${paths.length} mapped path sections · ` +

        `${routes.length} candidate courses · ` +

        `${known} with complete terrain coverage` +

        (terrainError ? " · " + terrainError : "")

      );

      drawHome();

    })().finally(() => {

      task = null;

    });

    return task;
  }

  // =====================================
  // Home walking network
  // =====================================

  function drawHome() {

    if (!homeMap) return;

    layer?.remove();

    layer = L.layerGroup().addTo(homeMap);

    for (const way of paths) {

      L.polyline(way.points, {

        color: "#718471",

        weight: 3.5,

        opacity: 0.85

      }).addTo(layer);
    }
  }

  // =====================================
  // Read user preferences
  // =====================================

  function prefs() {

    const p = {};

    document.querySelectorAll(

      "[data-pref]"

    ).forEach(element => {

      p[element.dataset.pref] =

        element.checked &&

        !element.disabled;

    });

    p.priority =

      document.querySelector(

        'input[name="priority"]:checked'

      )?.value || "shortest";

    return p;
  }

  // =====================================
  // Home interface
  // =====================================

  function initUI() {

    const home = $("home");

    const field = home.querySelector(

      ".field-group"

    );

    for (const id of [

      "start-select",

      "destination-select"

    ]) {

      $(id)?.closest(".select-wrap")

        ?.setAttribute("hidden", "");

      home.querySelector(

        `label[for="${id}"]`

      )?.setAttribute("hidden", "");

    }

    const panel = document.createElement(

      "section"

    );

    panel.id = "aw31-home-panel";

    panel.innerHTML = `

      <h2>Yurim Park</h2>

      <p>Daejeon, South Korea</p>

      <div id="aw22-map"

        style="

          height:360px;

          border-radius:8px;

          z-index:1;

        ">

      </div>

      <div style="

        display:flex;

        gap:8px;

        margin:12px 0;

      ">

        <button

          class="secondary-button"

          id="aw22-gps">

          My Location

        </button>

        <button

          class="secondary-button"

          id="aw22-retry">

          Reload Data

        </button>

      </div>

      <p id="aw22-status" role="status">

        Loading local data...

      </p>

      <small>

        Path data: OpenStreetMap contributors

        (ODbL).

        Terrain: NGII interpolated model.

      </small>

    `;

    field.after(panel);

    $("aw22-retry").onclick = data;

    $("aw22-gps").onclick = locate;

    const helper = $("preferences")

      .querySelector(".helper-text");

    if (helper) {

      helper.textContent =

        "Local path and terrain data are used for route estimates.";

    }

    const notice = home.querySelector(

      ".notice p"

    );

    if (notice) {

      notice.textContent =

        "Automatically generated walking courses, not field-verified tracks.";

    }

    $("find-button").onclick = () => {

      saveState();

      findRoute();

    };

    const version = document.querySelector(

      ".menu-about small"

    );

    if (version) {

      version.textContent = "AllWays · v3.1";

    }
  }

  // =====================================
  // GPS location
  // =====================================

  function locate() {

    if (!navigator.geolocation) {

      status("Location unavailable.");

      return;
    }

    navigator.geolocation.getCurrentPosition(

      position => {

        if (!homeMap) return;

        const point = [

          position.coords.latitude,

          position.coords.longitude

        ];

        gps?.remove();

        gps = L.circleMarker(point, {

          radius: 8,

          color: "#FFFFFF",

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

        status(

          "Location unavailable: " +

          error.message

        );

      },

      {

        enableHighAccuracy: true,

        timeout: 15000

      }

    );
  }

  // =====================================
  // Course comparison design
  // =====================================

  function installComparisonStyles() {

    if ($("aw31-styles")) return;

    const style = document.createElement(

      "style"

    );

    style.id = "aw31-styles";

    style.textContent = `

      .aw31-comparison-title {

        font-size: 21px;

        font-weight: 650;

        margin: 0 0 12px;

        letter-spacing: -0.025em;

        color: #173F2D;

      }

      .aw31-choices {

        display: grid;

        gap: 9px;

        margin: 16px 0 24px;

      }

      .aw31-choice {

        width: 100%;

        display: flex;

        align-items: center;

        justify-content: space-between;

        gap: 12px;

        padding: 17px 16px;

        border: 1px solid #D9DFD4;

        background: transparent;

        border-radius: 8px;

        color: #173F2D;

        font-family: inherit;

        text-align: left;

        cursor: pointer;

      }

      .aw31-choice[aria-pressed="true"] {

        border-color: #285C43;

        background: #E5EDE1;

      }

      .aw31-choice-name {

        display: block;

        font-size: 16px;

        font-weight: 650;

        line-height: 1.35;

      }

      .aw31-choice-meta {

        display: block;

        margin-top: 5px;

        font-size: 12px;

        color: #6D796F;

        font-weight: 400;

      }

      .aw31-choice-grade {

        flex-shrink: 0;

        text-align: right;

      }

      .aw31-choice-grade strong {

        display: block;

        font-size: 21px;

        line-height: 1.2;

        font-weight: 700;

        color: #285C43;

      }

      .aw31-choice-grade small {

        font-size: 11px;

        color: #6D796F;

        font-weight: 400;

      }

      .aw31-point-label {

        background: #FFFFFF !important;

        color: #173F2D !important;

        border: 1px solid #D9DFD4 !important;

        border-radius: 5px !important;

        padding: 5px 9px !important;

        font-size: 12px !important;

        font-weight: 650 !important;

        box-shadow: none !important;

      }

      .aw31-point-label::before {

        display: none;

      }

      .aw31-comparison-note {

        font-size: 12px !important;

        line-height: 1.5;

        color: #6D796F;

        margin: 8px 0 16px;

      }

    `;

    document.head.appendChild(style);
  }

  // =====================================
  // Compare actual candidate courses
  // =====================================

  function compareCourses(eligible, preferences) {

    const shortest = [...eligible].sort(

      (a, b) => a.distance - b.distance

    )[0];

    const recommended =

      window.AllWaysSlope?.recommend(

        [...eligible],

        preferences

      ) || shortest;

    const gentlest = [...eligible]

      .filter(route =>

        route.slope?.coverage >= 0.999 &&

        Number.isFinite(

          route.slope.averageGrade

        ) &&

        Number.isFinite(

          route.slope.maximumGrade

        )

      )

      .sort((a, b) =>

        a.slope.maximumGrade -

        b.slope.maximumGrade

        ||

        a.slope.averageGrade -

        b.slope.averageGrade

        ||

        a.distance - b.distance

      )[0];

    const longer = [...eligible].sort(

      (a, b) => b.distance - a.distance

    )[0];

    const choices = [];

    const used = new Set();

    function addChoice(route, name) {

      if (!route) return;

      const key = JSON.stringify(

        route.points

      );

      if (used.has(key)) return;

      used.add(key);

      choices.push({

        route,

        name

      });
    }

    addChoice(

      recommended,

      "Recommended"

    );

    addChoice(

      shortest,

      "Shortest walk"

    );

    addChoice(

      gentlest,

      "Gentle walk"

    );

    if (choices.length < 3) {

      addChoice(

        longer,

        "Longer walk"

      );

    }

    if (choices.length < 3) {

      const remaining = [...eligible].sort(

        (a, b) =>

          Math.abs(a.distance - 280) -

          Math.abs(b.distance - 280)

      );

      for (const route of remaining) {

        if (choices.length >= 3) break;

        addChoice(

          route,

          "Alternative walk"

        );

      }
    }

    return choices.slice(0, 3);
  }

  // =====================================
  // Start and end markers
  // =====================================

  function drawEndpoints(target, route) {

    const start = route.points[0];

    const end = route.points[

      route.points.length - 1

    ];

    L.circleMarker(start, {

      radius: 7,

      color: "#FFFFFF",

      weight: 3,

      fillColor: "#285C43",

      fillOpacity: 1

    })

      .addTo(target)

      .bindTooltip("Start", {

        permanent: true,

        direction: "bottom",

        offset: [0, 10],

        className: "aw31-point-label"

      });

    L.circleMarker(end, {

      radius: 7,

      color: "#FFFFFF",

      weight: 3,

      fillColor: "#173F2D",

      fillOpacity: 1

    })

      .addTo(target)

      .bindTooltip("End", {

        permanent: true,

        direction: "top",

        offset: [0, -10],

        className: "aw31-point-label"

      });
  }

  // =====================================
  // Course recommendation
  // =====================================

  async function findRoute() {

    const run = ++revision;

    showScreen("recommendation");

    const screen = $("recommendation");

    const box = screen.querySelector(

      ".map-placeholder"

    );

    resultMap?.remove();

    resultMap = null;

    box.style.cssText =

      "display:block;" +

      "background:transparent;" +

      "border:0;" +

      "padding:0;" +

      "text-align:left";

    screen.querySelector(".route-stats")

      .hidden = true;

    screen.querySelector(".primary-button")

      .disabled = true;

    screen.querySelector(".notice p")

      .textContent =

        "Estimated terrain. Actual conditions may differ.";

    function message(title, body) {

      box.replaceChildren();

      const h = document.createElement("h2");

      const p = document.createElement("p");

      h.textContent = title;

      p.textContent = body;

      box.append(h, p);
    }

    message(

      "Finding your routes...",

      "Preparing walking courses."

    );

    try {

      if (task) {

        await task;

      } else if (!routes.length || terrainError) {

        await data();

      }

    } catch (error) {

      message(

        "Unable to prepare routes",

        error.message

      );

      return;
    }

    if (run !== revision || screen.hidden) {

      return;

    }

    const p = prefs();

    // =====================================
    // Check data availability
    // =====================================

    if (pathError || !routes.length) {

      message(

        "Route data unavailable",

        "Please reload map data in About & Data."

      );

      return;
    }

    if (p.lowSlope && terrainError) {

      message(

        "Terrain unavailable",

        "Please reload map data in About & Data."

      );

      return;
    }

    // =====================================
    // Accessibility requirements
    // =====================================

    const eligible = routes.filter(route => {

      if (

        p.noStairs &&

        route.steps !== false

      ) {

        return false;

      }

      if (p.avoidUneven) {

        return false;

      }

      if (p.lowSlope) {

        if (

          !route.slope ||

          route.slope.coverage < 0.999 ||

          !Number.isFinite(

            route.slope.averageGrade

          ) ||

          !Number.isFinite(

            route.slope.maximumGrade

          )

        ) {

          return false;

        }
      }

      return (

        Array.isArray(route.points) &&

        route.points.length >= 2 &&

        route.distance > 0

      );
    });

    if (!eligible.length) {

      message(

        "No matching walk",

        p.noStairs

          ? "Stair-free access has not been verified for these courses."

          : "Try changing your walking preferences."

      );

      return;
    }

    const choices = compareCourses(

      eligible,

      p

    );

    if (!choices.length) {

      message(

        "No available walk",

        "Try changing your walking preferences."

      );

      return;
    }

    installComparisonStyles();

    let selectedIndex = 0;

    let renderToken = 0;

    // =====================================
    // Render the selected course
    // =====================================

    async function renderChoice(index) {

      if (

        run !== revision ||

        screen.hidden

      ) return;

      const token = ++renderToken;

      selectedIndex = index;

      const choice = choices[index];

      const route = choice.route;

      resultMap?.remove();

      resultMap = null;

      $("route-start").textContent =

        "Yurim Park";

      $("route-destination").textContent =

        choice.name;

      // Preserve existing v3.0 UI IDs.

      box.innerHTML = `

        <h2>${choice.name}</h2>

        <p>

          Automatically generated walking course

          · ${Math.round(route.distance)} m

        </p>

        <div id="aw31-comparison"></div>

        <div id="aw22-result"

          style="

            height:340px;

            border-radius:8px;

            overflow:hidden;

            z-index:1;

          ">

        </div>

        <div id="aw22-slope"></div>

      `;

      // =====================================
      // Course selection buttons
      // =====================================

      const comparison = $("aw31-comparison");

      const heading = document.createElement(

        "div"

      );

      heading.className =

        "aw31-comparison-title";

      heading.textContent =

        choices.length > 1

          ? "Choose a walk"

          : "Available walk";

      comparison.appendChild(heading);

      const cards = document.createElement(

        "div"

      );

      cards.className = "aw31-choices";

      choices.forEach((item, i) => {

        const r = item.route;

        const meters =

          Math.round(r.distance);

        const minutes = Math.max(

          1,

          Math.ceil(r.distance / 55)

        );

        const grade =

          r.slope?.averageGrade;

        const gradeText =

          r.slope?.coverage >= 0.999 &&

          Number.isFinite(grade)

            ? grade.toFixed(1) + "%"

            : "Unknown";

        const button = document.createElement(

          "button"

        );

        button.type = "button";

        button.className = "aw31-choice";

        button.setAttribute(

          "aria-pressed",

          String(i === selectedIndex)

        );

        button.innerHTML = `

          <span>

            <span class="aw31-choice-name">

              ${item.name}

            </span>

            <span class="aw31-choice-meta">

              ${meters} m · ${minutes} min

            </span>

          </span>

          <span class="aw31-choice-grade">

            <strong>${gradeText}</strong>

            <small>Est. avg. grade</small>

          </span>

        `;

        button.onclick = () => {

          if (i === selectedIndex) return;

          renderChoice(i);

        };

        cards.appendChild(button);

      });

      comparison.appendChild(cards);

      // =====================================
      // Actual DEM analysis
      // =====================================

      if (

        route.slope &&

        window.AllWaysSlope

      ) {

        window.AllWaysSlope.renderPanel(

          $("aw22-slope"),

          route

        );

      } else {

        $("aw22-slope").textContent =

          "Terrain estimate unavailable.";

      }

      $("preference-summary")

        .replaceChildren();

      // =====================================
      // Render selected route on real map
      // =====================================

      try {

        await mapLibrary();

        if (

          run !== revision ||

          token !== renderToken ||

          screen.hidden

        ) return;

        resultMap = makeMap(

          "aw22-result"

        );

        const routeLayer =

          L.layerGroup().addTo(resultMap);

        if (

          route.slope &&

          window.AllWaysSlope

        ) {

          window.AllWaysSlope.drawSlope(

            routeLayer,

            route,

            true

          );

        } else {

          L.polyline(route.points, {

            color: green,

            weight: 6

          }).addTo(routeLayer);

        }

        // Actual first and last OSM points.

        drawEndpoints(

          routeLayer,

          route

        );

        resultMap.fitBounds(

          route.points,

          {

            padding: [45, 45],

            maxZoom: 19

          }

        );

        requestAnimationFrame(() => {

          if (token === renderToken) {

            resultMap?.invalidateSize();

          }

        });

      } catch (error) {

        if (

          token !== renderToken ||

          run !== revision

        ) return;

        const element = $("aw22-result");

        if (element) {

          element.textContent =

            "Map temporarily unavailable.";

        }

        console.warn(error);
      }
    }

    await renderChoice(0);
  }

  // =====================================
  // Initialization
  // =====================================

  if (typeof document === "undefined") {

    globalThis.AWGenerateRoutes =

      generateRoutes;

    return;
  }

  initUI();

  data();

  mapLibrary().then(() => {

    homeMap = makeMap(

      "aw22-map"

    );

    drawHome();

  }).catch(error => {

    const element = $("aw22-map");

    if (element) {

      element.textContent = error.message;

    }

  });

  new MutationObserver(() => {

    if (!$("home").hidden) {

      requestAnimationFrame(() => {

        homeMap?.invalidateSize();

      });

    }

  }).observe($("home"), {

    attributes: true,

    attributeFilter: ["hidden"]

  });

  console.info(

    "AllWays v3.1 route comparison loaded."

  );

})();
