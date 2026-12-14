
"use strict";

/*
  AllWays Phase 1
  Version 1.0
  Mobile-first frontend.

  No real park routing, GPS tracking,
  hardware connection or rental API yet.
*/

const STORAGE_KEY = "allways.phase1.settings.v1";

const SCREEN_IDS = [
  "home",
  "preferences",
  "recommendation",
  "navigation",
  "guidance",
  "wristband"
];

/* Fictional demonstration data only */

const PARKS = {
  demo: {
    name: "AllWays Demo Park",
    isDemo: true,
    places: [
      { id: "main-gate", name: "Main Entrance" },
      { id: "east-gate", name: "East Entrance" },
      { id: "garden", name: "Flower Garden" },
      { id: "pond", name: "Pond" },
      { id: "rest-area", name: "Rest Area" },
      { id: "visitor-center", name: "Visitor Center" }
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

/* Default application state */

function createDefaultState() {
  return {
    parkId: "demo",
    startId: "main-gate",
    destinationId: "garden",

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

/* Local storage */

let storageAvailable = true;

function loadState() {
  const defaults = createDefaultState();

  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return defaults;
    }

    const parsed = JSON.parse(stored);

    if (!parsed || typeof parsed !== "object") {
      return defaults;
    }

    const result = createDefaultState();

    if (Object.hasOwn(PARKS, parsed.parkId)) {
      result.parkId = parsed.parkId;
    }

    const places = PARKS[result.parkId].places;

    if (places.some(place => place.id === parsed.startId)) {
      result.startId = parsed.startId;
    }

    if (places.some(place =>
      place.id === parsed.destinationId
    )) {
      result.destinationId = parsed.destinationId;
    }

    if (parsed.preferences) {
      for (const key of Object.keys(result.preferences)) {
        if (typeof parsed.preferences[key] === "boolean") {
          result.preferences[key] = parsed.preferences[key];
        }
      }
    }

    if (["shortest", "comfort"].includes(parsed.priority)) {
      result.priority = parsed.priority;
    }

    if (parsed.guidance) {
      for (const key of Object.keys(result.guidance)) {
        if (typeof parsed.guidance[key] === "boolean") {
          result.guidance[key] = parsed.guidance[key];
        }
      }
    }

    return result;

  } catch (error) {
    console.warn("Saved settings could not be loaded.", error);
    return defaults;
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state)
    );

    storageAvailable = true;
    return true;

  } catch (error) {
    storageAvailable = false;
    console.warn("Settings could not be saved.", error);
    return false;
  }
}

/* Element helpers */

const $ = id => document.getElementById(id);

let currentScreen = "home";
let previousGuidanceScreen = "home";
let activeTab = "home";
let toastTimer = null;

function showToast(message) {
  const toast = $("toast");

  clearTimeout(toastTimer);

  toast.textContent = message;
  toast.hidden = false;

  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

function persistSettings() {
  if (!saveState()) {
    showToast(
      "Changes are available for this session only."
    );
  }
}

/* Screen navigation */

function getTabForScreen(screen) {
  if (screen === "home") {
    return "home";
  }

  if (screen === "wristband") {
    return "wristband";
  }

  if (
    screen === "preferences" ||
    screen === "recommendation" ||
    screen === "navigation"
  ) {
    return "preferences";
  }

  return activeTab;
}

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

function showScreen(
  screenId,
  {
    updateHistory = true,
    focusHeading = true
  } = {}
) {

  if (!SCREEN_IDS.includes(screenId)) {
    screenId = "home";
  }

  if (
    screenId === "guidance" &&
    currentScreen !== "guidance"
  ) {
    previousGuidanceScreen = currentScreen;
  }

  if (
    currentScreen === "guidance" &&
    screenId !== "guidance"
  ) {
    stopSpeech();
  }

  closeMenu();

  document.querySelectorAll(".screen").forEach(screen => {
    const selected = screen.id === screenId;

    screen.hidden = !selected;
    screen.classList.toggle("active", selected);
  });

  currentScreen = screenId;
  activeTab = getTabForScreen(screenId);

  updateBottomNavigation();

  if (screenId === "recommendation") {
    renderRouteSummary();
  }

  if (screenId === "navigation") {
    renderNavigationGuidance();
  }

  if (screenId === "guidance") {
    renderGuidanceInputs();
  }

  if (updateHistory) {
    const hash = "#" + screenId;

    if (location.hash !== hash) {
      history.pushState(
        { screen: screenId },
        "",
        hash
      );
    }
  }

  window.scrollTo(0, 0);

  if (focusHeading) {
    const heading = $(screenId).querySelector("h1");

    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }
}

function updateBottomNavigation() {
  document.querySelectorAll("[data-tab]").forEach(button => {
    const selected = button.dataset.tab === activeTab;

    button.classList.toggle("active", selected);

    if (selected) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });
}

function syncScreenWithLocation() {
  const requested = location.hash.slice(1);

  showScreen(
    SCREEN_IDS.includes(requested) ? requested : "home",
    { updateHistory: false }
  );
}

function registerNavigationEvents() {
  document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
      showScreen(button.dataset.go);
    });
  });

  document.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", () => {
      showScreen(button.dataset.tab);
    });
  });

  window.addEventListener("popstate", syncScreenWithLocation);
  window.addEventListener("hashchange", () => {
    const requested = location.hash.slice(1);

    if (
      SCREEN_IDS.includes(requested) &&
      requested !== currentScreen
    ) {
      syncScreenWithLocation();
    }
  });

  $("menu-button").addEventListener("click", () => {
    const menu = $("app-menu");

    if (typeof menu.showModal === "function") {
      menu.showModal();

      $("menu-button").setAttribute(
        "aria-expanded",
        "true"
      );
    } else {
      showScreen("guidance");
    }
  });

  $("menu-close").addEventListener("click", closeMenu);

  $("app-menu").addEventListener("close", () => {
    $("menu-button").setAttribute(
      "aria-expanded",
      "false"
    );
  });

  $("guidance-back").addEventListener("click", () => {
    showScreen(previousGuidanceScreen);
  });
}

