import { buildings, commonLevels, tourRoutes } from "./buildings.js";
import { floorEye, podium } from "./location.js";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/cormorant-garamond/latin-400.css";
import "./style.css";
import {
  createIcons,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Map,
  AudioLines,
  Maximize,
  Sun,
  Sunset,
  Moon,
  X,
  Menu,
  Play,
  Pause,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  RotateCcw,
  Move3d,
  Footprints,
  Layers,
  Navigation,
  LocateFixed,
} from "lucide";
const icons = () =>
  createIcons({
    icons: {
      ArrowUpRight,
      ArrowRight,
      ArrowLeft,
      Map,
      AudioLines,
      Maximize,
      Sun,
      Sunset,
      Moon,
      X,
      Menu,
      Play,
      Pause,
      ChevronDown,
      ChevronUp,
      Plus,
      Minus,
      RotateCcw,
      Move3d,
      Footprints,
      Layers,
      Navigation,
      LocateFixed,
    },
    attrs: { "stroke-width": 1.55 },
  });
const $ = (s) => document.querySelector(s);
const main = $("main"),
  media = $("#media"),
  dialog = $("dialog"),
  range = $("input[type=range]");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let previous = "home",
  mode = "home",
  floor = 24,
  room = 0,
  revision = 0,
  world,
  city,
  loading,
  atlas,
  notice,
  audio;
const rooms = [
  "Living room",
  "Primary suite",
  "Kitchen & dining",
  "Sea terrace",
];
const sharedSpaces = {
  lobby: "Ground · Entrance",
  garden: "15 · Sky garden",
  pool: "Roof · Infinity pool",
};
let walkStop, walkOrigin;
const floors = Array.from({ length: 30 }, (_, i) => 30 - i).filter(
  (x) => x !== 15,
);
const icon = (n) => '<i data-lucide="' + n + '"></i>';
const circle = (go, i, label) =>
  '<button class="circle ghost" aria-label="' +
  label +
  '" title="' +
  label +
  '" data-go="' +
  go +
  '">' +
  icon(i) +
  "</button>";
const cta = (go, label) =>
  '<button class="primary" data-go="' +
  go +
  '">' +
  label +
  icon("arrow-right") +
  "</button>";
const back = (go, label) =>
  '<button data-go="' +
  go +
  '" class="back ghost">' +
  icon("arrow-left") +
  label +
  "</button>";
const title = (over, name) =>
  '<div class="over">' + over + "</div><h1>" + name + "</h1>";
function toast(s) {
  clearTimeout(notice);
  $("#status").textContent = s;
  notice = setTimeout(() => ($("#status").textContent = ""), 3200);
}
let live = true;
function setTime(minutes) {
  const mins = Number(minutes);
  range.value = mins;
  const text =
    (Math.floor(mins / 60) % 12 || 12) +
    ":" +
    String(mins % 60).padStart(2, "0") +
    (mins >= 720 ? " PM" : " AM");
  $("#clock").textContent = text;
  $("#clock").title = live ? "Local time" : "Return to local time";
  range.setAttribute("aria-valuetext", text);
  // Blend the existing night, golden-hour and daylight environments.
  const keys = [
    [0, 100],
    [300, 100],
    [390, 60],
    [540, 14],
    [720, 0],
    [900, 8],
    [1050, 36],
    [1110, 60],
    [1200, 94],
    [1320, 100],
    [1440, 100],
  ];
  const i = keys.findIndex(([m]) => m > mins);
  const [from, a] = keys[i - 1],
    [to, b] = keys[i];
  world?.light(a + ((b - a) * (mins - from)) / (to - from), mins < 720);
}
function syncTime() {
  if (!live) return;
  const now = new Date();
  setTime(now.getHours() * 60 + now.getMinutes());
}
function previewTime(minutes) {
  live = false;
  setTime(minutes);
}
range.oninput = () => previewTime(range.value);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncTime();
});
function tickClock() {
  syncTime();
  setTimeout(tickClock, 60000 - (Date.now() % 60000));
}

let featured = buildings[0],
  slideTimer,
  paused = reduced.matches;
