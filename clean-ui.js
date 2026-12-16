
"use strict";

/*
 * AllWays v3.2
 * Minimal interface refinement
 */

(() => {

  const style = document.createElement("style");

  style.textContent = `

    /* Remove decorative subtitles */

    #home .hero p,
    #home .hero-art,
    #home .section-heading,
    #preferences .page-heading p,
    #recommendation .page-heading p,
    #wristband .page-heading p,
    #guidance .page-heading p,
    #wristband .reuse-section,
    .aw3-route-subtitle,
    .eyebrow {
      display: none !important;
    }

    /* Clear visual hierarchy */

    .screen h1,
    .page-heading h1,
    #home .hero h1 {
      font-size: clamp(34px, 6vw, 44px);
      font-weight: 750;
      letter-spacing: -0.045em;
      line-height: 1.1;
      margin: 0;
      color: #173F2D;
    }

    .screen h2 {
      font-size: 21px;
      font-weight: 650;
      letter-spacing: -0.025em;
    }

    .screen h3 {
      font-size: 16px;
      font-weight: 600;
    }

    .screen p {
      font-size: 14px;
      font-weight: 400;
    }

    #home .hero {
      padding: 18px 0 28px !important;
      margin: 0 !important;
      min-height: 0 !important;
      background: transparent !important;
    }

    .page-heading {
      margin: 24px 0 32px !important;
    }

    #home .field-group {
      margin-bottom: 24px;
    }

    #home label[for="park-select"] {
      display: none !important;
    }

    .aw3-park-name {
      font-size: 22px !important;
      font-weight: 650 !important;
    }

    /* Remove decorative icons */

    .bottom-nav svg,
    .bottom-nav .icon,
    .menu-link .icon,
    .primary-button .icon,
    .secondary-button .icon,
    .option-icon,
    .option-row .icon {
      display: none !important;
    }

    /* Text-only navigation */

    .bottom-nav .nav-item {
      font-size: 14px;
      font-weight: 400;
      min-height: 62px;
    }

    .bottom-nav .nav-item.active {
      font-weight: 750;
      color: #173F2D;
    }

    /* Simplify course comparison */

    .aw31-comparison-title {
      font-size: 18px !important;
      font-weight: 650 !important;
      margin-bottom: 12px !important;
    }

    .aw31-choice-name {
      font-size: 16px !important;
      font-weight: 650 !important;
    }

    .aw31-choice-meta {
      font-size: 12px !important;
      font-weight: 400 !important;
    }

    .aw31-choice-grade strong {
      font-size: 23px !important;
      font-weight: 700 !important;
    }

    /* Keep only the course comparison heading */

    #recommendation .map-placeholder:has(#aw31-comparison)
      > h2,
    #recommendation .map-placeholder:has(#aw31-comparison)
      > p:first-of-type {
      display: none !important;
    }

    /* Preserve essential terrain warning */

    #recommendation .notice p {
      font-size: 12px !important;
      line-height: 1.45;
      font-weight: 400;
      color: #6D796F;
    }

    /* Remove decorative device captions */

    #wristband .wristband-visual .small-label {
      display: none !important;
    }

    /* Compact secondary information */

    .aw3-details {
      padding: 14px 0 !important;
    }

    .aw3-location {
      font-size: 12px !important;
    }

  `;

  document.head.appendChild(style);

  function changeText(selector, value) {

    const element =
      document.querySelector(selector);

    if (
      element &&
      element.textContent !== value
    ) {

      element.textContent = value;

    }
  }

  function simplify() {

    changeText(
      "#home .hero h1",
      "Explore"
    );

    changeText(
      "#preferences .page-heading h1",
      "Routes"
    );

    changeText(
      "#recommendation .page-heading h1",
      "Your route"
    );

    changeText(
      "#wristband .page-heading h1",
      "Borrow"
    );

    changeText(
      "#guidance .page-heading h1",
      "Guidance"
    );

    changeText(
      "#plan-button",
      "Find routes"
    );

    changeText(
      "#find-button",
      "Find routes"
    );

    changeText(
      "#preferences .option-fieldset legend",
      "Preferences"
    );

    changeText(
      ".aw31-comparison-title",
      "Walking courses"
    );

    changeText(
      "#aw3-about > p:last-child",
      "AllWays · v3.2"
    );

  }

  simplify();

  let scheduled = false;

  const observer = new MutationObserver(() => {

    if (scheduled) return;

    scheduled = true;

    requestAnimationFrame(() => {

      scheduled = false;

      simplify();

    });

  });

  observer.observe(document.body, {

    childList: true,
    subtree: true

  });

})();

/* AllWays presentation theme B: forest green and yellow.
   Geometry, routing and terrain calculations are unchanged. */
