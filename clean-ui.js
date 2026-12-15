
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