let guide, chapterTimer;
function sequenceControls(kind, stopped, label) {
  return (
    '<div class="sequence">' +
    circle(kind + "-prev", "arrow-left", "Previous " + label) +
    circle(
      kind + "-toggle",
      stopped ? "play" : "pause",
      (stopped ? "Play " : "Pause ") + label,
    ) +
    circle(kind + "-next", "arrow-right", "Next " + label) +
    "</div>"
  );
}
function scheduleSlide() {
  clearTimeout(slideTimer);
  if (paused || mode !== "home") return;
  slideTimer = setTimeout(() => {
    if (
      document.hidden ||
      dialog.open ||
      document.body.classList.contains("menuOpen") ||
      $(
        ".ctas:hover, .ctas:focus-within, nav [data-go=tower]:hover, nav [data-go=tower]:focus-visible",
      )
    )
      return scheduleSlide();
    slide(1);
  }, 3000);
}
function slide(step) {
  clearTimeout(slideTimer);
  const next =
    buildings[
      (buildings.indexOf(featured) + step + buildings.length) % buildings.length
    ];
  const update = () => {
    if (mode !== "home") return;
    featured = next;
    renderIntro();
    icons();
    if (world) {
      world.start(
        "home",
        floor,
        null,
        rooms,
        featured === buildings[0] ? undefined : featured,
      );
      scheduleSlide();
    }
  };
  if (!world || reduced.matches || !document.startViewTransition)
    return update();
  document.startViewTransition(update);
}
function renderIntro() {
  const b = featured;
  const focus = document.activeElement?.dataset.go;
  const content =
    '<article class="intro">' +
    title(
      "Worli, Mumbai · " +
        String(buildings.indexOf(b) + 1).padStart(2, "0") +
        " / " +
        buildings.length,
      b.name,
    ) +
    "<p>" +
    b.type +
    " · " +
    b.levels +
    ' floors</p><div class="ctas">' +
    cta("explore", "Explore " + b.name) +
    '<button class="play" data-go="film"><span class="circle ghost">' +
    icon("play") +
    "</span>Watch tour</button></div>" +
    sequenceControls("slide", paused, "building") +
    "</article>";
  if ($(".intro")) $(".intro").outerHTML = content;
  else main.innerHTML = content;
  if (focus?.startsWith("slide-"))
    main.querySelector('[data-go="' + focus + '"]')?.focus();
}
reduced.onchange = () => {
  paused = reduced.matches;
  if (mode === "home" && $(".intro")) {
    renderIntro();
    icons();
    scheduleSlide();
  }
};
$("#model").addEventListener("pointerdown", () => {
  if (mode === "home" && !paused) {
    paused = true;
    clearTimeout(slideTimer);
    renderIntro();
    icons();
  }
});
function film() {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.src = "/aurelia-exterior.mp4";
  media.replaceChildren(video);
  main.innerHTML =
    back("home", "Overview") +
    '<article class="gallery">' +
    title("Aurelia · Exterior tour", "Worli waterfront") +
    '<div class="arrows"><span id="playback"></span><button data-go="interiors">Tour interiors →</button></div></article><div class="progress"></div>';
  const controls = $("#playback"),
    progress = $(".progress");
  const update = () => {
    controls.innerHTML = video.paused
      ? circle("toggle", "play", "Play")
      : circle("toggle", "pause", "Pause");
    icons();
  };
  video.onended = () => {
    if (video.isConnected) startGuide();
  };
  video.onplay = video.onpause = update;
  video.ontimeupdate = () => {
    if (video.duration)
      progress.style.width = (100 * video.currentTime) / video.duration + "%";
  };
  video.onerror = () => {
    if (video.isConnected) toast("Could not play the exterior tour.");
  };
  update();
  if (!reduced.matches) playFilm(video);
}
async function playFilm(video) {
  try {
    await video.play();
  } catch (error) {
    if (
      video.isConnected &&
      error.name !== "NotAllowedError" &&
      error.name !== "AbortError"
    )
      toast("Could not play the exterior tour.");
  }
}
function changeFloor(n) {
  floor = n;
  if ($("#level")) $("#level").value = n;
  if ($("#unit")) $("#unit").textContent = n + "01";
  world?.select(n);
}