/* Park and destination selection */

function getPark() {
  return PARKS[state.parkId] || PARKS.demo;
}

function getPlaceName(id) {
  const place = getPark().places.find(
    item => item.id === id
  );

  return place ? place.name : "Not selected";
}

function populatePlaceSelect(
  selectElement,
  selectedId
) {

  selectElement.replaceChildren();

  getPark().places.forEach(place => {
    const option = document.createElement("option");

    option.value = place.id;
    option.textContent = place.name;

    if (place.id === selectedId) {
      option.selected = true;
    }

    selectElement.appendChild(option);
  });
}

function renderParkSelection() {
  $("park-select").value = state.parkId;

  populatePlaceSelect(
    $("start-select"),
    state.startId
  );

  populatePlaceSelect(
    $("destination-select"),
    state.destinationId
  );
}

function validateJourney() {
  if (state.startId === state.destinationId) {
    return {
      valid: false,
      message:
        "Please choose a destination different from your starting point."
    };
  }

  const places = getPark().places;

  const hasStart = places.some(
    place => place.id === state.startId
  );

  const hasDestination = places.some(
    place => place.id === state.destinationId
  );

  if (!hasStart || !hasDestination) {
    return {
      valid: false,
      message:
        "Please select a starting point and destination."
    };
  }

  return { valid: true };
}

function clearHomeError() {
  $("home-error").hidden = true;
  $("home-error").textContent = "";
}

function showHomeError(message) {
  $("home-error").textContent = message;
  $("home-error").hidden = false;
}

function registerParkEvents() {
  $("park-select").addEventListener("change", event => {
    const selectedPark = event.target.value;

    if (!Object.hasOwn(PARKS, selectedPark)) {
      return;
    }

    state.parkId = selectedPark;
    state.startId = getPark().places[0].id;
    state.destinationId = getPark().places[1].id;

    renderParkSelection();
    clearHomeError();
    persistSettings();
  });

  $("start-select").addEventListener("change", event => {
    state.startId = event.target.value;
    clearHomeError();
    persistSettings();
  });

  $("destination-select").addEventListener(
    "change",
    event => {
      state.destinationId = event.target.value;
      clearHomeError();
      persistSettings();
    }
  );

  $("plan-button").addEventListener("click", () => {
    const validation = validateJourney();

    if (!validation.valid) {
      showHomeError(validation.message);
      return;
    }

    persistSettings();
    showScreen("preferences");
  });
}

