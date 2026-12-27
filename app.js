import { buildings } from "./buildings.js";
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
function setTime(value) {
  range.value = value;
  const t = Number(value),
    mins =
      Math.round((t <= 60 ? 600 + t * 8.5 : 1110 + (t - 60) * 5.25) / 5) * 5;
  const text =
    (Math.floor(mins / 60) % 12 || 12) +
    ":" +
    String(mins % 60).padStart(2, "0") +
    (mins >= 720 ? " PM" : " AM");
  $("#clock").textContent = text;
  range.setAttribute("aria-valuetext", text);
  world?.light(t);
}
range.oninput = () => setTime(range.value);
function film() {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.src = "/aurelia-exterior.mp4";
  media.replaceChildren(video);
  main.innerHTML =
    back("home", "Overview") +
    '<article class="gallery">' +
    title("Exterior tour", "Worli waterfront") +
    '<div class="arrows"></div></article><div class="progress"></div>';
  const controls = $(".arrows"),
    progress = $(".progress");
  const update = () => {
    controls.innerHTML = video.paused
      ? circle("toggle", "play", "Play")
      : circle("toggle", "pause", "Pause");
    icons();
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

function visitBuilding(b) {
  return switchView("tower", b === buildings[0] ? undefined : b);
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
        if (mode === "home") {
          if (building === buildings[0] && level && level !== 15) floor = level;
          visitBuilding(building);
        } else changeFloor(level);
      },
      (index) => show("walk", index),
    ),
  ));
}
function show(next, stop = room) {
  const open = () => switchView(next, undefined, undefined, false, stop);
  const direct =
    mode === next ||
    (mode === "plan" && next === "tower") ||
    (mode === "tower" && next === "plan");
  if (
    direct ||
    reduced.matches ||
    !document.startViewTransition ||
    next === "map" ||
    mode === "map"
  )
    return open();
  if (!world) return open();
  document.startViewTransition(open);
}
async function switchView(next, property, chosenFloor, planView = false, stop) {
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
            ? "buildings"
            : mode === "walk" && walkOrigin === "home"
              ? "amenities"
              : model || ["walk", "balcony"].includes(mode)
                ? "tower"
                : mode),
      ),
    );
  if (mode === "home") {
    main.innerHTML =
      '<article class="intro">' +
      title("Worli, Mumbai", "Aurelia") +
      '<p>Sky residences overlooking the Arabian Sea</p><div class="ctas">' +
      cta("tower", "Explore tower") +
      '<button class="play" data-go="film"><span class="circle ghost">' +
      icon("play") +
      "</span>Watch tour</button></div></article>";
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
    world.start(mode, floor, $("#pins"), rooms, property);
    setTime(range.value);
  } else if (mode === "suite") {
    const root = $(".suite-ui");
    try {
      world.visit(property, chosenFloor, root, planView);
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
        if (acrossLevels && !reduced.matches && document.startViewTransition)
          document.startViewTransition(visit);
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
  if (["home", "tower", "plan", "film", "map", "walk", "balcony"].includes(go))
    return show(go);
  if (go === "amenities") return show("walk", "pool");
  if (go === "buildings") return directory();
  if (go.startsWith("suite-") || go.startsWith("cut-")) {
    const b = buildings.find((b) => go.endsWith("-" + b.id));
    if (b === buildings[0]) return show("plan");
    const chosen = dialog.open ? 0 : Number($("#property-floor")?.value);
    return switchView("suite", b, chosen || undefined, go.startsWith("cut-"));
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
    return setTime(go === "day" ? 0 : go === "sunset" ? 60 : 100);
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
setTime(60);
show("home");
