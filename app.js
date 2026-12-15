
"use strict";

/*
 * AllWays v1.7
 * Main application
 */

const STORAGE_KEY =
  "allways.phase1.settings.v1";

const SCREENS = [

  "home",
  "preferences",
  "recommendation",
  "navigation",
  "guidance",
  "wristband"
];

const PREFS = {

  lowSlope: "Low Slope Route",

  noStairs: "No Stairs",

  shade: "Shade Route",

  restStops: "Include Rest Stops",

  widerPaths: "Wider Paths",

  avoidUneven: "Avoid Uneven Surfaces"
};

const $ = id =>
  document.getElementById(id);

let state = {

  parkId: "yurim",

  preferences: {

    lowSlope: false,
    noStairs: false,
    shade: false,
    restStops: false,
    widerPaths: false,
    avoidUneven: false
  },

  priority: "shortest",

  guidance: {

    voice: false,
    vibration: false,
    led: false
  }
};

let currentScreen = "home";
let guidanceBack = "home";
let toastTimer = null;
let utterance = null;
let speechTimer = null;

/* Persistent settings */

function loadState() {

  try {

    const saved = JSON.parse(

      localStorage.getItem(STORAGE_KEY)
    );

    if (!saved) return;

    for (
      const key of
      Object.keys(state.preferences)
    ) {

      if (
        typeof saved.preferences?.[key] ===
        "boolean"
      ) {

        state.preferences[key] =
          saved.preferences[key];
      }
    }

    for (
      const key of
      Object.keys(state.guidance)
    ) {

      if (
        typeof saved.guidance?.[key] ===
        "boolean"
      ) {

        state.guidance[key] =
          saved.guidance[key];
      }
    }

    if (
      ["shortest", "comfort"]
        .includes(saved.priority)
    ) {

      state.priority = saved.priority;
    }

  } catch (error) {

    console.warn(error);
  }
}

function saveState() {

  try {

    localStorage.setItem(

      STORAGE_KEY,

      JSON.stringify(state)
    );

    return true;

  } catch (error) {

    return false;
  }
}

function toast(message) {

  const element = $("toast");

  if (!element) return;

  clearTimeout(toastTimer);

  element.textContent = message;

  element.hidden = false;

  toastTimer = setTimeout(() => {

    element.hidden = true;

  }, 3000);
}

/* Screen navigation */

function closeMenu() {

  if ($("app-menu")?.open) {

    $("app-menu").close();
  }

  $("menu-button")?.setAttribute(

    "aria-expanded",
    "false"
  );
}

function showScreen(id, historyUpdate = true) {

  if (!SCREENS.includes(id)) {

    id = "home";
  }

  if (
    id === "guidance" &&
    currentScreen !== "guidance"
  ) {

    guidanceBack = currentScreen;
  }

  if (
    currentScreen === "guidance" &&
    id !== "guidance"
  ) {

    stopSpeech();
  }

  closeMenu();

  document.querySelectorAll(".screen")

    .forEach(screen => {

      screen.hidden =
        screen.id !== id;

      screen.classList.toggle(

        "active",

        screen.id === id
      );
    });

  currentScreen = id;

  const tab =

    id === "home"

      ? "home"

      : id === "wristband"

        ? "wristband"

        : id === "guidance"

          ? null

          : "preferences";

  document.querySelectorAll("[data-tab]")

    .forEach(button => {

      const active =

        button.dataset.tab === tab;

      button.classList.toggle(
        "active",
        active
      );

      if (active) {

        button.setAttribute(
          "aria-current",
          "page"
        );

      } else {

        button.removeAttribute(
          "aria-current"
        );
      }
    });

  if (id === "recommendation") {

    renderRecommendation();
  }

  if (id === "navigation") {

    renderNavigation();
  }

  if (
    historyUpdate &&
    location.hash !== "#" + id
  ) {

    history.pushState(
      { screen: id },
      "",
      "#" + id
    );
  }

  window.scrollTo(0, 0);
}

/* Park selection */

