
"use strict";

/*
 * AllWays v3.0
 * User Interface & Design System
 *
 * Existing map, route and terrain
 * calculation modules remain unchanged.
 */

(() => {

  const $ = id => document.getElementById(id);

  const COLORS = {
    primary: "#285C43",
    heading: "#173F2D",
    background: "#F7F6EF",
    text: "#34463B",
    muted: "#6D796F",
    border: "#D9DFD4"
  };

  // =====================================
  // Design system
  // =====================================

  function installStyles() {

    const style = document.createElement("style");

    style.id = "allways-v3-style";

    style.textContent = `

      :root {
        --aw-primary: ${COLORS.primary};
        --aw-heading: ${COLORS.heading};
        --aw-background: ${COLORS.background};
        --aw-text: ${COLORS.text};
        --aw-muted: ${COLORS.muted};
        --aw-border: ${COLORS.border};
      }

      html {
        -webkit-text-size-adjust: 100%;
      }

      body {
        background: var(--aw-background);
        color: var(--aw-text);
        font-family:
          -apple-system,
          BlinkMacSystemFont,
          "Helvetica Neue",
          Arial,
          sans-serif;
        font-size: 15px;
        line-height: 1.5;
        letter-spacing: -0.015em;
      }

      [hidden] {
        display: none !important;
      }

      /* ==============================
         Typography
      ============================== */

      .screen h1,
      .page-heading h1,
      .hero h1 {
        font-size: clamp(34px, 5.8vw, 44px);
        font-weight: 750;
        line-height: 1.12;
        letter-spacing: -0.045em;
        color: var(--aw-heading);
        margin: 0 0 12px;
      }

      .screen h2 {
        font-size: 22px;
        line-height: 1.3;
        font-weight: 650;
        letter-spacing: -0.035em;
        color: var(--aw-heading);
      }

      .screen h3 {
        font-size: 16px;
        font-weight: 600;
        letter-spacing: -0.02em;
      }

      .screen p {
        font-size: 15px;
        line-height: 1.55;
      }

      .screen small,
      .helper-text {
        font-size: 12px;
        font-weight: 400;
        line-height: 1.5;
        color: var(--aw-muted);
      }

      .eyebrow {
        display: none !important;
      }

      .page-heading {
        margin: 24px 0 32px;
      }

      .page-heading p {
        margin-top: 8px;
        color: var(--aw-muted);
        font-weight: 400;
      }

      .screen {
        padding-bottom: 100px;
      }

      /* ==============================
         Header
      ============================== */

      .app-header {
        background: var(--aw-background);
        border-bottom: 1px solid var(--aw-border);
        box-shadow: none;
      }

      /* ==============================
         Text-only bottom navigation
      ============================== */

      .bottom-nav {
        background: var(--aw-background);
        border-top: 1px solid var(--aw-border);
        box-shadow: none;
      }

      .bottom-nav .nav-item {
        position: relative;
        display: flex !important;
        justify-content: center;
        align-items: center;
        flex-direction: row;
        gap: 0;
        min-height: 64px;
        padding: 19px 8px 15px;
        color: var(--aw-muted);
        font-size: 14px;
        font-weight: 450;
        letter-spacing: -0.01em;
        background: transparent;
        border: 0;
        border-radius: 0;
      }

      .bottom-nav .nav-item svg,
      .bottom-nav .nav-item .icon {
        display: none !important;
      }

      .bottom-nav .nav-item span {
        font-size: 14px;
      }

      .bottom-nav .nav-item.active {
        color: var(--aw-heading);
        font-weight: 750;
      }

      .bottom-nav .nav-item.active::before {
        content: "";
        position: absolute;
        width: 34px;
        height: 3px;
        top: 7px;
        left: 50%;
        transform: translateX(-50%);
        background: var(--aw-primary);
        border-radius: 2px;
      }

      /* ==============================
         Buttons
      ============================== */

      .primary-button,
      .secondary-button {
        min-height: 52px;
        border-radius: 8px;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: -0.015em;
        box-shadow: none;
        transition: background-color 150ms ease;
      }

      .primary-button {
        background: var(--aw-primary);
        color: #FFFFFF;
        border: 1px solid var(--aw-primary);
      }

      .secondary-button {
        color: var(--aw-primary);
        border: 1px solid var(--aw-border);
        background: transparent;
      }

      .primary-button .icon,
      .secondary-button .icon,
      .menu-link .icon {
        display: none !important;
      }

      button:focus-visible,
      input:focus-visible,
      summary:focus-visible {
        outline: 2px solid var(--aw-primary);
        outline-offset: 4px;
      }

      /* ==============================
         Explore
      ============================== */

      #home .hero {
        padding: 24px 0 20px;
        background: transparent;
        border: 0;
        box-shadow: none;
      }

      #home .hero-art {
        display: none !important;
      }

      #home .hero p {
        color: var(--aw-muted);
        margin-top: 10px;
      }

      #home .section-heading {
        margin-top: 14px;
        margin-bottom: 12px;
      }

      #home .section-heading .small-label {
        display: none;
      }

      #home .field-group {
        margin-bottom: 20px;
      }

      #home .field-group .icon {
        display: none !important;
      }

      #home .select-wrap {
        background: transparent;
        border: 1px solid var(--aw-border);
        border-radius: 8px;
      }

      #home .select-wrap select {
        font-size: 16px;
        font-weight: 550;
        padding-left: 16px;
      }

      #home .notice {
        display: none;
      }

      .aw3-park-name {
        font-size: 24px !important;
        margin: 4px 0 4px;
      }

      .aw3-location {
        font-size: 13px !important;
        color: var(--aw-muted);
        margin: 0 0 15px;
      }

      .aw3-map-wrap {
        position: relative;
        overflow: hidden;
        border-radius: 10px;
        isolation: isolate;
      }

      #aw22-map {
        height: clamp(320px, 48vh, 450px) !important;
        border-radius: 10px !important;
      }

      #aw22-gps {
        position: absolute;
        z-index: 500;
        right: 12px;
        bottom: 30px;
        width: auto !important;
        min-height: 42px;
        padding: 10px 14px;
        background: #FFFFFF;
        color: var(--aw-heading);
        font-size: 13px;
        font-weight: 600;
        border: 1px solid #D5DED3;
        border-radius: 7px;
      }

      #plan-button {
        margin-top: 24px;
      }

      .aw3-status {
        font-size: 13px !important;
        color: var(--aw-muted);
        margin: 12px 0 0;
      }

      /* ==============================
         Route preferences
      ============================== */

      .option-fieldset,
      .priority-fieldset {
        padding: 0;
        border: none;
        margin: 0 0 30px;
      }

      .option-fieldset legend,
      .priority-fieldset legend {
        font-size: 19px;
        font-weight: 650;
        color: var(--aw-heading);
        margin-bottom: 8px;
      }

      .option-fieldset legend span {
        font-size: 12px;
        font-weight: 400;
        color: var(--aw-muted);
      }

      .option-row .option-icon {
        display: none !important;
      }

      .option-row {
        min-height: 66px;
        padding: 18px 0;
        gap: 14px;
        border-bottom: 1px solid var(--aw-border);
      }

      .option-row .option-copy strong {
        font-size: 16px;
        font-weight: 550;
        color: var(--aw-heading);
      }

      .option-row input[type="checkbox"] {
        flex-shrink: 0;
      }

      .radio-row {
        padding: 18px 0;
      }

      .radio-row strong {
        font-size: 15px;
        font-weight: 550;
      }

      .radio-row small {
        display: none;
      }

      .aw3-extra-options {
        padding: 16px 0;
        border-bottom: 1px solid var(--aw-border);
        color: var(--aw-muted);
      }

      .aw3-extra-options summary {
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
      }

      .aw3-extra-options p {
        font-size: 13px;
        margin: 8px 0;
      }

      /* ==============================
         Recommended route
      ============================== */

      #recommendation .journey-panel,
      #recommendation .section-heading,
      #recommendation #preference-summary,
      #recommendation .route-stats {
        display: none !important;
      }

      #recommendation .map-placeholder {
        background: transparent;
        border: none;
        box-shadow: none;
        min-height: 0;
        padding: 0;
      }

      #recommendation .notice {
        padding: 10px 0;
        border: 0;
        background: transparent;
      }

      #recommendation .notice .icon {
        display: none;
      }

      #recommendation .notice p {
        font-size: 12px;
        color: var(--aw-muted);
        font-weight: 400;
      }

      #aw22-result {
        height: clamp(300px, 43vh, 430px) !important;
        border-radius: 10px !important;
        overflow: hidden;
      }

      .aw3-route-heading {
        font-size: 25px !important;
        font-weight: 700 !important;
        margin: 0 0 8px !important;
      }

      .aw3-route-subtitle {
        font-size: 13px !important;
        color: var(--aw-muted);
        margin: 0 0 18px !important;
      }

      /* Useful route summary */

      .aw3-metrics {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        padding: 24px 0;
        margin: 4px 0 12px;
        border-bottom: 1px solid var(--aw-border);
      }

      .aw3-metric-label {
        font-size: 12px;
        color: var(--aw-muted);
        margin: 0 0 5px;
      }

      .aw3-metric-value {
        font-size: clamp(20px, 4.2vw, 28px);
        line-height: 1.2;
        font-weight: 700;
        letter-spacing: -0.045em;
        color: var(--aw-heading);
      }

      /* Map legend */

      .aw3-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 16px;
        align-items: center;
        margin: 14px 0 0;
      }

      .aw3-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--aw-muted);
        font-size: 11px;
      }

      .aw3-line {
        width: 16px;
        height: 4px;
        border-radius: 2px;
      }

      /* Technical information */

      .aw3-details {
        margin-top: 14px;
        border-top: 1px solid var(--aw-border);
        border-bottom: 1px solid var(--aw-border);
        padding: 16px 0;
      }

      .aw3-details summary {
        font-size: 14px;
        font-weight: 550;
        color: var(--aw-primary);
        cursor: pointer;
      }

      .aw3-details-content {
        padding-top: 16px;
        color: var(--aw-muted);
      }

      .aw3-details-content p {
        font-size: 13px;
      }

      .aw3-details-content dl {
        font-size: 13px;
        line-height: 1.6;
      }

      .aw3-details-content dt {
        color: var(--aw-muted);
        font-size: 12px;
      }

      .aw3-details-content dd {
        color: var(--aw-heading);
        font-size: 17px;
        font-weight: 600;
        margin: 2px 0 16px;
      }

      .aw3-details-content svg {
        max-height: 150px;
        width: 100%;
      }

      .aw3-details-content h2,
      .aw3-details-content h3 {
        font-size: 16px;
      }

      /* ==============================
         Borrow
      ============================== */

      #wristband .wristband-visual {
        background: transparent;
        border: 0;
        box-shadow: none;
        padding: 10px 0 26px;
      }

      #wristband .wristband-visual svg {
        max-width: 220px;
      }

      #wristband .wristband-visual .small-label {
        display: none;
      }

      #wristband .device-details {
        border-top: 1px solid var(--aw-border);
        border-bottom: 1px solid var(--aw-border);
        padding: 15px 0;
      }

      #wristband .device-details dt {
        font-size: 13px;
      }

      #wristband .device-details dd {
        font-size: 14px;
      }

      #wristband .reuse-section {
        text-align: center;
        padding: 20px 0;
        color: var(--aw-muted);
      }

      #wristband .reuse-section h2 {
        font-size: 13px;
        font-weight: 500;
      }

      /* ==============================
         Guidance and menu
      ============================== */

      #guidance .option-icon,
      #guidance .item-number,
      #guidance .notice .icon {
        display: none !important;
      }

      #guidance .guidance-item {
        border-radius: 8px;
        box-shadow: none;
      }

      #app-menu {
        background: var(--aw-background);
        color: var(--aw-heading);
      }

      .menu-link {
        font-size: 16px;
        font-weight: 550;
        min-height: 54px;
      }

      #aw3-about {
        padding: 16px 0;
        border-top: 1px solid var(--aw-border);
      }

      #aw3-about summary {
        cursor: pointer;
        font-size: 16px;
        font-weight: 550;
      }

      #aw3-about p {
        font-size: 12px;
        line-height: 1.6;
        color: var(--aw-muted);
      }

      #aw3-about button {
        width: 100%;
        margin-top: 14px;
      }

      /* ==============================
         Responsive adjustments
      ============================== */

      @media (max-width: 420px) {

        .screen h1,
        .hero h1 {
          font-size: 34px;
        }

        .aw3-metrics {
          gap: 8px;
        }

        .aw3-metric-value {
          font-size: 21px;
        }

        .bottom-nav .nav-item span {
          font-size: 13px;
        }

      }

      @media (prefers-reduced-motion: reduce) {

        * {
          scroll-behavior: auto !important;
          transition: none !important;
        }

      }

    `;

    document.head.appendChild(style);
  }

  // =====================================
  // Utility
  // =====================================

  function setText(selector, text, root = document) {

    const element = root.querySelector(selector);

    if (element) {
      element.textContent = text;
    }
  }

  function hide(element) {

    if (element) {
      element.hidden = true;
    }
  }

  // =====================================
  // About & Data
  // =====================================

  function createAbout() {

    if ($("aw3-about")) return;

    const menu = $("app-menu");

    if (!menu) return;

    const details = document.createElement("details");

    details.id = "aw3-about";

    details.innerHTML = `
      <summary>About &amp; Data</summary>

      <p>
        AllWays is a functional prototype
        for accessible park exploration.
      </p>

      <p>
        Walking network:
        OpenStreetMap contributors.
      </p>

      <p>
        Terrain:
        NGII 1:1,000 digital topographic maps,
        2005–2019.
        Interpolated 5 m grid.
      </p>

      <p>
        Estimated grades are calculated
        over approximately 50–100 m.
        Actual conditions may differ.
      </p>

      <p>
        Shade, path width, rest areas and
        surface conditions are not yet
        evaluated.
      </p>

      <p>
        Wristband hardware and live navigation
        are not connected.
      </p>

      <div id="aw3-diagnostics"></div>

      <p>AllWays · v3.0</p>
    `;

    const about = menu.querySelector(".menu-about");

    if (about) {

      about.before(details);
      about.hidden = true;

    } else {

      menu.appendChild(details);

    }
  }

  // =====================================
  // Explore
  // =====================================

  function cleanHome() {

    const home = $("home");

    if (!home) return;

    if (!home.dataset.aw3Ready) {

      home.dataset.aw3Ready = "true";

      setText(
        ".hero h1",
        "Your route, your way.",
        home
      );

      setText(
        ".hero p",
        "Explore at your own pace.",
        home
      );

      setText(
        ".section-heading h2",
        "Choose a park",
        home
      );

      setText(
        "#plan-button",
        "Find my route",
        home
      );
    }

    const map = $("aw22-map");

    if (!map || map.dataset.aw3Ready) return;

    const panel = map.parentElement;

    const gps = $("aw22-gps");

    const retry = $("aw22-retry");

    const status = $("aw22-status");

    const diagnostics = $("aw3-diagnostics");

    map.dataset.aw3Ready = "true";

    const title = panel.querySelector("h2");

    if (title) {

      title.classList.add("aw3-park-name");

      title.textContent = "Yurim Park";

      title.nextElementSibling
        ?.classList.add("aw3-location");
    }

    /*
     * Move GPS into the map frame.
     * Preserve its original event handler.
     */

    const wrapper = document.createElement("div");

    wrapper.className = "aw3-map-wrap";

    map.before(wrapper);

    wrapper.appendChild(map);

    const oldActions = gps?.parentElement;

    if (gps) {

      wrapper.appendChild(gps);

      gps.textContent = "My location";
    }

    /*
     * Move developer information
     * to About & Data.
     */

    if (diagnostics) {

      if (status) {
        diagnostics.appendChild(status);
      }

      if (retry) {

        diagnostics.appendChild(retry);

        retry.textContent = "Reload map data";
      }
    }

    if (oldActions && !oldActions.children.length) {
      oldActions.hidden = true;
    }

    panel.querySelectorAll(":scope > small")
      .forEach(element => {
        element.hidden = true;
      });

    /*
     * Only show a short message on the
     * home screen when data is unavailable.
     */

    const message = document.createElement("p");

    message.className = "aw3-status";

    message.id = "aw3-home-message";

    message.hidden = true;

    wrapper.after(message);

    function updateStatus() {

      const value = status?.textContent || "";

      const failed =

        /unavailable|failed|no connected|HTTP|invalid|error/i
          .test(value);

      const loading =

        /loading|analyzing/i.test(value);

      let next = "";

      if (failed) {

        next =
          "Map or route data is unavailable. " +
          "Retry in About & Data.";

      } else if (loading) {

        next = "Preparing your map…";
      }

      if (message.textContent !== next) {

        message.textContent = next;
      }

      message.hidden = !next;
    }

    if (status) {

      new MutationObserver(updateStatus)
        .observe(status, {

          childList: true,
          characterData: true,
          subtree: true

        });

      updateStatus();
    }
  }

  // =====================================
  // Route preferences
  // =====================================

  function cleanPreferences() {

    const screen = $("preferences");

    if (!screen || screen.dataset.aw3Ready) return;

    screen.dataset.aw3Ready = "true";

    setText(
      ".page-heading h1",
      "Route preferences",
      screen
    );

    setText(
      ".page-heading p",
      "Choose what matters to you.",
      screen
    );

    const legend = screen.querySelector(
      ".option-fieldset legend"
    );

    if (legend) {

      legend.textContent = "Walking preferences";
    }

    const supported = {

      lowSlope: "Low slope",

      noStairs: "No stairs"

    };

    const unsupported = [

      "shade",

      "restStops",

      "widerPaths",

      "avoidUneven"

    ];

    Object.entries(supported)
      .forEach(([key, name]) => {

        const input = screen.querySelector(

          `[data-pref="${key}"]`

        );

        const row = input?.closest(".option-row");

        if (!row) return;

        setText(".option-copy strong", name, row);

        const note = row.querySelector(
          ".option-copy small"
        );

        if (note) {

          if (key === "noStairs") {

            note.textContent =
              "Requires explicit stair-free map information.";

          } else {

            note.hidden = true;
          }
        }
      });

    /*
     * Hide unsupported preferences.
     * Clear saved selections so that
     * hidden options cannot affect routing.
     */

    unsupported.forEach(key => {

      const input = screen.querySelector(

        `[data-pref="${key}"]`

      );

      if (!input) return;

      input.checked = false;

      input.dispatchEvent(

        new Event("change", {
          bubbles: true
        })

      );

      input.disabled = true;

      hide(input.closest(".option-row"));
    });

    hide($("more-options"));

    const optionFieldset = screen.querySelector(
      ".option-fieldset"
    );

    if (optionFieldset) {

      const more = document.createElement("details");

      more.className = "aw3-extra-options";

      more.innerHTML = `
        <summary>Other preferences</summary>

        <p>More shade</p>
        <p>Rest areas</p>
        <p>Wider paths</p>
        <p>Smooth surfaces</p>

        <p>
          These features are not available yet.
        </p>
      `;

      optionFieldset.appendChild(more);
    }

    setText(
      "#find-button",
      "Find routes",
      screen
    );

    hide(screen.querySelector(".helper-text"));
  }

  // =====================================
  // Recommendation metrics
  // =====================================

  function getMetrics(panel) {

    const rows = Array.from(
      panel.querySelectorAll("dd")
    );

    return {

      average: parseFloat(
        rows[0]?.textContent || ""
      ),

      maximum: parseFloat(
        rows[1]?.textContent || ""
      ),

      coverage: parseFloat(
        rows[2]?.textContent || ""
      )

    };
  }

  function terrainName(metrics) {

    if (

      !Number.isFinite(metrics.maximum) ||

      metrics.coverage < 99.9 ||

      !Number.isFinite(metrics.coverage)

    ) {

      return "Unknown";
    }

    if (metrics.maximum < 3) return "Gentle";

    if (metrics.maximum < 5) return "Moderate";

    if (metrics.maximum < 8) return "Sloped";

    return "Steep";
  }

  function metric(label, value) {

    const item = document.createElement("div");

    const name = document.createElement("div");

    const content = document.createElement("div");

    name.className = "aw3-metric-label";

    name.textContent = label;

    content.className = "aw3-metric-value";

    content.textContent = value;

    item.append(name, content);

    return item;
  }

  // =====================================
  // Route colour legend
  // =====================================

  function createLegend() {

    const legend = document.createElement("div");

    legend.className = "aw3-legend";

    const bands = [

      ["Gentle", "#43936A"],

      ["Moderate", "#D0B13C"],

      ["Sloped", "#D58238"],

      ["Steep", "#C44F4F"],

      ["Unknown", "#929292"]

    ];

    for (const [name, color] of bands) {

      const item = document.createElement("span");

      item.className = "aw3-legend-item";

      const line = document.createElement("span");

      line.className = "aw3-line";

      line.style.backgroundColor = color;

      item.append(line, document.createTextNode(name));

      legend.appendChild(item);
    }

    return legend;
  }

  // =====================================
  // Recommendation screen
  // =====================================

  function cleanRecommendation() {

    const screen = $("recommendation");

    if (!screen) return;

    if (!screen.dataset.aw3Ready) {

      screen.dataset.aw3Ready = "true";

      setText(
        ".page-heading h1",
        "Your route",
        screen
      );

      setText(
        ".page-heading p",
        "Yurim Park",
        screen
      );

      /*
       * Live navigation is not implemented.
       * Do not display a disabled primary
       * navigation button.
       */

      hide(
        screen.querySelector(
          "button.primary-button"
        )
      );

      hide(
        screen.querySelector(
          '[data-go="navigation"]'
        )
      );

      hide(
        screen.querySelector(
          'button[data-go="home"].centered'
        )
      );

      const edit = document.createElement("button");

      edit.id = "aw3-edit-route";

      edit.className = "secondary-button";

      edit.textContent = "Change preferences";

      edit.onclick = () => {

        showScreen("preferences");
      };

      const notice = screen.querySelector(".notice");

      if (notice) {

        notice.before(edit);

      } else {

        screen.appendChild(edit);
      }
    }

    const container = screen.querySelector(
      ".map-placeholder"
    );

    const result = $("aw22-result");

    const slope = $("aw22-slope");

    /*
     * Do not alter loading or error messages.
     */

    if (!container || !result || !slope) return;

    if (slope.dataset.aw3Ready) return;

    const source = slope.querySelector("section");

    /*
     * Wait until terrain analysis
     * has rendered its result.
     */

    if (!source) return;

    slope.dataset.aw3Ready = "true";

    const heading = container.querySelector("h2");

    const subtitle = container.querySelector("p");

    const text = subtitle?.textContent || "";

    const match = text.match(/(\d+(?:\.\d+)?)\s*m\b/);

    const meters = match ? Number(match[1]) : null;

    const values = getMetrics(source);

    const terrain = terrainName(values);

    // Route name

    if (heading) {

      heading.classList.add("aw3-route-heading");

      if (terrain === "Gentle") {

        heading.textContent = "Gentle walk";

      } else {

        heading.textContent = "Suggested walk";
      }
    }

    if (subtitle) {

      subtitle.classList.add("aw3-route-subtitle");

      subtitle.textContent =
        "Recommended walking course";
    }

    // Add colour legend

    result.after(createLegend());

    // Distance, walking time and estimated terrain

    const metrics = document.createElement("div");

    metrics.className = "aw3-metrics";

    metrics.append(

      metric(
        "Distance",
        meters === null ? "—" : meters + " m"
      ),

      metric(
        "Est. time",
        meters === null
          ? "—"
          : Math.max(
              1,
              Math.ceil(meters / 55)
            ) + " min"
      ),

      metric(
        "Terrain",
        terrain
      )
    );

    slope.before(metrics);

    /*
     * Move existing detailed analysis into
     * a collapsible section.
     * Preserve original calculated values.
     */

    const details = document.createElement("details");

    details.className = "aw3-details";

    const summary = document.createElement("summary");

    summary.textContent = "Terrain details";

    const content = document.createElement("div");

    content.className = "aw3-details-content";

    details.append(summary, content);

    content.appendChild(source);

    const oldTitle = source.querySelector("h2");

    hide(oldTitle);

    source.style.margin = "0";

    slope.appendChild(details);

    /*
     * Keep a concise uncertainty notice
     * visible to every user.
     */

    setText(

      ".notice p",

      "Estimated terrain. Actual conditions may differ.",

      screen

    );
  }

  // =====================================
  // Wristband screen
  // =====================================

  function cleanBorrow() {

    const screen = $("wristband");

    if (!screen || screen.dataset.aw3Ready) return;

    screen.dataset.aw3Ready = "true";

    setText(
      ".page-heading h1",
      "Walk with support.",
      screen
    );

    setText(
      ".page-heading p",
      "AllWays Wristband",
      screen
    );

    const rows = screen.querySelectorAll(
      ".device-details > div"
    );

    rows.forEach((row, index) => {

      if (index !== 0) {
        row.hidden = true;
      }
    });

    const stack = screen.querySelector(
      ".button-stack"
    );

    if (stack) {

      const buttons = stack.querySelectorAll("button");

      buttons.forEach(button => {

        if (button.disabled) {

          button.hidden = true;
        }
      });
    }

    setText(
      "#check-device",
      "Check connection",
      screen
    );

    setText(
      "#device-status",
      "Device demonstration only.",
      screen
    );

    setText(
      ".reuse-section h2",
      "Borrow. Return. Reuse.",
      screen
    );

    hide(
      screen.querySelector(".reuse-section p")
    );

    hide(
      screen.querySelector(".reuse-flow")
    );

    setText(
      'button[data-go="guidance"]',
      "Guidance settings",
      screen
    );
  }

  // =====================================
  // Guidance
  // =====================================

  function cleanGuidance() {

    const screen = $("guidance");

    if (!screen || screen.dataset.aw3Ready) return;

    screen.dataset.aw3Ready = "true";

    setText(
      ".page-heading h1",
      "Guidance settings",
      screen
    );

    setText(
      ".page-heading p",
      "Choose your preferred support.",
      screen
    );

    screen.querySelectorAll(
      ".guidance-item > p:not([id])"
    ).forEach(element => {

      if (!element.classList.contains("device-note")) {

        element.hidden = true;
      }
    });
  }

  // =====================================
  // Text-only navigation
  // =====================================

  function cleanNavigation() {

    document.querySelectorAll(
      ".bottom-nav .nav-item svg"
    ).forEach(element => {

      element.remove();
    });
  }

  // =====================================
  // Update dynamically generated screens
  // =====================================

  function updateUI() {

    createAbout();

    cleanNavigation();

    cleanHome();

    cleanPreferences();

    cleanRecommendation();

    cleanBorrow();

    cleanGuidance();
  }

  // =====================================
  // Initialize
  // =====================================

  installStyles();

  updateUI();

  let pending = false;

  /*
   * The environment module creates map
   * elements asynchronously.
   *
   * Observe new elements without changing
   * the underlying route calculation.
   */

  const observer = new MutationObserver(() => {

    if (pending) return;

    pending = true;

    requestAnimationFrame(() => {

      pending = false;

      updateUI();

    });
  });

  observer.observe(document.body, {

    childList: true,

    subtree: true

  });

  console.info("AllWays v3.0 interface loaded.");

})();