/* Route preferences */

function renderPreferenceInputs() {
  document.querySelectorAll("[data-pref]").forEach(input => {
    input.checked = Boolean(
      state.preferences[input.dataset.pref]
    );
  });

  document.querySelectorAll(
    'input[name="priority"]'
  ).forEach(input => {
    input.checked = input.value === state.priority;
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
  document.querySelectorAll("[data-pref]").forEach(input => {
    input.addEventListener("change", () => {
      const key = input.dataset.pref;

      if (!Object.hasOwn(state.preferences, key)) {
        return;
      }

      state.preferences[key] = input.checked;
      persistSettings();
    });
  });

  document.querySelectorAll(
    'input[name="priority"]'
  ).forEach(input => {
    input.addEventListener("change", () => {
      if (input.checked) {
        state.priority = input.value;
        persistSettings();
      }
    });
  });

  $("find-button").addEventListener("click", () => {
    const validation = validateJourney();

    if (!validation.valid) {
      showScreen("home");
      showHomeError(validation.message);
      return;
    }

    persistSettings();

    /*
      Phase 1: Save and display preferences only.

      Phase 3 will replace this preview transition
      with verified graph-based route calculation.
    */

    showScreen("recommendation");
  });
}

/* Route summary */

function appendSummaryRow(
  container,
  label,
  status
) {

  const row = document.createElement("div");
  row.className = "summary-row";

  const title = document.createElement("span");
  title.textContent = label;

  const detail = document.createElement("small");
  detail.textContent = status;

  row.append(title, detail);
  container.appendChild(row);
}

function renderRouteSummary() {
  $("route-start").textContent = getPlaceName(
    state.startId
  );

  $("route-destination").textContent = getPlaceName(
    state.destinationId
  );

  const container = $("preference-summary");
  container.replaceChildren();

  const selected = PREFERENCE_DEFINITIONS.filter(
    preference => state.preferences[preference.key]
  );

  if (selected.length === 0) {
    appendSummaryRow(
      container,
      "No additional conditions",
      "Optional"
    );
  }

  selected.forEach(preference => {
    appendSummaryRow(
      container,
      preference.label,
      preference.type + " · Unverified"
    );
  });

  appendSummaryRow(
    container,
    "Route priority",
    state.priority === "shortest"
      ? "Shortest Distance"
      : "More Comfortable"
  );
}

/* Guidance settings */

function renderGuidanceInputs() {
  document.querySelectorAll(
    "[data-guidance]"
  ).forEach(input => {
    input.checked = Boolean(
      state.guidance[input.dataset.guidance]
    );
  });
}

function registerGuidanceEvents() {
  document.querySelectorAll(
    "[data-guidance]"
  ).forEach(input => {
    input.addEventListener("change", () => {
      const key = input.dataset.guidance;

      if (!Object.hasOwn(state.guidance, key)) {
        return;
      }

      state.guidance[key] = input.checked;

      persistSettings();

      if (key === "voice" && !input.checked) {
        stopSpeech();
      }
    });
  });

  $("save-guidance").addEventListener("click", () => {
    const saved = saveState();

    showToast(
      saved
        ? "Guidance settings saved."
        : "Settings saved for this session only."
    );

    showScreen(previousGuidanceScreen);
  });

  $("voice-test").addEventListener("click", testVoice);

  if (
    !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window)
  ) {
    $("voice-test").disabled = true;

    $("voice-status").textContent =
      "Voice testing is not supported by this browser.";
  }
}

/* Voice guidance preview */

let currentUtterance = null;
let speechTimeout = null;

function stopSpeech() {
  clearTimeout(speechTimeout);

  currentUtterance = null;

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  const button = $("voice-test");

  if (button) {
    button.removeAttribute("aria-busy");
  }
}

function testVoice() {
  const status = $("voice-status");
  const button = $("voice-test");

  if (
    !("speechSynthesis" in window) ||
    !("SpeechSynthesisUtterance" in window)
  ) {
    status.textContent =
      "Voice testing is unavailable on this device.";
    return;
  }

  stopSpeech();

  try {
    const utterance = new SpeechSynthesisUtterance(
      "Welcome to AllWays. " +
      "This is a sample guidance message. " +
      "Find a route that works for you."
    );

    utterance.lang = "en-US";
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    const voices = window.speechSynthesis.getVoices();

    const englishVoice = voices.find(
      voice => voice.lang === "en-US"
    );

    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    currentUtterance = utterance;

    button.setAttribute("aria-busy", "true");

    status.textContent =
      "Preparing voice test...";

    utterance.onstart = () => {
      if (currentUtterance !== utterance) return;

      status.textContent =
        "Playing sample voice guidance.";
    };

    utterance.onend = () => {
      if (currentUtterance !== utterance) return;

      clearTimeout(speechTimeout);

      status.textContent =
        "Voice test completed.";

      button.removeAttribute("aria-busy");
      currentUtterance = null;
    };

    utterance.onerror = () => {
      if (currentUtterance !== utterance) return;

      clearTimeout(speechTimeout);

      status.textContent =
        "Voice test could not play. Check your device audio settings.";

      button.removeAttribute("aria-busy");
      currentUtterance = null;
    };

    window.speechSynthesis.speak(utterance);

    speechTimeout = setTimeout(() => {
      if (currentUtterance !== utterance) return;

      stopSpeech();

      status.textContent =
        "Voice playback could not be confirmed. Please try again.";
    }, 15000);

  } catch (error) {
    stopSpeech();

    status.textContent =
      "Voice playback is not available.";

    console.warn("Speech error:", error);
  }
}

/* Navigation screen preview */

function appendStatusRow(
  container,
  name,
  status
) {

  const row = document.createElement("div");
  row.className = "status-row";

  const label = document.createElement("span");
  label.textContent = name;

  const value = document.createElement("span");
  value.textContent = status;

  row.append(label, value);
  container.appendChild(row);
}

function renderNavigationGuidance() {
  const container = $("navigation-guidance");
  container.replaceChildren();

  appendStatusRow(
    container,
    "Voice",
    state.guidance.voice
      ? "Enabled · Navigation inactive"
      : "Off"
  );

  appendStatusRow(
    container,
    "Vibration",
    state.guidance.vibration
      ? "Enabled · No device"
      : "Off"
  );

  appendStatusRow(
    container,
    "LED",
    state.guidance.led
      ? "Enabled · No device"
      : "Off"
  );
}

/* Wristband status */

function registerDeviceEvents() {
  $("check-device").addEventListener("click", () => {

    /*
      No physical device adapter has been implemented.
      Do not fabricate a device ID or battery level.
    */

    $("device-status").textContent =
      "No wristband is connected. " +
      "Hardware connection is not available in Phase 1.";

    showToast("No connected wristband.");
  });
}

/* Progressive Web App */

async function registerServiceWorker() {
  if (
    !("serviceWorker" in navigator) ||
    !window.isSecureContext
  ) {
    return;
  }

  try {
    await navigator.serviceWorker.register("./sw.js");

    console.info("AllWays service worker registered.");

  } catch (error) {
    console.warn(
      "Offline support could not be enabled.",
      error
    );
  }
}

/* Initialization */

function initializeApp() {
  renderParkSelection();
  renderPreferenceInputs();
  renderGuidanceInputs();
  renderRouteSummary();
  renderNavigationGuidance();

  registerNavigationEvents();
  registerParkEvents();
  registerPreferenceEvents();
  registerGuidanceEvents();
  registerDeviceEvents();

  const initialScreen = location.hash.slice(1);

  const firstScreen = SCREEN_IDS.includes(initialScreen)
    ? initialScreen
    : "home";

  history.replaceState(
    { screen: firstScreen },
    "",
    "#" + firstScreen
  );

  showScreen(firstScreen, {
    updateHistory: false,
    focusHeading: false
  });

  if (!saveState()) {
    showToast(
      "Browser storage is unavailable. " +
      "Settings will not survive a refresh."
    );
  }

  registerServiceWorker();

  console.info("AllWays Phase 1 initialized.");
}

window.addEventListener("pagehide", stopSpeech);

initializeApp();
