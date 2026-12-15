
"use strict";

/*
 * AllWays v3.3
 *
 * Multi-origin route generation
 * Spatially distributed start points
 * Dijkstra graph search
 * Length-based path overlap
 * Route diversity optimization
 * Walking distance preferences
 * Local terrain analysis
 * Start / End markers
 *
 * No manually registered courses.
 */

(() => {

  const $ = id => document.getElementById(id);

  const center = [36.3606715, 127.3579523];

  const green = "#285C43";

  const CONFIG = {

    maxOrigins: 16,

    minOriginSpacing: 55,

    maxRouteDistance: 850,

    targetDistances: [100, 150, 220, 300, 430, 550],

    candidatesPerTarget: 2,

    maxCandidates: 192,

    duplicateThreshold: 0.85,

    comparisonOverlap: 0.60,

    walkingSpeed: 55

  };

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
  // Leaflet library
  // =====================================

  function mapLibrary() {

    if (!leaflet) {

      leaflet = (async () => {

        const cdns = [

          "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/",

          "https://unpkg.com/leaflet@1.9.4/dist/"

        ];

        for (const cdn of cdns) {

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

        throw new Error("Map library unavailable");

      })().catch(error => {

        leaflet = null;

        throw error;

      });

    }

    return leaflet;

  }


  // =====================================
  // Map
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
  // Unique undirected edge identifier
  // =====================================

  function edgeKey(a, b) {

    const x = String(a);

    const y = String(b);

    return x < y

      ? x + ":" + y

      : y + ":" + x;

  }


  // =====================================
  // Coordinate key
  // =====================================

  function pointKey(point) {

    return point[0].toFixed(7) +

      "," +

      point[1].toFixed(7);

  }


  // =====================================
  // Build walking graph
  // =====================================

  function buildGraph(ways) {

    const graph = new Map();

    function add(id, point) {

      if (!graph.has(id)) {

        graph.set(id, {

          p: point,

          edges: []

        });

      }

    }

    for (const way of ways) {

      if (

        !Array.isArray(way.nodes) ||

        !Array.isArray(way.points)

      ) continue;

      const tags = way.tags || {};

      for (let i = 1; i < way.nodes.length; i++) {

        const a = way.nodes[i - 1];

        const b = way.nodes[i];

        const p = way.points[i - 1];

        const q = way.points[i];

        if (!p || !q || a === b) continue;

        const d = distance(p, q);

        if (!Number.isFinite(d) || d <= 0) continue;

        add(a, p);

        add(b, q);

        const key = edgeKey(a, b);

        if (tags["oneway:foot"] !== "-1") {

          graph.get(a).edges.push({

            to: b,

            d,

            tags,

            key

          });

        }

        if (

          !["yes", "1", "true"]

            .includes(tags["oneway:foot"])

        ) {

          graph.get(b).edges.push({

            to: a,

            d,

            tags,

            key

          });

        }

      }

    }

    return graph;

  }


  // =====================================
  // Spatially distributed origins
  // Farthest-point sampling
  // =====================================

  function selectOrigins(graph) {

    const keys = [...graph.keys()];

    if (!keys.length) return [];

    keys.sort((a, b) =>

      distance(graph.get(a).p, center) -

      distance(graph.get(b).p, center)

    );

    const origins = [keys[0]];

    const used = new Set(origins);

    while (origins.length < CONFIG.maxOrigins) {

      let best = null;

      let bestDistance = -1;

      for (const key of keys) {

        if (used.has(key)) continue;

        if (!graph.get(key).edges.length) continue;

        const point = graph.get(key).p;

        const nearest = Math.min(

          ...origins.map(origin =>

            distance(

              point,

              graph.get(origin).p

            )

          )

        );

        if (nearest > bestDistance) {

          best = key;

          bestDistance = nearest;

        }

      }

      if (

        best === null ||

        bestDistance < CONFIG.minOriginSpacing

      ) break;

      origins.push(best);

      used.add(best);

    }

    return origins;

  }


  // =====================================
  // Dijkstra shortest-path search
  // =====================================

  function dijkstra(graph, start, stairFree = false) {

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

      if (

        u === null ||

        min > CONFIG.maxRouteDistance

      ) break;

      done.add(u);

      for (const edge of graph.get(u).edges) {

        if (stairFree && (

          edge.tags.highway === "steps" ||

          edge.tags.steps !== "no"

        )) continue;

        const d = min + edge.d;

        if (

          d <= CONFIG.maxRouteDistance &&

          d < (dist.get(edge.to) ?? Infinity)

        ) {

          dist.set(edge.to, d);

          prev.set(edge.to, {

            from: u,

            tags: edge.tags,

            key: edge.key,

            d: edge.d

          });

        }

      }

    }

    return { dist, prev, done };

  }


  // =====================================
  // Reconstruct path
  // =====================================

  function reconstruct(graph, start, goal, search) {

    const { dist, prev } = search;

    let key = goal;

    const points = [];

    const edges = [];

    let stairs = false;

    let known = true;

    while (key !== start) {

      const node = graph.get(key);

      if (!node) return null;

      points.push(node.p);

      const edge = prev.get(key);

      if (!edge) return null;

      stairs ||= edge.tags.highway === "steps" ||

        edge.tags.steps === "yes";

      known &&=

        edge.tags.steps === "no" &&

        edge.tags.highway !== "steps";

      edges.push({

        key: edge.key,

        d: edge.d

      });

      key = edge.from;

    }

    points.push(graph.get(start).p);

    points.reverse();

    edges.reverse();

    if (points.length < 2) return null;

    return {

      points,

      edges,

      distance: dist.get(goal),

      origin: start,

      destination: goal,

      steps: stairs

        ? true

        : known

          ? false

          : null,

      description: "Mapped walking course"

    };

  }


  // =====================================
  // Edge lengths
  // =====================================

  function routeEdges(route) {

    const result = new Map();

    if (Array.isArray(route.edges)) {

      for (const edge of route.edges) {

        result.set(edge.key, edge.d);

      }

      return result;

    }

    for (let i = 1; i < route.points.length; i++) {

      const a = route.points[i - 1];

      const b = route.points[i];

      result.set(

        edgeKey(pointKey(a), pointKey(b)),

        distance(a, b)

      );

    }

    return result;

  }


  // =====================================
  // Length-weighted path overlap
  // =====================================

  function overlap(a, b) {

    const aa = routeEdges(a);

    const bb = routeEdges(b);

    let shared = 0;

    let totalA = 0;

    let totalB = 0;

    for (const [key, length] of aa) {

      totalA += length;

      if (bb.has(key)) {

        shared += Math.min(

          length,

          bb.get(key)

        );

      }

    }

    for (const length of bb.values()) {

      totalB += length;

    }

    return shared /

      Math.max(1, Math.min(totalA, totalB));

  }


  // =====================================
  // Spatial separation
  // =====================================

  function midpoint(route) {

    let travelled = 0;

    const target = route.distance / 2;

    for (let i = 1; i < route.points.length; i++) {

      const a = route.points[i - 1];

      const b = route.points[i];

      const d = distance(a, b);

      if (travelled + d >= target && d > 0) {

        const t = (target - travelled) / d;

        return [

          a[0] + (b[0] - a[0]) * t,

          a[1] + (b[1] - a[1]) * t

        ];

      }

      travelled += d;

    }

    return route.points[

      Math.floor(route.points.length / 2)

    ];

  }


  // =====================================
  // Generate diverse candidate courses
  // =====================================

  function generateRoutes(ways) {

    const graph = buildGraph(ways);

    if (!graph.size) return [];

    const origins = selectOrigins(graph);

    const groups = [];

    for (const start of origins) {

      for (const stairFree of [false, true]) {

        const search = dijkstra(

          graph,

          start,

          stairFree

        );

        const usedGoals = new Set();

        const candidates = [];

        for (const target of CONFIG.targetDistances) {

          const goals = [...search.done]

            .filter(goal =>

              !usedGoals.has(goal) &&

              search.dist.get(goal) >= 70 &&

              Math.abs(

                search.dist.get(goal) - target

              ) <= Math.max(40, target * 0.25)

            )

            .sort((a, b) =>

              Math.abs(search.dist.get(a) - target) -

              Math.abs(search.dist.get(b) - target)

            );

          let count = 0;

          for (const goal of goals) {

            if (count >= CONFIG.candidatesPerTarget) break;

            const route = reconstruct(

              graph,

              start,

              goal,

              search

            );

            if (!route) continue;

            const duplicate = candidates.some(other =>

              overlap(route, other) >=

                CONFIG.duplicateThreshold &&

              Math.abs(route.distance - other.distance) <= 35

            );

            if (duplicate) continue;

            candidates.push(route);

            usedGoals.add(goal);

            count++;

          }

        }

        if (candidates.length) {

          groups.push(candidates);

        }

      }

    }

    // Interleave origins instead of filling
    // the entire candidate list from one area.

    const result = [];

    let round = 0;

    while (result.length < CONFIG.maxCandidates) {

      let found = false;

      for (const group of groups) {

        const route = group[round];

        if (!route) continue;

        found = true;

        const duplicate = result.some(other =>

          route.steps === other.steps &&

          overlap(route, other) >=

            CONFIG.duplicateThreshold &&

          Math.abs(route.distance - other.distance) <= 35

        );

        if (!duplicate) {

          result.push(route);

        }

        if (result.length >= CONFIG.maxCandidates) break;

      }

      if (!found) break;

      round++;

    }

    return result.map((route, i) => ({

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

          throw new Error("Invalid walking path data");

        }

        paths = json.elements

          .filter(way =>

            Array.isArray(way.geometry) &&

            Array.isArray(way.nodes) &&

            way.geometry.length === way.nodes.length &&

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

          throw new Error("No connected walking courses");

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

          await resource("./slope.js?v=2.2");

        }

        routes = await window.AllWaysSlope

          .analyzeRoutes(routes);

      } catch (error) {

        terrainError = error.message;

        console.warn(error);

      }

      const known = routes.filter(route =>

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

        weight: 3,

        opacity: 0.75

      }).addTo(layer);

    }

  }


  // =====================================
  // Walking distance preference
  // =====================================

  function installDistancePreference() {

    if ($("aw33-distance")) return;

    const screen = $("preferences");

    const find = $("find-button");

    if (!screen || !find) return;

    const group = document.createElement("fieldset");

    group.id = "aw33-distance";

    group.className = "aw33-distance";

    group.innerHTML = `

      <legend>Walking distance</legend>

      <div class="aw33-distance-options">

        <label>

          <input type="radio"

            name="aw33-length"

            value="any"

            checked>

          <span>Any</span>

        </label>

        <label>

          <input type="radio"

            name="aw33-length"

            value="short">

          <span>Short</span>

          <small>Under 200 m</small>

        </label>

        <label>

          <input type="radio"

            name="aw33-length"

            value="medium">

          <span>Medium</span>

          <small>200–400 m</small>

        </label>

        <label>

          <input type="radio"

            name="aw33-length"

            value="long">

          <span>Long</span>

          <small>Over 400 m</small>

        </label>

      </div>

    `;

    find.before(group);

    let saved = "any";

    try {

      saved = localStorage.getItem(

        "allways.walkingDistance"

      ) || "any";

    } catch (_) {}

    group.querySelectorAll("input")

      .forEach(input => {

        input.checked = input.value === saved;

        input.addEventListener("change", () => {

          try {

            localStorage.setItem(

              "allways.walkingDistance",

              input.value

            );

          } catch (_) {}

        });

      });

  }


  // =====================================
  // Read user preferences
  // =====================================

  function prefs() {

    const p = {};

    document.querySelectorAll("[data-pref]")

      .forEach(element => {

        p[element.dataset.pref] =

          element.checked && !element.disabled;

      });

    p.priority = document.querySelector(

      'input[name="priority"]:checked'

    )?.value || "shortest";

    p.walkingDistance = document.querySelector(

      'input[name="aw33-length"]:checked'

    )?.value || "any";

    return p;

  }


  // =====================================
  // Filter walking distance
  // =====================================

  function matchesDistance(route, preference) {

    const d = route.distance;

    if (preference === "short") {

      return d < 200;

    }

    if (preference === "medium") {

      return d >= 200 && d <= 400;

    }

    if (preference === "long") {

      return d > 400;

    }

    return true;

  }


  // =====================================
  // Home interface
  // =====================================

  function initUI() {

    const home = $("home");

    const field = home.querySelector(".field-group");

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

    const panel = document.createElement("section");

    panel.id = "aw33-home-panel";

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

          My location

        </button>

        <button

          class="secondary-button"

          id="aw22-retry">

          Reload data

        </button>

      </div>

      <p id="aw22-status" role="status">

        Loading local data...

      </p>

      <small>

        Path data: OpenStreetMap contributors (ODbL).

        Terrain: NGII interpolated model.

      </small>

    `;

    field.after(panel);

    $("aw22-retry").onclick = data;

    $("aw22-gps").onclick = locate;

    installDistancePreference();

    $("find-button").onclick = () => {

      saveState();

      findRoute();

    };

  }


  // =====================================
  // GPS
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
  // Terrain validity
  // =====================================

  function validTerrain(route) {

    return Boolean(

      route.slope &&

      route.slope.coverage >= 0.999 &&

      Number.isFinite(route.slope.averageGrade) &&

      Number.isFinite(route.slope.maximumGrade)

    );

  }


  // =====================================
  // Preference cost
  // =====================================

  function preferenceCost(route, p, maxDistance) {

    let score =

      route.distance /

      Math.max(1, maxDistance) *

      (p.priority === "comfort" ? 0.45 : 1);

    if (p.lowSlope) {

      if (!validTerrain(route)) return Infinity;

      const s = route.slope;

      score +=

        3 * s.averageGrade / 5 +

        4 * s.maximumGrade / 8 +

        5 * (s.distribution?.steep || 0) /

          Math.max(1, route.distance) +

        (s.meanSupport || 0) / 100;

    }

    return score;

  }


  // =====================================
  // Route diversity optimization
  // =====================================

  function compareCourses(eligible, p) {

    if (!eligible.length) return [];

    const maxDistance = Math.max(

      ...eligible.map(r => r.distance)

    );

    const cost = route =>

      preferenceCost(route, p, maxDistance);

    const ranked = [...eligible]

      .sort((a, b) => cost(a) - cost(b));

    const recommended =

      window.AllWaysSlope?.recommend(

        [...eligible],

        p

      ) || ranked[0];

    const shortest = [...eligible]

      .sort((a, b) => a.distance - b.distance)[0];

    const gentlest = [...eligible]

      .filter(validTerrain)

      .sort((a, b) =>

        a.slope.maximumGrade -

        b.slope.maximumGrade ||

        a.slope.averageGrade -

        b.slope.averageGrade ||

        a.distance - b.distance

      )[0];

    const longest = [...eligible]

      .sort((a, b) => b.distance - a.distance)[0];

    const choices = [{

      route: recommended,

      name: "Recommended"

    }];

    const used = new Set([recommended.id]);

    function diversity(route) {

      const maximumOverlap = Math.max(

        ...choices.map(item =>

          overlap(route, item.route)

        )

      );

      const separation = Math.min(

        ...choices.map(item =>

          distance(

            midpoint(route),

            midpoint(item.route)

          )

        )

      );

      return {

        overlap: maximumOverlap,

        spatial: Math.min(1, separation / 200)

      };

    }

    function chooseCandidate(threshold) {

      return ranked

        .filter(route => !used.has(route.id))

        .map(route => {

          const d = diversity(route);

          return {

            route,

            overlap: d.overlap,

            score:

              cost(route) +

              3 * d.overlap -

              0.85 * d.spatial

          };

        })

        .filter(item =>

          item.overlap <= threshold

        )

        .sort((a, b) => a.score - b.score)[0]

        ?.route;

    }

    while (choices.length < 3) {

      const route = chooseCandidate(

        CONFIG.comparisonOverlap

      ) || chooseCandidate(0.80);

      if (!route) break;

      used.add(route.id);

      let name = "Alternative walk";

      if (route.id === shortest?.id) {

        name = "Short walk";

      } else if (route.id === gentlest?.id) {

        name = "Gentle walk";

      } else if (route.id === longest?.id) {

        name = "Long walk";

      } else if (choices.length === 1) {

        name = "Alternative A";

      } else {

        name = "Alternative B";

      }

      choices.push({ route, name });

    }

    return choices;

  }


  // =====================================
  // Styles
  // =====================================

  function installStyles() {

    if ($("aw33-styles")) return;

    const style = document.createElement("style");

    style.id = "aw33-styles";

    style.textContent = `

      .aw33-distance {

        border: 0;

        padding: 0;

        margin: 24px 0 32px;

        min-width: 0;

      }

      .aw33-distance legend {

        font-size: 19px;

        font-weight: 650;

        color: #173F2D;

        margin-bottom: 14px;

      }

      .aw33-distance-options {

        display: grid;

        grid-template-columns: repeat(2, minmax(0, 1fr));

        gap: 8px;

      }

      .aw33-distance-options label {

        position: relative;

        display: flex;

        flex-direction: column;

        justify-content: center;

        min-height: 64px;

        padding: 12px 14px;

        border: 1px solid #D9DFD4;

        border-radius: 8px;

        cursor: pointer;

        color: #173F2D;

      }

      .aw33-distance-options label:has(input:checked) {

        background: #E5EDE1;

        border-color: #285C43;

      }

      .aw33-distance-options input {

        position: absolute;

        width: 1px;

        height: 1px;

        opacity: 0;

      }

      .aw33-distance-options label:focus-within {

        outline: 2px solid #285C43;

        outline-offset: 3px;

      }

      .aw33-distance-options span {

        font-size: 15px;

        font-weight: 600;

      }

      .aw33-distance-options small {

        margin-top: 3px;

        font-size: 11px;

        font-weight: 400;

        color: #6D796F;

      }

      .aw31-comparison-title {

        font-size: 19px;

        font-weight: 650;

        margin: 0 0 12px;

        color: #173F2D;

      }

      .aw31-choices {

        display: grid;

        gap: 8px;

        margin: 12px 0 24px;

      }

      .aw31-choice {

        display: flex;

        width: 100%;

        align-items: center;

        justify-content: space-between;

        gap: 12px;

        text-align: left;

        padding: 16px;

        background: transparent;

        border: 1px solid #D9DFD4;

        border-radius: 8px;

        font-family: inherit;

        color: #173F2D;

        cursor: pointer;

      }

      .aw31-choice[aria-pressed="true"] {

        background: #E5EDE1;

        border-color: #285C43;

      }

      .aw31-choice-name {

        display: block;

        font-size: 16px;

        font-weight: 650;

      }

      .aw31-choice-meta {

        display: block;

        margin-top: 4px;

        font-size: 12px;

        font-weight: 400;

        color: #6D796F;

      }

      .aw31-choice-grade {

        text-align: right;

        flex-shrink: 0;

      }

      .aw31-choice-grade strong {

        display: block;

        font-size: 22px;

        line-height: 1.2;

        font-weight: 700;

        color: #285C43;

      }

      .aw31-choice-grade small {

        font-size: 11px;

        font-weight: 400;

        color: #6D796F;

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

      #recommendation .journey-panel,

      #recommendation #preference-summary {

        display: none !important;

      }

    `;

    document.head.appendChild(style);

  }


  // =====================================
  // Endpoint markers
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
  // Route search
  // =====================================

  async function findRoute() {

    const run = ++revision;

    showScreen("recommendation");

    const screen = $("recommendation");

    const box = screen.querySelector(".map-placeholder");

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

    message("Finding routes...", "");

    try {

      if (task) {

        await task;

      } else if (!routes.length || terrainError) {

        await data();

      }

    } catch (error) {

      message(

        "Routes unavailable",

        "Please reload map data."

      );

      return;

    }

    if (run !== revision || screen.hidden) return;

    const p = prefs();

    if (pathError || !routes.length) {

      message(

        "Routes unavailable",

        "Reload map data in About & Data."

      );

      return;

    }

    if (p.lowSlope && terrainError) {

      message(

        "Terrain unavailable",

        "Reload map data in About & Data."

      );

      return;

    }

    // Apply all selected requirements.

    const eligible = routes.filter(route => {

      if (

        !Array.isArray(route.points) ||

        route.points.length < 2 ||

        route.distance <= 0

      ) return false;

      if (p.noStairs && route.steps !== false) {

        return false;

      }

      if (p.avoidUneven) return false;

      if (p.lowSlope && !validTerrain(route)) {

        return false;

      }

      return matchesDistance(

        route,

        p.walkingDistance

      );

    });

    if (!eligible.length) {

      message(

        "No matching walk",

        p.noStairs

          ? "Stair-free access has not been verified."

          : "Try another walking distance or preference."

      );

      return;

    }

    const choices = compareCourses(eligible, p);

    if (!choices.length) {

      message(

        "No matching walk",

        "Change your preferences."

      );

      return;

    }

    let selectedIndex = 0;

    let renderToken = 0;


    // =====================================
    // Render selected course
    // =====================================

    async function renderChoice(index) {

      if (run !== revision || screen.hidden) return;

      const token = ++renderToken;

      selectedIndex = index;

      const choice = choices[index];

      const route = choice.route;

      resultMap?.remove();

      resultMap = null;

      $("route-start").textContent = "Yurim Park";

      $("route-destination").textContent = choice.name;

      box.innerHTML = `

        <h2>${choice.name}</h2>

        <p>

          Walking course · ${Math.round(route.distance)} m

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

      const comparison = $("aw31-comparison");

      const heading = document.createElement("div");

      heading.className = "aw31-comparison-title";

      heading.textContent = "Walking courses";

      comparison.appendChild(heading);

      const cards = document.createElement("div");

      cards.className = "aw31-choices";

      choices.forEach((item, i) => {

        const r = item.route;

        const meters = Math.round(r.distance);

        const minutes = Math.max(

          1,

          Math.ceil(

            r.distance / CONFIG.walkingSpeed

          )

        );

        const grade = validTerrain(r)

          ? r.slope.averageGrade.toFixed(1) + "%"

          : "—";

        const button = document.createElement("button");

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

            <strong>${grade}</strong>

            <small>Est. avg. grade</small>

          </span>

        `;

        button.onclick = () => {

          if (i !== selectedIndex) {

            renderChoice(i);

          }

        };

        cards.appendChild(button);

      });

      comparison.appendChild(cards);

      if (route.slope && window.AllWaysSlope) {

        window.AllWaysSlope.renderPanel(

          $("aw22-slope"),

          route

        );

      } else {

        $("aw22-slope").textContent =

          "Terrain estimate unavailable.";

      }

      $("preference-summary").replaceChildren();


      // =====================================
      // Actual map and route
      // =====================================

      try {

        await mapLibrary();

        if (

          run !== revision ||

          token !== renderToken ||

          screen.hidden

        ) return;

        resultMap = makeMap("aw22-result");

        const routeLayer =

          L.layerGroup().addTo(resultMap);

        // Selected route only.
        // Other courses can be viewed
        // using comparison buttons.

        if (route.slope && window.AllWaysSlope) {

          window.AllWaysSlope.drawSlope(

            routeLayer,

            route,

            true

          );

        } else {

          L.polyline(route.points, {

            color: "#929292",

            weight: 6,

            dashArray: "5 7"

          }).addTo(routeLayer);

        }

        drawEndpoints(routeLayer, route);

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

    globalThis.AWGenerateRoutes = generateRoutes;

    globalThis.AWOverlap = overlap;

    return;

  }

  installStyles();

  initUI();

  data();

  mapLibrary().then(() => {

    homeMap = makeMap("aw22-map");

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

    "AllWays v3.3 — Diverse walking courses loaded."

  );

})();