function initializePark() {

  const park = $("park-select");

  park.replaceChildren(

    new Option(
      "Yurim Cultural Park",
      "yurim"
    )
  );

  park.value = "yurim";

  const start = $("start-select");

  const destination =
    $("destination-select");

  start.replaceChildren(

    new Option(
      "Surveyed walking routes",
      "surveyed"
    )
  );

  destination.replaceChildren(

    new Option(
      "Select a walking route",
      "route"
    )
  );

  start.disabled = true;

  destination.disabled = true;

  const home = $("home");

  const label = home.querySelector(

    ".section-heading .small-label"
  );

  if (label) {

    label.textContent = "Pilot park";
  }

  const notice = home.querySelector(

    ".notice p"
  );

  if (notice) {

    notice.textContent =

      "Explore three field-surveyed " +

      "walking routes in Yurim Cultural Park. " +

      "Route accessibility has not been certified.";
  }

  $("home-error").hidden = true;

  $("plan-button").onclick = () => {

    saveState();

    showScreen("preferences");
  };
}

/* Preferences */

function initializePreferences() {

  document.querySelectorAll("[data-pref]")

    .forEach(input => {

      const key = input.dataset.pref;

      input.checked =

        Boolean(state.preferences[key]);

      input.onchange = () => {

        state.preferences[key] =
          input.checked;

        saveState();
      };
    });

  document.querySelectorAll(

    'input[name="priority"]'

  ).forEach(input => {

    input.checked =
      input.value === state.priority;

    input.onchange = () => {

      if (input.checked) {

        state.priority = input.value;

        saveState();
      }
    };
  });

  if (
    state.preferences.restStops ||
    state.preferences.widerPaths ||
    state.preferences.avoidUneven
  ) {

    $("more-options").open = true;
  }

  $("find-button").onclick = () => {

    saveState();

    showScreen("recommendation");
  };
}

/* Route summary */

function appendRow(container, label, value) {

  const row =
    document.createElement("div");

  row.className = "summary-row";

  const name =
    document.createElement("span");

  name.textContent = label;

  const detail =
    document.createElement("small");

  detail.textContent = value;

  row.append(name, detail);

  container.appendChild(row);
}

function renderRecommendation() {

  $("route-start").textContent =
    "Yurim Cultural Park";

  $("route-destination").textContent =
    "Surveyed walking routes";

  const summary =
    $("preference-summary");

  summary.replaceChildren();

  let count = 0;

  for (const [key, name] of

    Object.entries(PREFS)
  ) {

    if (state.preferences[key]) {

      appendRow(

        summary,

        name,

        "Not yet verified"
      );

      count++;
    }
  }

  if (!count) {

    appendRow(

      summary,

      "Additional conditions",

      "None"
    );
  }

  appendRow(

    summary,

    "Priority",

    state.priority === "shortest"

      ? "Shortest Distance"

      : "More Comfortable"
  );

  const screen =
    $("recommendation");

  const mapPlaceholder =
    screen.querySelector(".map-placeholder");

  if (mapPlaceholder) {

    mapPlaceholder.replaceChildren();

    const heading =
      document.createElement("strong");

    heading.textContent =
      "Explore the surveyed routes";

    const note =
      document.createElement("p");

    note.textContent =

      "Routes A, B and C are displayed " +

      "on the interactive park map.";

    const button =
      document.createElement("button");

    button.className =
      "secondary-button";

    button.textContent =
      "View Park Map";

    button.onclick = () => {

      showScreen("home");

      setTimeout(() => {

        $("aw-live-map")?.scrollIntoView({

          block: "center"

        });

      }, 100);
    };

    mapPlaceholder.append(

      heading,
      note,
      button
    );
  }

  const notice =
    screen.querySelector(".notice p");

  if (notice) {

    notice.textContent =

      "Route-specific survey attributes " +

      "must be entered before personalized " +

      "recommendations can be calculated.";
  }
}

/* Navigation preview */

function renderNavigation() {

  const list =
    $("navigation-guidance");

  list.replaceChildren();

  for (const key of [

    "voice",
    "vibration",
    "led"

  ]) {

    appendRow(

      list,

      key === "led"

        ? "LED"

        : key[0].toUpperCase() +
          key.slice(1),

      state.guidance[key]

        ? "Enabled · Preview only"

        : "Off"
    );
  }
}

/* Guidance settings */

function initializeGuidance() {

  document.querySelectorAll(
    "[data-guidance]"
  ).forEach(input => {

    const key =
      input.dataset.guidance;

    input.checked =
      state.guidance[key];

    input.onchange = () => {

      state.guidance[key] =
        input.checked;

      if (
        key === "voice" &&
        !input.checked
      ) {

        stopSpeech();
      }

      saveState();
    };
  });

  $("guidance-back").onclick = () => {

    showScreen(guidanceBack);
  };

  $("save-guidance").onclick = () => {

    toast(

      saveState()

        ? "Settings saved."

        : "Saved for this session."
    );

    showScreen(guidanceBack);
  };

  $("voice-test").onclick = testVoice;
}

