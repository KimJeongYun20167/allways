
"use strict";

/*
 * AllWays v1.3
 * Main application
 */

const STORAGE_KEY =
  "allways.phase1.settings.v1";

const SCREEN_IDS = [
  "home",
  "preferences",
  "recommendation",
  "navigation",
  "guidance",
  "wristband"
];

const PARKS = {

  eungubi: {

    name: "Eungubi Park",

    isDemo: false,

    places: [

      {
        id: "unselected",
        name: "Pending path survey"
      }

    ]
  },

  demo: {

    name: "AllWays Demo Park",

    isDemo: true,

    places: [

      {
        id: "main-gate",
        name: "Main Entrance"
      },

      {
        id: "east-gate",
        name: "East Entrance"
      },

      {
        id: "garden",
        name: "Flower Garden"
      },

      {
        id: "pond",
        name: "Pond"
      },

      {
        id: "rest-area",
        name: "Rest Area"
      },

      {
        id: "visitor-center",
        name: "Visitor Center"
      }
    ]
  }
};

const PREFERENCE_DEFINITIONS = [

  {
    key: "lowSlope",
    label: "Low Slope Route",
    type: "Preference"
  },

  {
    key: "noStairs",
    label: "No Stairs",
    type: "Required"
  },

  {
    key: "shade",
    label: "Shade Route",
    type: "Preference"
  },

  {
    key: "restStops",
    label: "Include Rest Stops",
    type: "Preference"
  },

  {
    key: "widerPaths",
    label: "Wider Paths",
    type: "Preference"
  },

  {
    key: "avoidUneven",
    label: "Avoid Uneven Surfaces",
    type: "Required"
  }
];

const $ =
  id => document.getElementById(id);

function createDefaultState() {

  return {

    parkId: "eungubi",

    startId: "unselected",

    destinationId: "unselected",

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
}

function loadState() {

  const defaults =
    createDefaultState();

  try {

    const raw =
      localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return defaults;
    }

    const stored = JSON.parse(raw);

    if (
      !stored ||
      typeof stored !== "object"
    ) {
      return defaults;
    }

    if (
      Object.prototype.hasOwnProperty.call(
        PARKS,
        stored.parkId
      )
    ) {

      defaults.parkId =
        stored.parkId;
    }

    const places =
      PARKS[defaults.parkId].places;

    defaults.startId =
      places.some(
        p => p.id === stored.startId
      )
        ? stored.startId
        : places[0].id;

    defaults.destinationId =
      places.some(
        p => p.id === stored.destinationId
      )
        ? stored.destinationId
        : places[1]?.id || places[0].id;

    for (const key of Object.keys(
      defaults.preferences
    )) {

      if (
        typeof stored.preferences?.[key]
          === "boolean"
      ) {

        defaults.preferences[key] =
          stored.preferences[key];
      }
    }

    for (const key of Object.keys(
      defaults.guidance
    )) {

      if (
        typeof stored.guidance?.[key]
          === "boolean"
      ) {

        defaults.guidance[key] =
          stored.guidance[key];
      }
    }

    if (
      ["shortest", "comfort"].includes(
        stored.priority
      )
    ) {

      defaults.priority =
        stored.priority;
    }

    return defaults;

  } catch (error) {

    console.warn(
      "Could not load settings.",
      error
    );

    return defaults;
  }
}

let state = loadState();

let currentScreen = "home";
let previousGuidanceScreen = "home";
let activeTab = "home";

let toastTimer = null;
let currentUtterance = null;
let speechTimer = null;

/* Settings storage */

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

function showToast(message) {

  clearTimeout(toastTimer);

  $("toast").textContent =
    message;

  $("toast").hidden = false;

  toastTimer = setTimeout(() => {

    $("toast").hidden = true;

  }, 3500);
}

function persistSettings() {

  if (!saveState()) {

    showToast(
      "Changes are available " +
      "for this session only."
    );
  }
}

/* Menu */

function closeMenu() {

  const menu = $("app-menu");

  if (menu.open) {
    menu.close();
  }

  $("menu-button").setAttribute(
    "aria-expanded",
    "false"
  );
}