(() => {
  const style = document.createElement("style");
  style.id = "allways-presentation-theme";
  style.textContent = `
    :root {
      --primary:#075C46 !important; --dark:#182E27 !important;
      --sage:#BFD4C5 !important; --light:#E6EFE8 !important;
      --cream:#F8F7F1 !important; --surface:#FFFFFF !important;
      --text:#182E27 !important; --muted:#50665B !important;
      --border:#D1DDD4 !important;
      --aw-primary:#075C46 !important; --aw-heading:#182E27 !important;
      --aw-background:#F8F7F1 !important; --aw-text:#182E27 !important;
      --aw-muted:#50665B !important; --aw-border:#D1DDD4 !important;
      --aw-yellow:#F5D84B;
    }
    body .app-header {
      background:#075C46 !important; border-bottom:0 !important;
      min-height:70px;
    }
    body .app-header .brand {
      color:white !important; font-size:29px; font-weight:800;
    }
    body .app-header .brand-mark {
      background:#F5D84B!important; color:#075C46!important;
      width:34px; height:34px; border-radius:7px;
    }
    body .app-header .icon-button {color:white!important;}
    body .app-header .icon-button:hover {background:#064936!important;}
    body .bottom-nav {
      background:#075C46!important; border:0!important;
    }
    body .bottom-nav .nav-item {
      color:#FFFFFF!important; min-height:64px; font-size:16px;
    }
    body .bottom-nav .nav-item span {font-size:16px!important;}
    body .bottom-nav .nav-item.active {
      color:#F5D84B!important; font-weight:800;
    }
    body .bottom-nav .nav-item.active::before {
      background:#F5D84B!important; width:42px; height:4px;
    }
    body .screen h1, body .screen .page-heading h1, body #home .hero h1 {
      color:#075C46!important; font-size:clamp(36px,6.4vw,48px);
      font-weight:800; letter-spacing:-.045em;
    }
    body .screen .primary-button {
      background:#F5D84B!important; color:#182E27!important;
      border:1px solid #C5A62D!important; font-weight:750;
      font-size:17px; min-height:54px;
    }
    body .screen .primary-button:not(:disabled):hover {
      background:#EAC93A!important;
    }
    body #home .field-group .select-wrap:has(#park-select) {
      background:#FFFFFF!important; border:2px solid #075C46!important;
      padding:0 10px;
    }
    body #home #park-select {
      color:#075C46!important; font-size:18px!important;
      font-weight:750!important; padding-left:8px!important;
    }
    body .aw3-park-name {font-size:26px!important;font-weight:750!important;color:#075C46!important;}
    body .aw4-route-option, body .aw31-choice {
      padding:14px 12px!important;
    }
    body .aw4-route-option[aria-pressed="true"] {
      background:#F5D84B!important; color:#182E27!important;
      border-radius:6px; font-weight:800!important;
    }
    body .aw4-route-option[aria-pressed="true"]::before {
      border-color:#075C46!important;
    }
    body .aw4-metrics strong, body .aw3-metric-value {color:#075C46!important;}
    body .aw4-terrain summary, body .aw3-details summary {
      color:#075C46!important; font-size:17px!important; font-weight:750!important;
    }
    body #aw4-terrain-panel section > p:last-child,
    body #aw22-slope section > p:last-child,
    body .aw3-details-content section > p:last-child,
    body .aw4-warning {display:none!important;}
    body #aw4-terrain-panel section > dl,
    body .aw3-details-content section > dl {
      display:grid; grid-template-columns:1fr 1fr; gap:6px 16px;
      margin:12px 0 20px; align-items:center;
    }
    body #aw4-terrain-panel section > dl dd,
    body .aw3-details-content section > dl dd {
      margin:0; text-align:right; font-size:24px; font-weight:750;
      color:#075C46;
    }
    body #aw4-terrain-panel svg[aria-label="Estimated elevation profile"],
    body .aw3-details-content svg[aria-label="Estimated elevation profile"] {
      display:block; width:100%; max-height:210px!important;
      background:#FFFFFF; border-radius:6px; margin:8px 0 12px;
    }
    body svg[aria-label="Estimated elevation profile"] path {
      stroke:#075C46; stroke-width:3.5;
    }
    body svg[aria-label="Estimated elevation profile"] text {
      fill:#182E27; font-weight:650;
    }
    body #aw4-picker-map, body #aw4-result-map, body #aw22-map {
      border:1px solid #D1DDD4;
    }
    body #aw22-gps {color:#075C46!important;}
    body #preferences .option-row input:checked {
      accent-color:#075C46;
    }
    body :focus-visible {outline:3px solid #075C46;outline-offset:3px;}
    body .app-header :focus-visible, body .bottom-nav :focus-visible {
      outline-color:#F5D84B;
    }

    /* For parks without path/terrain data, show only an empty preview.
       Never present Yurim's calculated routes as those of another park. */
    .aw-park-preview {display:none;}
    body[data-park-preview] #home > :not(.hero):not(.field-group):not(.aw-park-preview),
    body[data-park-preview] #preferences > :not(.page-heading):not(.aw-park-preview),
    body[data-park-preview] #recommendation > :not(.page-heading):not(.aw-park-preview),
    body[data-park-preview] #navigation > :not(.page-heading):not(.aw-park-preview) {display:none!important;}
    body[data-park-preview] .screen > .aw-park-preview {
      display:block!important; margin:0 0 28px;
    }
    .aw-park-preview h2 {color:#075C46;font-size:26px!important;margin-bottom:12px;}
    .aw-park-preview-map {
      min-height:clamp(310px,48vh,450px);
      border:1px solid #D1DDD4; background:#FFFFFF;
      border-radius:8px;
    }
    .aw-park-preview .secondary-button {margin-top:20px;}
    body[data-park-preview="unselected"] #home > .aw-park-preview,
    body[data-park-preview="unselected"] .aw-park-preview-map {display:none!important;}
  `;
  document.head.appendChild(style);

  const PARKS = [
    ["yurim", "Yurim Park"],
    ["eungubi", "Eungubi Park"],
    ["hanbat", "Hanbat Arboretum"],
    ["expo", "Expo Citizens' Square"],
    ["boramae", "Boramae Park"],
    ["saemmeori", "Saemmeori Park"],
    ["namseon", "Namseon Park"],
    ["ppuri", "Ppuri Park"],
    ["uam", "Uam Historical Park"],
    ["daedong", "Daedong Sky Park"],
    ["sangso", "Sangso Forest Park"],
    ["daecheong", "Daecheong Park"],
    ["jangtaesan", "Jangtaesan Recreational Forest"]
  ];

  function updateParkPreview(select) {
    const name = select.selectedOptions[0]?.textContent || "Select a park";
    const preview = select.value !== "yurim";
    if (preview) {
      document.body.dataset.parkPreview = select.value || "unselected";
      for (const id of ["home", "preferences", "recommendation", "navigation"]) {
        const screen = document.getElementById(id);
        if (!screen) continue;
        let panel = screen.querySelector(":scope > .aw-park-preview");
        if (!panel) {
          panel = document.createElement("section");
          panel.className = "aw-park-preview";
          panel.innerHTML = '<h2></h2><div class="aw-park-preview-map" aria-hidden="true"></div>';
          if (id !== "home") {
            const back = document.createElement("button");
            back.type = "button";
            back.className = "secondary-button";
            back.textContent = "Explore parks";
            back.addEventListener("click", () => showScreen("home"));
            panel.appendChild(back);
          }
          screen.appendChild(panel);
        }
        const title = panel.querySelector("h2");
        if (title.textContent !== name) title.textContent = name;
      }
    } else {
      delete document.body.dataset.parkPreview;
      requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    }
  }

  function updateParks() {
    const select = document.getElementById("park-select");
    if (!select || !select.querySelector('option[value="yurim"]')) return;
    select.setAttribute("aria-label", "Select park");
    if (select.dataset.awParkList === "4.4") return;
    const placeholder = new Option("Select a park", "");
    select.replaceChildren(placeholder, ...PARKS.map(([id, name]) => new Option(name, id)));
    select.dataset.awParkList = "4.4";
    select.value = "";
    select.addEventListener("change", () => updateParkPreview(select));
    updateParkPreview(select);
  }

  function cleanAnalysis() {
    const recommendation = document.getElementById("recommendation");
    if (!recommendation) return;
    const notice = recommendation.querySelector(".notice");
    // Keep error/status messages; only move the redundant terrain disclaimer
    // off the route screen. The full caveat remains under About & Data.
    if (notice && /^Estimated terrain\./i.test(notice.textContent.trim())) {
      notice.hidden = true;
    }
    for (const section of recommendation.querySelectorAll(
      "#aw4-terrain-panel section, #aw22-slope section, .aw3-details-content section"
    )) {
      const title = section.querySelector("h2");
      if (title && title.textContent === "Slope analysis") {
        title.textContent = "Estimated slope";
      }
      for (const dt of section.querySelectorAll("dt")) {
        if (dt.textContent === "Average absolute grade") dt.textContent = "Average grade";
        if (dt.textContent === "Maximum sampled grade") dt.textContent = "Peak sampled grade";
        if (["Model coverage", "Mean support distance"].includes(dt.textContent)) {
          dt.hidden = true;
          if (dt.nextElementSibling) dt.nextElementSibling.hidden = true;
        }
      }
    }
  }
  function update() {updateParks();cleanAnalysis();}
  update();
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {pending=false;update();});
  }).observe(document.body, {childList:true, subtree:true, characterData:true});
})();