/* Voice test */

function stopSpeech() {

  clearTimeout(speechTimer);

  utterance = null;

  if ("speechSynthesis" in window) {

    speechSynthesis.cancel();
  }
}

function testVoice() {

  const status = $("voice-status");

  if (
    !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window)
  ) {

    status.textContent =
      "Voice test unavailable.";

    return;
  }

  stopSpeech();

  const current =
    new SpeechSynthesisUtterance(

      "Welcome to AllWays. " +

      "Explore Yurim Cultural Park " +

      "at your own pace."
    );

  current.lang = "en-US";

  current.rate = 0.9;

  utterance = current;

  status.textContent =
    "Preparing voice test...";

  current.onstart = () => {

    if (utterance !== current) return;

    status.textContent =
      "Playing voice guidance.";
  };

  current.onend = () => {

    if (utterance !== current) return;

    clearTimeout(speechTimer);

    utterance = null;

    status.textContent =
      "Voice test completed.";
  };

  current.onerror = () => {

    if (utterance !== current) return;

    clearTimeout(speechTimer);

    utterance = null;

    status.textContent =
      "Voice playback unavailable.";
  };

  try {

    speechSynthesis.speak(current);

    speechTimer = setTimeout(() => {

      if (utterance === current) {

        stopSpeech();

        status.textContent =
          "Voice playback could not be confirmed.";
      }

    }, 15000);

  } catch (error) {

    stopSpeech();

    status.textContent =
      "Voice playback unavailable.";
  }
}

/* Menu and navigation events */

function initializeNavigation() {

  document.querySelectorAll("[data-go]")

    .forEach(button => {

      button.onclick = () =>

        showScreen(
          button.dataset.go
        );
    });

  document.querySelectorAll("[data-tab]")

    .forEach(button => {

      button.onclick = () =>

        showScreen(
          button.dataset.tab
        );
    });

  $("menu-button").onclick = () => {

    const menu = $("app-menu");

    if (
      typeof menu.showModal ===
      "function"
    ) {

      menu.showModal();

      $("menu-button").setAttribute(

        "aria-expanded",
        "true"
      );

    } else {

      showScreen("guidance");
    }
  };

  $("menu-close").onclick =
    closeMenu;

  $("app-menu").onclose = () => {

    $("menu-button").setAttribute(

      "aria-expanded",

      "false"
    );
  };

  window.addEventListener(

    "popstate",

    () => showScreen(

      location.hash.slice(1),

      false
    )
  );

  window.addEventListener(

    "hashchange",

    () => {

      const target =
        location.hash.slice(1);

      if (
        SCREENS.includes(target) &&
        target !== currentScreen
      ) {

        showScreen(target, false);
      }
    }
  );
}

/* Wristband preview */

function initializeDevice() {

  $("check-device").onclick = () => {

    $("device-status").textContent =

      "No wristband connected. " +

      "Hardware integration is not yet available.";

    toast("No connected wristband.");
  };
}

/* Direct module loading */

function loadEnvironment() {

  const script =
    document.createElement("script");

  script.src =
    "./environment.js?v=2.1";

  script.onload = () => {

    console.info(
      "Yurim map module loaded."
    );
  };

  script.onerror = () => {

    toast(
      "Park map module could not load."
    );
  };

  document.head.appendChild(script);
}

/* Service worker */

async function registerWorker() {

  if (
    !("serviceWorker" in navigator) ||
    !window.isSecureContext
  ) return;

  try {

    await navigator.serviceWorker.register(

      "./sw.js",

      { updateViaCache: "none" }
    );

  } catch (error) {

    console.warn(error);
  }
}

/* Initialize app */

function initializeApp() {

  loadState();

  initializePark();

  initializeNavigation();

  initializePreferences();

  initializeGuidance();

  initializeDevice();

  renderRecommendation();

  renderNavigation();

  const version = document.querySelector(

    ".menu-about small"
  );

  if (version) {

    version.textContent =
      "AllWays · v1.7";
  }

  const requested =
    location.hash.slice(1);

  const first =

    SCREENS.includes(requested)

      ? requested

      : "home";

  history.replaceState(

    { screen: first },

    "",

    "#" + first
  );

  showScreen(first, false);

  saveState();

  loadEnvironment();

  registerWorker();
}

window.addEventListener(
  "pagehide",
  stopSpeech
);

initializeApp();