/* Screen navigation */

function getTab(screen) {

  if (screen === "home") {
    return "home";
  }

  if (screen === "wristband") {
    return "wristband";
  }

  if (
    [
      "preferences",
      "recommendation",
      "navigation"
    ].includes(screen)
  ) {
    return "preferences";
  }

  return activeTab;
}

function showScreen(
  id,
  updateHistory = true,
  focusHeading = true
) {

  if (!SCREEN_IDS.includes(id)) {

    id = "home";
  }

  if (
    id === "guidance" &&
    currentScreen !== "guidance"
  ) {

    previousGuidanceScreen =
      currentScreen;
  }

  if (
    currentScreen === "guidance" &&
    id !== "guidance"
  ) {

    stopSpeech();
  }

  closeMenu();

  document
    .querySelectorAll(".screen")
    .forEach(screen => {

      const selected =
        screen.id === id;

      screen.hidden = !selected;

      screen.classList.toggle(
        "active",
        selected
      );
    });

  currentScreen = id;
  activeTab = getTab(id);

  document
    .querySelectorAll("[data-tab]")
    .forEach(button => {

      const selected =
        button.dataset.tab === activeTab;

      button.classList.toggle(
        "active",
        selected
      );

      if (selected) {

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

    renderRouteSummary();
  }

  if (id === "navigation") {

    renderNavigationGuidance();
  }

  if (id === "guidance") {

    renderGuidanceInputs();
  }

  if (id === "home") {

    updateParkInterface();
  }

  if (
    updateHistory &&
    location.hash !== "#" + id
  ) {

    history.pushState(
      { screen: id },
      "",
      "#" + id
    );
  }

  window.scrollTo(0, 0);

  if (focusHeading) {

    const heading =
      $(id).querySelector("h1");

    if (heading) {

      heading.setAttribute(
        "tabindex",
        "-1"
      );

      heading.focus({
        preventScroll: true
      });
    }
  }
}

function registerNavigation() {

  document
    .querySelectorAll("[data-go]")
    .forEach(button => {

      button.addEventListener(
        "click",
        () => showScreen(
          button.dataset.go
        )
      );
    });

  document
    .querySelectorAll("[data-tab]")
    .forEach(button => {

      button.addEventListener(
        "click",
        () => showScreen(
          button.dataset.tab
        )
      );
    });

  function syncLocation() {

    const id =
      location.hash.slice(1);

    if (id !== currentScreen) {

      showScreen(id, false);
    }
  }

  window.addEventListener(
    "popstate",
    syncLocation
  );

  window.addEventListener(
    "hashchange",
    syncLocation
  );

  $("menu-button").addEventListener(
    "click",
    () => {

      const menu = $("app-menu");

      if (
        typeof menu.showModal === "function"
      ) {

        menu.showModal();

        $("menu-button").setAttribute(
          "aria-expanded",
          "true"
        );

      } else {

        showScreen("guidance");
      }
    }
  );

  $("menu-close").addEventListener(
    "click",
    closeMenu
  );

  $("app-menu").addEventListener(
    "close",
    () => {

      $("menu-button").setAttribute(
        "aria-expanded",
        "false"
      );
    }
  );

  $("guidance-back").addEventListener(
    "click",
    () => showScreen(
      previousGuidanceScreen
    )
  );
}

/* Park selection */

function getPark() {

  return PARKS[state.parkId] ||
    PARKS.eungubi;
}

function getPlaceName(id) {

  return getPark().places.find(
    p => p.id === id
  )?.name || "Not selected";
}

function populatePlaces(element, selected) {

  element.replaceChildren();

  getPark().places.forEach(place => {

    const option =
      document.createElement("option");

    option.value = place.id;
    option.textContent = place.name;

    option.selected =
      place.id === selected;

    element.appendChild(option);
  });
}

function renderParkSelection() {

  const select = $("park-select");

  select.replaceChildren();

  Object.entries(PARKS).forEach(
    ([id, park]) => {

      const option =
        document.createElement("option");

      option.value = id;
      option.textContent = park.name;

      select.appendChild(option);
    }
  );

  select.value = state.parkId;

  populatePlaces(
    $("start-select"),
    state.startId
  );

  populatePlaces(
    $("destination-select"),
    state.destinationId
  );

  updateParkInterface();
}

function updateParkInterface() {

  const realPark =
    state.parkId === "eungubi";

  $("start-select").disabled = realPark;

  $("destination-select").disabled =
    realPark;

  const home = $("home");

  const badge =
    home.querySelector(
      ".section-heading .small-label"
    );

  if (badge) {

    badge.textContent =
      realPark ? "Pilot park" : "Demo park";
  }

  const notice =
    home.querySelector(".notice p");

  if (notice) {

    notice.textContent = realPark

      ? "Public environmental estimates " +
        "are available for Eungubi Park. " +
        "Walking paths and destinations " +
        "require further verification."

      : "You are using a fictional " +
        "demonstration park.";
  }

  const environment =
    $("environment-section");

  if (environment) {

    /*
      Environmental data always belongs
      to Eungubi Park, never the demo park.
    */

    if (
      !realPark &&
      !environment.hidden
    ) {

      const stop =
        $("env-gps-stop");

      if (stop && !stop.hidden) {

        stop.click();
      }
    }

    environment.hidden =
      !realPark;
  }

  const planButton =
    $("plan-button");

  planButton.textContent = realPark

    ? "Route Preferences"

    : "Route Preferences";
}

function validateJourney() {

  if (!getPark().isDemo) {

    return {

      valid: false,

      message:
        "Real walking routes are not " +
        "available until the park's " +
        "path network is surveyed."
    };
  }

  if (
    state.startId === state.destinationId
  ) {

    return {

      valid: false,

      message:
        "Choose a destination different " +
        "from your starting point."
    };
  }

  const places =
    getPark().places;

  if (
    !places.some(
      p => p.id === state.startId
    ) ||
    !places.some(
      p => p.id === state.destinationId
    )
  ) {

    return {

      valid: false,

      message:
        "Choose a starting point " +
        "and destination."
    };
  }

  return {
    valid: true
  };
}

function clearHomeError() {

  $("home-error").hidden = true;

  $("home-error").textContent = "";
}

function showHomeError(message) {

  $("home-error").hidden = false;

  $("home-error").textContent =
    message;
}

function registerParkEvents() {

  $("park-select").addEventListener(
    "change",
    event => {

      const id = event.target.value;

      if (
        !Object.prototype.hasOwnProperty.call(
          PARKS,
          id
        )
      ) {

        return;
      }

      state.parkId = id;

      state.startId =
        getPark().places[0].id;

      state.destinationId =
        getPark().places[1]?.id ||
        getPark().places[0].id;

      renderParkSelection();

      clearHomeError();

      persistSettings();
    }
  );

  $("start-select").addEventListener(
    "change",
    event => {

      state.startId =
        event.target.value;

      clearHomeError();

      persistSettings();
    }
  );

  $("destination-select").addEventListener(
    "change",
    event => {

      state.destinationId =
        event.target.value;

      clearHomeError();

      persistSettings();
    }
  );

  $("plan-button").addEventListener(
    "click",
    () => {

      if (getPark().isDemo) {

        const result =
          validateJourney();

        if (!result.valid) {

          showHomeError(
            result.message
          );

          return;
        }
      }

      persistSettings();

      showScreen("preferences");
    }
  );
}

/* Route preferences */

function renderPreferenceInputs() {

  document
    .querySelectorAll("[data-pref]")
    .forEach(input => {

      input.checked =
        Boolean(
          state.preferences[
            input.dataset.pref
          ]
        );
    });

  document
    .querySelectorAll(
      'input[name="priority"]'
    )
    .forEach(input => {

      input.checked =
        input.value === state.priority;
    });

  if (
    state.preferences.restStops ||
    state.preferences.widerPaths ||
    state.preferences.avoidUneven
  ) {

    $("more-options").open = true;
  }
}

function registerPreferenceEvents() {

  document
    .querySelectorAll("[data-pref]")
    .forEach(input => {

      input.addEventListener(
        "change",
        () => {

          state.preferences[
            input.dataset.pref
          ] = input.checked;

          persistSettings();
        }
      );
    });

  document
    .querySelectorAll(
      'input[name="priority"]'
    )
    .forEach(input => {

      input.addEventListener(
        "change",
        () => {

          if (input.checked) {

            state.priority =
              input.value;

            persistSettings();
          }
        }
      );
    });

  $("find-button").addEventListener(
    "click",
    () => {

      if (getPark().isDemo) {

        const validation =
          validateJourney();

        if (!validation.valid) {

          showScreen("home");

          showHomeError(
            validation.message
          );

          return;
        }
      }

      persistSettings();

      showScreen("recommendation");
    }
  );
}

/* Route summary */

function appendSummaryRow(
  container,
  label,
  status
) {

  const row =
    document.createElement("div");

  row.className = "summary-row";

  const title =
    document.createElement("span");

  title.textContent = label;

  const detail =
    document.createElement("small");

  detail.textContent = status;

  row.append(title, detail);

  container.appendChild(row);
}

function renderRouteSummary() {

  $("route-start").textContent =
    getPlaceName(state.startId);

  $("route-destination").textContent =
    getPlaceName(state.destinationId);

  const container =
    $("preference-summary");

  container.replaceChildren();

  const selected =
    PREFERENCE_DEFINITIONS.filter(
      pref =>
        state.preferences[pref.key]
    );

  appendSummaryRow(
    container,
    "Park",
    getPark().name
  );

  if (!selected.length) {

    appendSummaryRow(
      container,
      "No additional conditions",
      "Optional"
    );
  }

  selected.forEach(pref => {

    appendSummaryRow(
      container,
      pref.label,
      pref.type + " · Unverified"
    );
  });

  appendSummaryRow(
    container,
    "Route priority",

    state.priority === "shortest"

      ? "Shortest Distance"

      : "More Comfortable"
  );

  const notice =
    $("recommendation")
      .querySelector(".notice p");

  if (notice) {

    notice.textContent =
      "No verified route has been " +
      "calculated. Park-level DEM and " +
      "vegetation estimates do not " +
      "verify walking-path accessibility.";
  }
}

/* Guidance settings */

function renderGuidanceInputs() {

  document
    .querySelectorAll("[data-guidance]")
    .forEach(input => {

      input.checked =
        Boolean(
          state.guidance[
            input.dataset.guidance
          ]
        );
    });
}

function registerGuidanceEvents() {

  document
    .querySelectorAll("[data-guidance]")
    .forEach(input => {

      input.addEventListener(
        "change",
        () => {

          const key =
            input.dataset.guidance;

          state.guidance[key] =
            input.checked;

          persistSettings();

          if (
            key === "voice" &&
            !input.checked
          ) {

            stopSpeech();
          }
        }
      );
    });

  $("save-guidance").addEventListener(
    "click",
    () => {

      const saved =
        saveState();

      showToast(

        saved

          ? "Guidance settings saved."

          : "Settings saved for " +
            "this session only."
      );

      showScreen(
        previousGuidanceScreen
      );
    }
  );

  $("voice-test").addEventListener(
    "click",
    testVoice
  );

  if (
    !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window)
  ) {

    $("voice-test").disabled = true;

    $("voice-status").textContent =
      "Voice testing is not supported.";
  }
}

/* Speech synthesis */

function stopSpeech() {

  clearTimeout(speechTimer);

  currentUtterance = null;

  if ("speechSynthesis" in window) {

    window.speechSynthesis.cancel();
  }

  $("voice-test")?.removeAttribute(
    "aria-busy"
  );
}

function testVoice() {

  if (
    !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window)
  ) {

    return;
  }

  stopSpeech();

  const status =
    $("voice-status");

  const button =
    $("voice-test");

  try {

    const utterance =
      new SpeechSynthesisUtterance(

        "Welcome to AllWays. " +
        "This is a sample guidance message. " +
        "Find a route that works for you."

      );

    utterance.lang = "en-US";
    utterance.rate = 0.9;
    utterance.pitch = 1;

    const voice =
      speechSynthesis.getVoices().find(
        v => v.lang === "en-US"
      );

    if (voice) {

      utterance.voice = voice;
    }

    currentUtterance =
      utterance;

    button.setAttribute(
      "aria-busy",
      "true"
    );

    status.textContent =
      "Preparing voice test...";

    utterance.onstart = () => {

      if (
        currentUtterance !== utterance
      ) {
        return;
      }

      status.textContent =
        "Playing sample voice guidance.";
    };

    utterance.onend = () => {

      if (
        currentUtterance !== utterance
      ) {
        return;
      }

      clearTimeout(speechTimer);

      currentUtterance = null;

      status.textContent =
        "Voice test completed.";

      button.removeAttribute(
        "aria-busy"
      );
    };

    utterance.onerror = () => {

      if (
        currentUtterance !== utterance
      ) {
        return;
      }

      stopSpeech();

      status.textContent =
        "Voice playback is unavailable.";
    };

    speechSynthesis.speak(utterance);

    speechTimer = setTimeout(() => {

      if (
        currentUtterance === utterance
      ) {

        stopSpeech();

        status.textContent =
          "Voice playback could not " +
          "be confirmed.";
      }

    }, 15000);

  } catch (error) {

    stopSpeech();

    status.textContent =
      "Voice test could not be started.";
  }
}