function visitBuilding(b, level) {
  featured = b;
  if (b === buildings[0]) {
    if (commonLevels[level]) return show("walk", commonLevels[level]);
    if (level) floor = level;
  }
  return transitionTo("tower", b === buildings[0] ? undefined : b, level);
}
function startGuide() {
  const stops = tourRoutes[featured.id];
  guide = { stops, index: 0, paused: reduced.matches };
  openChapter();
}
function openChapter() {
  clearTimeout(chapterTimer);
  const stop = guide.stops[guide.index];
  if (featured === buildings[0])
    transitionTo("walk", undefined, undefined, false, stop, guide);
  else {
    const [level, roomIndex] = stop;
    if (mode === "suite" && +$(".floor-list").value === level) {
      const picker = $(".room-list");
      picker.value = roomIndex;
      picker.dispatchEvent(new Event("change"));
      chapterControls();
    } else transitionTo("suite", featured, level, false, undefined, guide);
  }
}
function chapterControls() {
  clearTimeout(chapterTimer);
  const step = guide.index + 1;
  const label =
    mode === "walk"
      ? (sharedSpaces[walkStop] ?? rooms[walkStop])
      : "Level " +
        $(".floor-list").value +
        " · " +
        $(".room-list").selectedOptions[0].text;
  $(".chapter")?.remove();
  main.insertAdjacentHTML(
    "beforeend",
    '<article class="chapter glass"><div><small>' +
      featured.name +
      " · " +
      step +
      " / " +
      guide.stops.length +
      "</small><strong>" +
      label +
      "</strong></div>" +
      sequenceControls("chapter", guide.paused, "chapter") +
      '<button data-go="free">Explore here</button></article>',
  );
  icons();
  if (!guide.paused)
    chapterTimer = setTimeout(() => {
      if (dialog.open || document.hidden) return chapterControls();
      if (step === guide.stops.length) {
        guide.paused = true;
        return chapterControls();
      }
      guide.index++;
      openChapter();
    }, 6500);
}
function directory() {
  dialog.querySelector("section").innerHTML =
    title("Worli · Mumbai", "Buildings") +
    '<div class="directory">' +
    buildings
      .map(
        (b) =>
          `<div><button data-go="visit-${b.id}"><span>${b.name}<small>${b.type} · ${b.levels} floors</small></span>${icon("arrow-up-right")}</button><button data-go="suite-${b.id}">${icon("footprints")} ${b.scene}</button></div>`,
      )
      .join("") +
    "</div>";
  icons();
  dialog.showModal();
}
function suitePanel(b) {
  main.innerHTML =
    back("visit-" + b.id, b.name) +
    `<div class="suite-ui">
 <div class="suite-pins"></div>
 <div class="suite-picker glass">
 <select class="floor-list" aria-label="Level"></select>
 <select class="room-list" aria-label="Room"></select>
 <button class="plan-button">Floor plan</button>
 <button class="recenter" aria-label="Reset camera">${icon("rotate-ccw")}</button>
 </div>
 <div class="suite-move glass">${[
   ["a", "Turn left", "chevron-left"],
   ["w", "Forward", "chevron-up"],
   ["s", "Back", "chevron-down"],
   ["d", "Turn right", "chevron-right"],
 ]
   .map(
     ([key, label, i]) =>
       `<button data-step="${key}" aria-label="${label}">${icon(i)}</button>`,
   )
   .join("")}</div>
 <span class="suite-help">Drag to look · WASD to walk</span></div>`;
  icons();
}
function propertyPanel(b) {
  return (
    '<article class="panel property"><div class="over">' +
    b.type +
    "</div><h2>" +
    b.name +
    '</h2><select aria-label="Focus on floor" id="property-floor"><option value="">All ' +
    b.levels +
    " floors</option>" +
    Array.from(
      { length: b.levels },
      (_, i) =>
        '<option value="' +
        (b.levels - i) +
        '">Level ' +
        (b.levels - i) +
        "</option>",
    ).join("") +
    "</select>" +
    cta("suite-" + b.id, "Walk in 3D") +
    '<button class="viewlink" data-go="cut-' +
    b.id +
    '">' +
    icon("layers") +
    "Floor plan</button>" +
    '<button class="viewlink" data-go="buildings">' +
    icon("layers") +
    "All buildings</button></article>"
  );
}
function panel(plan, property) {
  main.innerHTML =
    back(plan ? "tower" : "home", plan ? "Tower" : "Overview") +
    (property
      ? propertyPanel(property)
      : '<article class="panel"><div class="over">' +
        (plan ? "Floor plan" : "Select a floor") +
        '</div><div class="select">' +
        circle("lower", "minus", "Lower floor") +
        '<select id="level" aria-label="Floor">' +
        ["pool", ...floors.slice(0, 15), "garden", ...floors.slice(15), "lobby"]
          .map(
            (n) =>
              '<option value="' +
              n +
              '">' +
              (sharedSpaces[n] ?? "Level " + n) +
              "</option>",
          )
          .join("") +
        "</select>" +
        circle("higher", "plus", "Higher floor") +
        '</div><p>Residence <b id="unit">' +
        floor +
        "01</b> &nbsp; · &nbsp; 3 BHK<br>2,950 sq ft &nbsp; · &nbsp; Sea facing</p>" +
        cta(
          plan ? "walk" : "plan",
          plan ? "Enter residence" : "View floor plan",
        ) +
        '<button class="viewlink" data-go="balcony">' +
        icon("navigation") +
        "View from this floor</button></article>") +
    '<div class="orbit">' +
    circle("zoom", "plus", "Zoom in") +
    circle("out", "minus", "Zoom out") +
    circle("reset", "rotate-ccw", "Reset view") +
    (plan ? "" : circle("street", "footprints", "Street view at eye level")) +
    '</div><div class="hint">' +
    icon("move-3d") +
    'Drag to orbit</div><div id="pins"></div>';
  if (!plan) {
    $(".panel").insertAdjacentHTML(
      "afterbegin",
      '<select id="building" aria-label="Building"></select>',
    );
    for (const b of buildings)
      $("#building").add(new Option(b.name, b.id, false, b === featured));
    $("#building").onchange = (e) =>
      visitBuilding(buildings.find((b) => b.id === e.target.value));
  }
  if (property) {
    $("#property-floor").onchange = (e) =>
      e.target.value ? world?.select(+e.target.value) : world?.control("reset");
    return;
  }
  $("#level").value = floor;
  $("#level").onchange = (e) => {
    const value = e.target.value;
    if (!sharedSpaces[value]) return changeFloor(+value);
    e.target.value = floor;
    if (!world) return;
    show("walk", value);
  };
}
function prepareWorld() {
  return (loading ??= import("./world.js").then((m) =>
    m.build(
      $("#model"),
      (level, building) => {
        if (mode === "home") return visitBuilding(building, level);
        if (building !== buildings[0]) {
          $("#property-floor").value = level;
          world.select(level);
        } else if (commonLevels[level]) show("walk", commonLevels[level]);
        else changeFloor(level);
      },
      (index) => show("walk", index),
    ),
  ));
}
function show(next, stop = room) {
  if (next === "tower") return visitBuilding(featured);
  return transitionTo(next, undefined, undefined, false, stop);
}
let navigation = 0;
async function transitionTo(next, ...args) {
  if (dialog.open) dialog.close();
  const token = ++navigation;
  clearTimeout(slideTimer);
  clearTimeout(chapterTimer);
  const open = () => token === navigation && switchView(next, ...args);
  if (reduced.matches || mode === "map" || next === "map") return open();
  if (["walk", "suite", "plan"].includes(next)) {
    const label =
      next === "plan" || args[2]
        ? "Floor plan"
        : (sharedSpaces[args[3]] ?? featured.name);
    return revealScene(label, open);
  } else if (world && document.startViewTransition)
    document.startViewTransition(open);
  else return open();
}
async function revealScene(label, open) {
  const veil = document.createElement("div");
  veil.className = "scene-veil";
  veil.textContent = label;
  document.body.append(veil);
  await veil.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 240,
    fill: "both",
  }).finished;
  try {
    await open();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  } finally {
    await veil.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 480,
      easing: "ease-out",
      fill: "both",
    }).finished;
    veil.remove();
  }
}
async function switchView(
  next,
  property,
  chosenFloor,
  planView = false,
  stop,
  tour,
) {
  guide = tour;
  document.body.classList.toggle("guided", !!guide);
  if (property) featured = property;
  if (["plan", "walk", "balcony"].includes(next)) featured = buildings[0];
  const current = ++revision;
  if (dialog.open) dialog.close();
  clearTimeout(notice);
  $("#status").textContent = "";
  media.querySelector("video")?.pause();
  media.replaceChildren();
  document.body.classList.remove("menuOpen");
  if (next === "walk") {
    walkOrigin = mode === "tower" || mode === "plan" ? mode : "home";
    walkStop = stop;
  }
  if (next === "balcony") previous = mode;
  mode = next;
  document.body.dataset.mode = mode;
  const model = mode === "tower" || mode === "plan";
  world?.stop();
  city?.stop();
  document
    .querySelectorAll("nav button")
    .forEach((b) =>
      b.classList.toggle(
        "active",
        b.dataset.go ===
          (property
            ? "tower"
            : mode === "walk" && walkOrigin === "home"
              ? "amenities"
              : model || ["walk", "balcony"].includes(mode)
                ? "tower"
                : mode),
      ),
    );
  if (mode === "home") {
    renderIntro();
  } else if (mode === "suite") suitePanel(property);
  else if (model) panel(mode === "plan", property);
  else main.replaceChildren();

  if (mode !== "map" && mode !== "film" && !world) {
    main
      .querySelectorAll(
        ".panel select, .panel button, .suite-ui button, .suite-ui select",
      )
      .forEach((el) => (el.disabled = true));
    main.insertAdjacentHTML(
      "beforeend",
      '<div class="load">Building the model&#8230;</div>',
    );
    icons();
    try {
      const ready = await prepareWorld();
      if (current !== revision) return;
      world = ready;
      $(".load").remove();
      main.querySelectorAll(":disabled").forEach((el) => (el.disabled = false));
    } catch (error) {
      if (current !== revision) return;
      console.error(error);
      loading = null;
      main.innerHTML =
        back("home", "Overview") +
        '<div class="load">3D unavailable. Check WebGL and your connection.</div>';
      icons();
      return;
    }
  }
  if (mode === "home" || model) {
    if (mode === "home")
      property = featured === buildings[0] ? undefined : featured;
    world.start(mode, floor, $("#pins"), rooms, property);
    if (mode === "home") scheduleSlide();
    if (mode === "tower" && property && chosenFloor) {
      $("#property-floor").value = chosenFloor;
      world.select(chosenFloor);
    }
    setTime(range.value);
  } else if (mode === "suite") {
    const root = $(".suite-ui");
    try {
      world.visit(property, chosenFloor, root, planView);
      if (guide) {
        const picker = $(".room-list");
        picker.value = guide.stops[guide.index][1];
        if (picker.selectedIndex > 0) picker.dispatchEvent(new Event("change"));
      }
      setTime(range.value);
    } catch (error) {
      console.error(error);
      if (!root.isConnected) return;
      loading = null;
      show("home");
      toast("Could not open this interior.");
    }
  } else if (mode === "walk" || mode === "balcony") {
    const balcony = mode === "balcony";
    const origin = balcony ? previous : walkOrigin;
    main.innerHTML =
      back(
        origin,
        origin === "home"
          ? "Overview"
          : origin === "tower"
            ? "Tower"
            : "Floor plan",
      ) +
      '<div class="orbit">' +
      circle("zoom", "plus", "Zoom in") +
      circle("out", "minus", "Zoom out") +
      circle("reset", "rotate-ccw", "Reset view") +
      '</div><div class="walkbar glass">' +
      (balcony
        ? `<select id="viewLevel" aria-label="View from floor">${Array.from(
            { length: 30 },
            (_, i) => 30 - i,
          )
            .map(
              (n) =>
                `<option value="${n}">Level ${n}${n === 15 ? " · Garden" : ""}</option>`,
            )
            .join("")}</select>
         <span id="height" title="Eye height above street"></span>
         <select id="outlook" aria-label="Balcony direction">
         <option value="coast">Worli coast</option><option value="link">Sea Link</option><option value="sea">Arabian Sea</option><option value="city">City skyline</option><option value="south">South Mumbai</option></select>
         <span id="bearing" aria-label="Compass bearing"></span>`
        : '<select id="way" aria-label="Go to room or shared space"><optgroup label="Residence ' +
          floor +
          '01">' +
          [...rooms, "Guest bedroom", "Bedroom three", "Wash area"]
            .map((name, i) => '<option value="' + i + '">' + name + "</option>")
            .join("") +
          '</optgroup><optgroup label="Aurelia">' +
          Object.entries(sharedSpaces)
            .map(
              ([id, label]) =>
                '<option value="' + id + '">' + label + "</option>",
            )
            .join("") +
          "</optgroup></select>" +
          circle("forward", "chevron-up", "Walk forward") +
          circle("reverse", "chevron-down", "Walk backwards") +
          '<button data-go="curtain">Curtains</button>') +
      '</div><div class="walkhint">Drag to look around' +
      (balcony ? " · Estimated skyline" : " · W / S to walk") +
      "</div>";
    world.inside(balcony ? room : walkStop, balcony ? floor : null);
    setTime(range.value);
    if (balcony) {
      const level = $("#viewLevel"),
        direction = $("#outlook");
      level.value = floor;
      const update = () => {
        const n = +level.value;
        $("#height").textContent = (floorEye(n) + podium).toFixed(1) + " m";
        if (n !== 15) changeFloor(n);
        world.tour.viewFloor(n);
      };
      level.onchange = update;
      direction.onchange = () =>
        world.tour.viewFloor(+level.value, direction.value);
      update();
    }
    if (!balcony) {
      const picker = $("#way");
      picker.value = walkStop;
      const updateStop = () => {
        const shared = !!sharedSpaces[walkStop];
        const action = $('[data-go="curtain"]');
        action.textContent = shared ? "Residence" : "Curtains";
        if (!shared && walkStop < rooms.length) room = walkStop;
      };
      updateStop();
      picker.onchange = () => {
        const acrossLevels =
          sharedSpaces[walkStop] || sharedSpaces[picker.value];
        walkStop = sharedSpaces[picker.value] ? picker.value : +picker.value;
        const destination = walkStop;
        picker.blur();
        updateStop();
        const visit = () => {
          if (mode === "walk" && walkStop === destination && picker.isConnected)
            world.inside(destination);
        };
        if (acrossLevels && !reduced.matches)
          revealScene(picker.selectedOptions[0].text, visit);
        else visit();
      };
    }
  } else if (mode === "map") {
    main.innerHTML =
      back("home", "Overview") +
      '<article class="places glass"><div class="over">Mumbai · 3D map</div><select id="place" aria-label="Fly to a place"></select><small>Building heights include estimates</small></article><div class="orbit">' +
      circle("zoom", "plus", "Zoom in") +
      circle("out", "minus", "Zoom out") +
      circle("reset", "locate-fixed", "Return to Worli") +
      circle("pitch", "layers", "Switch 2D / 3D") +
      "</div>";
    icons();
    try {
      atlas ??= import("./city.js").then((m) =>
        m.build($("#map"), visitBuilding, toast),
      );
      city = await atlas;
      if (mode !== "map") return;
      city.start();
      $("#place").onchange = (e) => city.go(+e.target.value);
    } catch (err) {
      console.error(err);
      atlas = null;
      toast("Could not load the 3D map. Check WebGL and your connection.");
    }
  } else {
    film();
  }
  if (guide) chapterControls();
  icons();
}
function contact() {
  dialog.querySelector("section").innerHTML =
    title("Aurelia · Worli", "Enquire") +
    "<p>Residence " +
    floor +
    "01 &nbsp; / &nbsp; Level " +
    floor +
    '</p><form><label>Full name<input name="name" required maxlength="90" autocomplete="name" pattern=".*\\S.*"></label><label>Email<input name="email" type="email" required maxlength="160" autocomplete="email"></label><label>Mobile number (+91)<input name="phone" type="tel" autocomplete="tel-national" placeholder="10 digits" pattern="[6-9][0-9]{9}" required></label><small>Concept project. This request stays on the local server. No agent will be contacted.</small><button class="primary">Save enquiry ' +
    icon("arrow-right") +
    "</button><output></output></form>";
  icons();
  dialog.showModal();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target;
    form.querySelector("button").disabled = true;
    try {
      const res = await fetch("/api/enquire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          floor,
        }),
      });
      if (!res.ok) throw Error();
      const { id } = await res.json();
      form.innerHTML =
        "<p>Enquiry saved locally. Reference " +
        id.slice(0, 8) +
        '</p><button type="button" class="primary" data-go="close">Done</button>';
    } catch {
      form.querySelector("button").disabled = false;
      form.querySelector("output").textContent =
        "Could not save. Check the fields and local server.";
    }
  };
}
async function sound() {
  if (!audio) {
    audio = new AudioContext();
    const b = audio.createBuffer(1, audio.sampleRate * 12, audio.sampleRate),
      data = b.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < data.length; i++) {
      smooth = 0.96 * smooth + 0.04 * (Math.random() * 2 - 1);
      data[i] =
        smooth *
        (0.22 - 0.14 * Math.cos((i / data.length) * 4 * Math.PI)) *
        Math.sin((Math.PI * i) / data.length) ** 0.3;
    }
    const waves = audio.createBufferSource();
    waves.buffer = b;
    waves.loop = true;
    waves.connect(audio.destination);
    waves.start();
    await audio.resume();
  } else if (audio.state === "running") await audio.suspend();
  else await audio.resume();
  $("[data-go=sound]").setAttribute("aria-pressed", audio.state === "running");
}
document.addEventListener("click", async (e) => {
  const go = e.target.closest("[data-go]")?.dataset.go;
  if (!go) return;
  if (go === "menu") {
    document.body.classList.toggle("menuOpen");
    return;
  }
  document.body.classList.remove("menuOpen");
  if (go.startsWith("slide-")) {
    if (go === "slide-toggle") {
      paused = !paused;
      renderIntro();
      icons();
      return scheduleSlide();
    }
    return slide(go === "slide-next" ? 1 : -1);
  }
  if (go === "explore") return visitBuilding(featured);
  if (go === "interiors" || (go === "film" && featured !== buildings[0]))
    return startGuide();
  if (go === "free") {
    clearTimeout(chapterTimer);
    guide = undefined;
    document.body.classList.remove("guided");
    $(".chapter").remove();
    return;
  }
  if (go.startsWith("chapter-") && guide) {
    if (go === "chapter-toggle") {
      guide.paused = !guide.paused;
      if (!guide.paused && guide.index === guide.stops.length - 1) {
        guide.index = 0;
        return openChapter();
      }
      return chapterControls();
    }
    guide.index =
      (guide.index + (go === "chapter-next" ? 1 : -1) + guide.stops.length) %
      guide.stops.length;
    return openChapter();
  }
  if (["home", "tower", "plan", "film", "map", "walk", "balcony"].includes(go))
    return show(go);
  if (go === "amenities") return show("walk", "pool");
  if (go === "buildings") return directory();
  if (go.startsWith("suite-") || go.startsWith("cut-")) {
    const b = buildings.find((b) => go.endsWith("-" + b.id));
    if (b === buildings[0]) return show("plan");
    const chosen = dialog.open ? 0 : Number($("#property-floor")?.value);
    return transitionTo("suite", b, chosen || undefined, go.startsWith("cut-"));
  }
  if (go.startsWith("visit-")) {
    const b = buildings.find((b) => go === "visit-" + b.id);
    return visitBuilding(b);
  }
  if ((go === "reset" || go === "street") && $("#property-floor"))
    $("#property-floor").value = "";
  if (go === "contact") {
    media.querySelector("video")?.pause();
    return contact();
  }
  if (go === "close") return dialog.close();
  if (go === "sound") return sound();
  if (go === "full") {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast("Fullscreen is unavailable in this browser.");
    }
    return;
  }
  if (["day", "night", "sunset"].includes(go))
    return previewTime(go === "day" ? 720 : go === "sunset" ? 1110 : 1320);
  if (go === "live") {
    live = true;
    return syncTime();
  }
  if (go === "curtain") {
    if (!sharedSpaces[walkStop]) return world.tour.curtain();
    $("#way").value = room;
    return $("#way").onchange();
  }
  if (go === "forward" || go === "reverse")
    return world.tour.step(go === "forward" ? 0.38 : -0.38);
  if (
    ["walk", "balcony"].includes(mode) &&
    ["zoom", "out", "reset"].includes(go)
  )
    return world.tour.control(go);
  if (["zoom", "out", "reset", "pitch", "street"].includes(go))
    return (mode === "map" ? city : world)?.control(go);
  if (go === "higher" || go === "lower")
    return changeFloor(
      floors[(floors.indexOf(floor) + (go === "higher" ? -1 : 1) + 29) % 29],
    );
  if (go === "toggle") {
    const video = media.querySelector("video");
    if (video.paused) playFilm(video);
    else video.pause();
  }
});
window.onkeydown = (e) => {
  if (dialog.open || ["INPUT", "SELECT"].includes(e.target.tagName)) return;
  if (e.key === "Escape") {
    if (document.body.classList.contains("menuOpen"))
      document.body.classList.remove("menuOpen");
    else if (mode === "suite") $(".back").click();
    else if (mode === "walk") show(walkOrigin);
    else if (mode === "balcony") show(previous);
    else if (mode !== "home") show(mode === "plan" ? "tower" : "home");
  }
};
tickClock();
show("home");
