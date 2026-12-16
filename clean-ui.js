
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
      "Explore parks"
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
      "Wristband"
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
      --primary:#006747 !important; --dark:#142C23 !important;
      --sage:#BFD4C5 !important; --light:#E6EFE8 !important;
      --cream:#FFFFFF !important; --surface:#FFFFFF !important;
      --text:#142C23 !important; --muted:#50665B !important;
      --border:#D1DDD4 !important;
      --aw-primary:#006747 !important; --aw-heading:#142C23 !important;
      --aw-background:#FFFFFF !important; --aw-text:#142C23 !important;
      --aw-muted:#50665B !important; --aw-border:#D1DDD4 !important;
      --aw-yellow:#FFDD32;
    }
    body .app-header {
      background:#006747 !important; border-bottom:0 !important;
      min-height:70px;
    }
    body .app-header .brand {
      color:white !important; font-size:29px; font-weight:800;
    }
    body .app-header .brand-mark {
      background:#FFDD32!important; color:#006747!important;
      width:34px; height:34px; border-radius:7px;
    }
    body .app-header .icon-button {color:white!important;}
    body .app-header .icon-button:hover {background:#005139!important;}
    body .bottom-nav {
      background:#006747!important; border:0!important;
    }
    body .bottom-nav .nav-item {
      color:#FFFFFF!important; min-height:64px; font-size:16px;
    }
    body .bottom-nav .nav-item span {font-size:16px!important;}
    body .bottom-nav .nav-item.active {
      color:#FFDD32!important; font-weight:800;
    }
    body .bottom-nav .nav-item.active::before {
      background:#FFDD32!important; width:42px; height:4px;
    }
    body .screen h1, body .screen .page-heading h1, body #home .hero h1 {
      color:#006747!important; font-size:clamp(36px,6.4vw,48px);
      font-weight:800; letter-spacing:-.045em;
    }
    body .screen .primary-button {
      background:#FFDD32!important; color:#142C23!important;
      border:1px solid #B8991D!important; font-weight:750;
      font-size:17px; min-height:54px;
    }
    body .screen .primary-button:not(:disabled):hover {
      background:#F2CA1D!important;
    }
    body #home .field-group .select-wrap:has(#park-select) {
      background:#FFFFFF!important; border:2px solid #006747!important;
      padding:0 10px;
    }
    body #home #park-select {
      color:#006747!important; font-size:18px!important;
      font-weight:750!important; padding-left:8px!important;
    }
    body .aw3-park-name {font-size:26px!important;font-weight:750!important;color:#006747!important;}
    body .aw4-route-option, body .aw31-choice {
      padding:14px 12px!important;
    }
    body .aw4-route-option[aria-pressed="true"] {
      background:#FFDD32!important; color:#142C23!important;
      border-radius:6px; font-weight:800!important;
    }
    body .aw4-route-option[aria-pressed="true"]::before {
      border-color:#006747!important;
    }
    body .aw4-metrics strong, body .aw3-metric-value {color:#006747!important;font-size:clamp(28px,5.6vw,36px)!important;font-weight:800!important;}
    body .aw4-terrain summary, body .aw3-details summary {
      color:#006747!important; font-size:17px!important; font-weight:750!important;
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
      margin:0; text-align:right; font-size:28px; font-weight:800;
      color:#006747;
    }
    body #aw4-terrain-panel svg[aria-label="Estimated elevation profile"],
    body .aw3-details-content svg[aria-label="Estimated elevation profile"] {
      display:block; width:100%; max-height:210px!important;
      background:#FFFFFF; border-radius:6px; margin:8px 0 12px;
    }
    body svg[aria-label="Estimated elevation profile"] path {
      stroke:#006747; stroke-width:4;
    }
    body svg[aria-label="Estimated elevation profile"] text {
      fill:#142C23; font-weight:700; font-size:13px;
    }
    body #aw4-picker-map, body #aw4-result-map, body #aw22-map {
      border:1px solid #D1DDD4;
    }
    /* Keep the grade colors; increase the selected route stroke and white halo. */
    body #aw4-result-map .leaflet-overlay-pane path[stroke-width="8"],
    body #aw22-result .leaflet-overlay-pane path[stroke-width="8"] {stroke-width:10px;}
    body #aw4-result-map .leaflet-overlay-pane path[stroke-width="12"],
    body #aw22-result .leaflet-overlay-pane path[stroke-width="12"] {stroke-width:15px;}
    body #aw22-gps {color:#006747!important;}
    body #preferences .option-row input:checked {
      accent-color:#006747;
    }
    body :focus-visible {outline:3px solid #006747;outline-offset:3px;}
    body .app-header :focus-visible, body .bottom-nav :focus-visible {
      outline-color:#FFDD32;
    }

    /* For parks without path/terrain data, show only an empty preview.
       Never present Yurim's calculated routes as those of another park. */
    .aw-park-preview {display:none;}
    body[data-park-preview] #home > :not(.hero):not(.field-group):not(.aw-park-preview):not(.aw-park-catalog),
    body[data-park-preview] #preferences > :not(.page-heading):not(.aw-park-preview),
    body[data-park-preview] #recommendation > :not(.page-heading):not(.aw-park-preview),
    body[data-park-preview] #navigation > :not(.page-heading):not(.aw-park-preview) {display:none!important;}
    body[data-park-preview] .screen > .aw-park-preview {
      display:block!important; margin:0 0 28px;
    }
    .aw-park-preview h2 {color:#006747;font-size:26px!important;margin-bottom:12px;}
    .aw-park-preview-map {
      min-height:clamp(310px,48vh,450px);
      border:1px solid #D1DDD4; background:#FFFFFF;
      border-radius:8px;
    }
    .aw-park-preview .secondary-button {margin-top:20px;}
    body[data-park-preview="unselected"] #home > .aw-park-preview,
    body[data-park-preview="unselected"] .aw-park-preview-map {display:none!important;}

    .aw-park-catalog {display:none!important;}
    body[data-park-preview="unselected"] #home > .aw-park-catalog {display:block!important;}
    body[data-park-preview="unselected"] #home > .field-group {display:none!important;}
    .aw-park-search {
      display:block; width:100%; min-height:53px; background:white;
      border:1px solid #BCCDC4; border-radius:8px; padding:14px 16px;
      color:#142C23; font-size:17px; margin:0 0 26px;
    }
    .aw-park-catalog h2 {font-size:22px!important; color:#006747!important; margin-bottom:15px;}
    .aw-catalog-list {display:grid; gap:12px;}
    .aw-catalog-item {
      width:100%; min-height:76px; display:flex; align-items:center; gap:15px;
      background:#FFF; border:1px solid #D1DDD4; border-radius:9px;
      text-align:left; color:#142C23; padding:10px; font:inherit;
    }
    .aw-catalog-item:active {background:#E6EFE8;}
    .aw-catalog-thumb {
      display:block; width:112px; height:83px; object-fit:cover;
      border-radius:5px; background:#E6EFE8; flex-shrink:0;
    }
    .aw-catalog-name {font-weight:750; font-size:18px; line-height:1.3;}
    .aw-catalog-place {display:block;color:#50665B;font-size:13px;margin-top:5px;}
    .aw-catalog-arrow {margin-left:auto;color:#006747;font-size:26px;padding-right:5px;}
    .aw-catalog-all {
      width:100%; margin:20px 0 0; min-height:54px;
      background:#FFDD32; border:1px solid #B8991D; color:#142C23;
      font-weight:750; font-size:17px; border-radius:8px;
    }
    .aw-catalog-empty {padding:24px 0;color:#50665B;}
    .aw-photo-credit a {color:#006747;}
    @media(max-width:360px) {
      .aw-catalog-thumb {width:88px;height:76px;}
      .aw-catalog-item {gap:10px;}
      .aw-catalog-name {font-size:16px;}
    }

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


  const PARK_PHOTOS = {
    yurim: {
      url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Yurim_Park.jpg/330px-Yurim_Park.jpg",
      source:"https://commons.wikimedia.org/wiki/File:Yurim_Park.jpg",
      credit:"VaneTrz20 · CC0 1.0", license:"https://creativecommons.org/publicdomain/zero/1.0/"
    },
    hanbat: {
      url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/View_from_the_East_Garden_in_Daejeon_Hanbat_Arboritum,_Daejeon,_Korea.jpg/330px-View_from_the_East_Garden_in_Daejeon_Hanbat_Arboritum,_Daejeon,_Korea.jpg",
      source:"https://commons.wikimedia.org/wiki/File:View_from_the_East_Garden_in_Daejeon_Hanbat_Arboritum,_Daejeon,_Korea.jpg",
      credit:"Pmlydon · CC BY-SA 4.0", license:"https://creativecommons.org/licenses/by-sa/4.0/"
    },
    uam: {
      url:"https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Uam_Historic_Park,_Daejeon.jpg/330px-Uam_Historic_Park,_Daejeon.jpg",
      source:"https://commons.wikimedia.org/wiki/File:Uam_Historic_Park,_Daejeon.jpg",
      credit:"Yoshi · CC BY 2.0", license:"https://creativecommons.org/licenses/by/2.0/"
    }
  };
  const KOREAN_PARKS = ["유림공원","은구비공원","한밭수목원","엑스포시민광장","보라매공원","샘머리공원","남선공원","뿌리공원","우암사적공원","대동하늘공원","상소동산림욕장","대청공원","장태산자연휴양림"];

  function createParkCatalog(select) {
    const home = document.getElementById("home");
    if (!home || home.querySelector(".aw-park-catalog")) return;
    const catalog = document.createElement("section");
    catalog.className = "aw-park-catalog";
    catalog.innerHTML = '<input class="aw-park-search" type="search" placeholder="Search for a park" aria-label="Search for a park"><h2>Parks in Daejeon</h2><div class="aw-catalog-list"></div><button type="button" class="aw-catalog-all">View all parks</button>';
    home.querySelector(".field-group").after(catalog);
    const search = catalog.querySelector("input");
    const list = catalog.querySelector(".aw-catalog-list");
    const all = catalog.querySelector(".aw-catalog-all");
    let expanded = false;
    const featured = ["yurim","hanbat","uam"];
    const sorted = [...PARKS].sort((a,b) => (featured.includes(a[0]) ? featured.indexOf(a[0]) : featured.length) - (featured.includes(b[0]) ? featured.indexOf(b[0]) : featured.length));
    function render() {
      const term = search.value.toLowerCase().trim();
      const matches = sorted.filter(([id,name]) => {
        const kor = KOREAN_PARKS[PARKS.findIndex(p => p[0] === id)];
        return (name+" "+kor).toLowerCase().includes(term);
      });
      const visible = term || expanded ? matches : matches.slice(0,3);
      list.replaceChildren();
      for (const [id,name] of visible) {
        const button = document.createElement("button");
        button.type = "button"; button.className = "aw-catalog-item";
        const photo = PARK_PHOTOS[id];
        if (photo) {
          const img = document.createElement("img");
          img.className="aw-catalog-thumb"; img.alt="";
          img.src=photo.url;
          img.addEventListener("error", () => img.remove(), {once:true});
          button.appendChild(img);
        }
        const text = document.createElement("span");
        const heading = document.createElement("span");
        heading.className="aw-catalog-name"; heading.textContent=name;
        const place = document.createElement("span");
        place.className="aw-catalog-place"; place.textContent="Daejeon, South Korea";
        text.append(heading,place);
        const arrow = document.createElement("span");
        arrow.className="aw-catalog-arrow"; arrow.setAttribute("aria-hidden","true"); arrow.textContent="›";
        button.append(text,arrow);
        button.addEventListener("click", () => {
          select.value=id;
          select.dispatchEvent(new Event("change",{bubbles:true}));
          search.value=""; expanded=false; render();
          window.scrollTo(0,0);
        });
        list.appendChild(button);
      }
      if (!visible.length) {
        const empty = document.createElement("p");
        empty.className="aw-catalog-empty"; empty.textContent="No parks found.";
        list.appendChild(empty);
      }
      all.hidden=!!term;
      all.textContent=expanded ? "Show featured parks" : "View all parks";
    }
    search.addEventListener("input",render);
    all.addEventListener("click",() => {expanded=!expanded;render();});
    render();
  }

  function updatePhotoCredits() {
    const about = document.getElementById("aw3-about");
    if (!about || about.querySelector(".aw-photo-credit")) return;
    const credit = document.createElement("div");
    credit.className="aw-photo-credit";
    const h = document.createElement("p"); h.textContent="Park photo credits (display cropped)";
    credit.appendChild(h);
    for(const [id,photo] of Object.entries(PARK_PHOTOS)) {
      const p=document.createElement("p");
      const source=document.createElement("a");
      source.href=photo.source; source.target="_blank"; source.rel="noopener"; source.textContent=PARKS.find(row=>row[0]===id)[1];
      const license=document.createElement("a");
      license.href=photo.license; license.target="_blank"; license.rel="noopener"; license.textContent=photo.credit;
      p.append(source,document.createTextNode(" — "),license); credit.appendChild(p);
    }
    about.appendChild(credit);
  }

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
    if (select.dataset.awParkList === "4.5") {createParkCatalog(select);return;}
    const placeholder = new Option("Select a park", "");
    select.replaceChildren(placeholder, ...PARKS.map(([id, name]) => new Option(name, id)));
    select.dataset.awParkList = "4.5";
    select.value = "";
    select.addEventListener("change", () => updateParkPreview(select));
    updateParkPreview(select);
    createParkCatalog(select);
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
  function update() {updateParks();cleanAnalysis();updatePhotoCredits();}
  update();
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {pending=false;update();});
  }).observe(document.body, {childList:true, subtree:true, characterData:true});
})();