/* Navigation preview */

function appendStatus(
  container,
  label,
  value
) {

  const row =
    document.createElement("div");

  row.className = "status-row";

  const title =
    document.createElement("span");

  title.textContent = label;

  const detail =
    document.createElement("span");

  detail.textContent = value;

  row.append(title, detail);

  container.appendChild(row);
}

function renderNavigationGuidance() {

  const container =
    $("navigation-guidance");

  container.replaceChildren();

  appendStatus(
    container,
    "Voice",

    state.guidance.voice

      ? "Enabled · Navigation inactive"

      : "Off"
  );

  appendStatus(
    container,
    "Vibration",

    state.guidance.vibration

      ? "Enabled · No device"

      : "Off"
  );

  appendStatus(
    container,
    "LED",

    state.guidance.led

      ? "Enabled · No device"

      : "Off"
  );
}

/* Wristband */

function registerDeviceEvents() {

  $("check-device").addEventListener(
    "click",
    () => {

      $("device-status").textContent =
        "No wristband is connected. " +
        "Hardware connection is not " +
        "available in this version.";

      showToast(
        "No connected wristband."
      );
    }
  );
}

/* Environment module loading */

function loadEnvironmentModule() {

  const script =
    document.createElement("script");

  script.src = "./environment.js";

  script.onload = () => {

    updateParkInterface();
  };

  script.onerror = () => {

    showToast(
      "Environmental module unavailable."
    );
  };

  document.head.appendChild(script);
}

/* PWA */

async function registerServiceWorker() {

  if (
    !("serviceWorker" in navigator) ||
    !window.isSecureContext
  ) {
    return;
  }

  try {

    await navigator.serviceWorker.register(
      "./sw.js"
    );

  } catch (error) {

    console.warn(
      "Offline support unavailable.",
      error
    );
  }
}

/* Initialization */

function initializeApp() {

  renderParkSelection();
  renderPreferenceInputs();
  renderGuidanceInputs();

  registerNavigation();
  registerParkEvents();
  registerPreferenceEvents();
  registerGuidanceEvents();
  registerDeviceEvents();

  renderRouteSummary();
  renderNavigationGuidance();

  const requested =
    location.hash.slice(1);

  const firstScreen =
    SCREEN_IDS.includes(requested)

      ? requested

      : "home";

  history.replaceState(
    { screen: firstScreen },
    "",
    "#" + firstScreen
  );

  showScreen(
    firstScreen,
    false,
    false
  );

  const version =
    document.querySelector(
      ".menu-about small"
    );

  if (version) {

    version.textContent =
      "AllWays · v1.3";
  }

  if (!saveState()) {

    showToast(
      "Browser storage is unavailable."
    );
  }

  loadEnvironmentModule();

  registerServiceWorker();

  console.info(
    "AllWays v1.3 initialized."
  );
}

window.addEventListener(
  "pagehide",
  stopSpeech
);

initializeApp();
