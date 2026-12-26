import { buildings } from "./buildings.js";
import { floorEye, podium } from "./location.js";
import { showLocationPhoto } from "./photos.js";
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
  ChevronLeft,
  ChevronRight,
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
  Expand,
  Lightbulb,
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
      ChevronLeft,
      ChevronRight,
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
      Expand,
      Lightbulb,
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
  amenity = 0,
  world,
  city,
  loading,
  atlas,
  playing = false,
  timer,
  slide = 0,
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
const amenities = [
  "Infinity pool",
  "Sky garden",
  "Fitness studio",
  "Residents’ club",
];
const levels = ["Rooftop", "Level 15", "Podium", "Podium"];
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
  document.body.style.setProperty("--day", Math.max(0, 1 - t / 60));
  document.body.style.setProperty("--night", Math.max(0, (t - 60) / 40));
  world?.light(t);
}
range.oninput = () => setTime(range.value);
function picture(src) {
  const layer = document.createElement("div");
  layer.className = "photo";
  layer.innerHTML = (
    mode === "amenities" || mode === "film"
      ? [src]
      : [src + "1", src + "0", src + "2"]
  )
    .map((x) => '<img draggable="false" alt="" src="/' + x + '.webp">')
    .join("");
  showLayer(layer);
}
function showLayer(layer) {
  const old = media.lastElementChild;
  old?.querySelector("video")?.pause();
  media.append(layer);
  if (old) {
    layer
      .animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: reduced.matches ? 0 : 650,
      })
      .finished.then(() => old.remove());
  }
}
const highlights = ["t1", "r03", "r13", "r01", "r21", "r11", "r31", "t2"];
const captions = [
  "Worli waterfront",
  ...amenities.slice(0, 2),
  rooms[0],
  rooms[2],
  rooms[1],
  rooms[3],
  "Aurelia at night",
];
function advanceTour() {
  if (mode !== "film" || !playing) return;
  slide = (slide + 1) % highlights.length;
  gallery();
}
function exteriorShot() {
  let video = media.lastElementChild?.querySelector("video");
  if (!video) {
    const layer = document.createElement("div");
    layer.className = "photo exterior";
    video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.poster = "/t1.webp";
    video.src = "/aurelia-exterior.mp4";
    layer.append(video);
    showLayer(layer);
    const current = () =>
      mode === "film" && slide === 0 && layer === media.lastElementChild;
    video.onended = () => {
      if (current()) advanceTour();
    };
    video.ontimeupdate = () => {
      const bar = main.querySelector(".progress");
      if (current() && bar && video.duration)
        bar.style.width = (100 * video.currentTime) / video.duration + "%";
    };
    video.onerror = () => {
      if (!current()) return;
      picture("t1");
      if (playing) timer = setTimeout(advanceTour, 5000);
    };
  }
  if (playing)
    video.play().catch((error) => {
      if (error.name === "NotAllowedError" && mode === "film" && slide === 0) {
        playing = false;
        gallery();
      }
    });
  else video.pause();
}
function gallery() {
  const film = mode === "film",
    a = mode === "amenities",
    names = film ? captions : a ? amenities : rooms;
  const n = film ? slide : a ? amenity : room;
  clearTimeout(timer);
  if (film && n === 0) exteriorShot();
  else {
    picture(film ? highlights[n] : a ? "r" + n + "3" : "r" + n);
    if (film && playing) timer = setTimeout(advanceTour, 5000);
  }
  main.innerHTML =
    back(
      a || film || !world ? "home" : "plan",
      a || film || !world ? "Overview" : "Floor plan",
    ) +
    '<article class="gallery">' +
    title(
      film
        ? "Guided tour"
        : a
          ? levels[n]
          : "Level " + floor + " &nbsp; / &nbsp; Residence " + floor + "01",
      names[n],
    ) +
    '<div class="arrows">' +
    circle("prev", "chevron-left", "Previous") +
    "0" +
    (n + 1) +
    " &nbsp; / &nbsp; 0" +
    names.length +
    circle("next", "chevron-right", "Next") +
    (film
      ? circle("toggle", playing ? "pause" : "play", playing ? "Pause" : "Play")
      : !a
        ? circle("detail", "expand", "Inspect room") +
          circle("lamp", "lightbulb", "Toggle lighting") +
          (world
            ? '<button class="ghost" data-go="walk">Walk in 3D</button>' +
              (room === 0
                ? '<button class="ghost" data-go="pano">360°</button>'
                : "")
            : "")
        : "") +
    "</div></article>" +
    (film
      ? '<div class="progress ' +
        (playing && n !== 0 ? "running" : "") +
        '"></div>'
      : '<div class="thumbs">' +
        names
          .map(
            (name, i) =>
              '<button class="' +
              (n === i ? "sel" : "") +
              '" data-go="pic' +
              i +
              '" aria-label="' +
              name +
              '"><img alt="" src="/r' +
              i +
              (a ? 3 : 1) +
              '.webp"></button>',
          )
          .join("") +
        "</div>");
  icons();
}
function changeFloor(n) {
  floor = n;
  if ($("#level")) $("#level").value = n;
  if ($("#unit")) $("#unit").textContent = n + "01";
  world?.select(n);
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
          plan ? "room" : "plan",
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
    walkStop = value;
    show("walk");
  };
}
function prepareWorld() {
  return (loading ??= import("./world.js").then((m) =>
    m.build($("#model"), changeFloor, (i) => {
      room = i;
      show("room");
    }),
  ));
}
function show(next) {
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
    return switchView(next);
  if (next === "tower" && !world) return switchView(next);
  document.startViewTransition(() => switchView(next));
}
async function switchView(next, property, chosenFloor, planView = false) {
  if (dialog.open) dialog.close();
  clearTimeout(notice);
  $("#status").textContent = "";
  clearTimeout(timer);
  playing = false;
  media.querySelector("video")?.pause();
  document.body.classList.remove("menuOpen", "inspect");
  if (next === "walk") {
    walkOrigin = mode;
    if (mode === "room") walkStop = room;
  }
  if (next === "balcony") previous = mode;
  document.body.classList.toggle(
    "preparing",
    next === "tower" && !world && mode === "home",
  );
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
            : model || ["room", "walk", "pano", "balcony"].includes(mode)
              ? "tower"
              : mode),
      ),
    );
  if (mode === "home") {
    picture("t");
    main.innerHTML =
      '<article class="intro">' +
      title("Worli, Mumbai", "Aurelia") +
      '<p>Sky residences overlooking the Arabian Sea</p><div class="ctas">' +
      cta("tower", "Explore tower") +
      '<button class="play" data-go="film"><span class="circle ghost">' +
      icon("play") +
      '</span>Watch tour</button></div></article><div class="facade"><button class="hot roof" data-go="pool"><span>Rooftop pool</span></button><button class="hot homepin" data-go="tower"><span>Level ' +
      floor +
      icon("arrow-up-right") +
      '</span></button><button class="hot garden" data-go="garden"><span>Sky garden</span></button></div>';
    $(".homepin").style.top =
      Math.max(0.16, Math.min(0.8, 0.85 - floor / 41)) * 100 + "%";
    $(".facade").onpointermove = (e) => {
      if (e.pointerType !== "mouse" || e.target.closest(".hot")) return;
      const r = e.currentTarget.getBoundingClientRect(),
        y = (e.clientY - r.top) / r.height;
      const n = Math.max(1, Math.min(30, Math.round((0.85 - y) * 41)));
      if (n === 15 || y < 0.19 || y > 0.79) return;
      floor = n;
      $(".homepin").style.top = y * 100 + "%";
      $(".homepin span").firstChild.nodeValue = "Level " + n;
    };
    $(".facade").onclick = (e) => {
      if (e.target === e.currentTarget) show("tower");
    };
  } else if (mode === "suite") {
    suitePanel(property);
    const root = $(".suite-ui");
    root.insertAdjacentHTML(
      "beforeend",
      '<div class="load">Preparing interior…</div>',
    );
    try {
      world = await prepareWorld();
      if (!root.isConnected) return;
      root.querySelector(".load").remove();
      world.visit(property, chosenFloor, root, planView);
      setTime(range.value);
    } catch (error) {
      console.error(error);
      if (!root.isConnected) return;
      loading = null;
      show("home");
      toast("Could not open this interior.");
    }
  } else if (model) {
    panel(mode === "plan", property);
    const currentPanel = $(".panel");
    try {
      if (!world) {
        $(property ? "#property-floor" : "#level").disabled = true;
        $(".viewlink").disabled = true;
        $(".panel .primary").disabled = true;
        main.insertAdjacentHTML(
          "beforeend",
          '<div class="load">Building the model…</div>',
        );
        icons();
      }
      world = await prepareWorld();

      if (mode !== next || $(".panel") !== currentPanel) return;
      $(property ? "#property-floor" : "#level").disabled = false;
      $(".viewlink").disabled = false;
      $(".panel .primary").disabled = false;
      if (
        mode === "tower" &&
        !reduced.matches &&
        media.lastElementChild &&
        $(".load")
      ) {
        // Pass through a brief dark exposure so the two silhouettes never overlap.
        $("#model").animate(
          [{ filter: "brightness(.24)" }, { filter: "brightness(1)" }],
          { duration: 540, easing: "ease-out" },
        );
      }
      $(".load")?.remove();
      document.body.classList.remove("preparing");
      world.start(mode, floor, $("#pins"), rooms, property);
      setTime(range.value);
    } catch (err) {
      console.error(err);
      loading = null;
      $(".load")?.remove();
      document.body.classList.remove("preparing");
      if (mode !== next) return;
      show("room");
      toast("3D unavailable. Opening room views.");
      return;
    }
  } else if (mode === "walk" || mode === "pano" || mode === "balcony") {
    const pano = mode === "pano",
      balcony = mode === "balcony";
    main.innerHTML =
      (balcony
        ? back(previous, previous === "tower" ? "Tower" : "Floor plan")
        : !pano && walkOrigin !== "room"
          ? back(walkOrigin, walkOrigin === "tower" ? "Tower" : "Floor plan")
          : back("room", rooms[room])) +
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
        : pano
          ? '<button data-go="tv">TV on / off</button><button data-go="channel">Channel +</button>'
          : '<select id="way" aria-label="Go to room or shared space"><optgroup label="Residence ' +
            floor +
            '01">' +
            [...rooms, "Guest bedroom", "Bedroom three", "Wash area"]
              .map(
                (name, i) => '<option value="' + i + '">' + name + "</option>",
              )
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
      (balcony ? " · Estimated skyline" : pano ? "" : " · W / S to walk") +
      "</div>";
    world.inside(
      mode === "walk" ? walkStop : room,
      pano,
      balcony ? floor : null,
    );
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
    if (!pano && !balcony) {
      const picker = $("#way");
      picker.value = walkStop;
      const updateStop = () => {
        const shared = !!sharedSpaces[walkStop];
        const action = $('[data-go="curtain"]');
        action.textContent = shared ? "Residence" : "Curtains";
        if (!shared) {
          if (walkStop < rooms.length) room = walkStop;
          if (walkOrigin === "room")
            $(".back").lastChild.nodeValue = rooms[room];
        }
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
            world.inside(destination, false);
        };
        if (acrossLevels && !reduced.matches && document.startViewTransition)
          document.startViewTransition(visit);
        else visit();
      };
    }
  } else if (mode === "map") {
    main.innerHTML =
      back("home", "Overview") +
      '<article class="places glass"><div class="over">Mumbai · 3D map</div><select id="place" aria-label="Fly to a place"></select><small>Building heights include estimates</small><button id="photo" aria-haspopup="dialog"><img alt="" src="/locations/0.jpg">View location photo<i data-lucide="expand"></i></button></article><div class="orbit">' +
      circle("zoom", "plus", "Zoom in") +
      circle("out", "minus", "Zoom out") +
      circle("reset", "locate-fixed", "Return to Worli") +
      circle("pitch", "layers", "Switch 2D / 3D") +
      "</div>";
    icons();
    try {
      atlas ??= import("./city.js").then((m) =>
        m.build($("#map"), () => show("tower"), toast),
      );
      city = await atlas;
      if (mode !== "map") return;
      city.start();
      $("#photo").onclick = () => showLocationPhoto(dialog, +$("#place").value);
      $("#place").onchange = (e) => city.go(+e.target.value);
    } catch (err) {
      console.error(err);
      atlas = null;
      toast("Could not load the 3D map. Check WebGL and your connection.");
    }
  } else {
    if (mode === "film") {
      slide = 0;
      playing = !reduced.matches;
    }
    gallery();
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
  if (
    [
      "home",
      "tower",
      "plan",
      "room",
      "amenities",
      "film",
      "map",
      "walk",
      "pano",
      "balcony",
    ].includes(go)
  )
    return show(go);
  if (go === "buildings") return directory();
  if (go.startsWith("suite-") || go.startsWith("cut-")) {
    const b = buildings.find((b) => go.endsWith("-" + b.id));
    if (b === buildings[0]) return show("plan");
    const chosen = dialog.open ? 0 : Number($("#property-floor")?.value);
    return switchView("suite", b, chosen || undefined, go.startsWith("cut-"));
  }
  if (go.startsWith("visit-")) {
    const b = buildings.find((b) => go === "visit-" + b.id);
    return switchView("tower", b === buildings[0] ? undefined : b);
  }
  if ((go === "reset" || go === "street") && $("#property-floor"))
    $("#property-floor").value = "";
  if (go === "contact") {
    if (playing) {
      playing = false;
      gallery();
    }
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
  if (["day", "night", "sunset", "lamp"].includes(go))
    return setTime(
      go === "day"
        ? 0
        : go === "sunset"
          ? 60
          : go === "lamp" && +range.value > 80
            ? 60
            : 100,
    );
  if (go === "curtain") {
    if (!sharedSpaces[walkStop]) return world.tour.curtain();
    $("#way").value = room;
    return $("#way").onchange();
  }
  if (go === "forward" || go === "reverse")
    return world.tour.step(go === "forward" ? 0.38 : -0.38);
  if (
    ["walk", "pano", "balcony"].includes(mode) &&
    ["tv", "channel", "zoom", "out", "reset"].includes(go)
  )
    return world.tour.control(go);
  if (["zoom", "out", "reset", "pitch", "street"].includes(go))
    return (mode === "map" ? city : world)?.control(go);
  if (go === "higher" || go === "lower")
    return changeFloor(
      floors[(floors.indexOf(floor) + (go === "higher" ? -1 : 1) + 29) % 29],
    );
  if (go === "pool" || go === "garden") {
    amenity = go === "pool" ? 0 : 1;
    return show("amenities");
  }
  if (go === "detail") {
    media.style.transformOrigin = "50% 50%";
    return document.body.classList.toggle("inspect");
  }
  if (go === "toggle") {
    playing = !playing;
    gallery();
    return;
  }
  if (go === "next" || go === "prev" || go.startsWith("pic")) {
    const step = (n, count) =>
      go.startsWith("pic")
        ? Number(go.slice(3))
        : (n + (go === "next" ? 1 : -1) + count) % count;
    if (mode === "room") {
      room = step(room, 4);
      document.body.classList.remove("inspect");
    }
    if (mode === "amenities") amenity = step(amenity, 4);
    if (mode === "film") {
      slide = step(slide, highlights.length);
    }
    gallery();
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
    else if (mode !== "home")
      show(
        ["walk", "pano", "balcony"].includes(mode)
          ? "room"
          : mode === "room"
            ? "plan"
            : mode === "plan"
              ? "tower"
              : "home",
      );
  }
  if (e.key === "ArrowRight") $("[data-go=next]")?.click();
  if (e.key === "ArrowLeft") $("[data-go=prev]")?.click();
};
let startX = 0;
media.ontouchstart = (e) => (startX = e.touches[0].clientX);
media.ontouchend = (e) => {
  const dx = e.changedTouches[0].clientX - startX;
  if (Math.abs(dx) > 50 && !document.body.classList.contains("inspect"))
    $(dx > 0 ? "[data-go=prev]" : "[data-go=next]")?.click();
};
media.onpointermove = (e) => {
  if (!document.body.classList.contains("inspect")) return;
  media.style.transformOrigin =
    (e.clientX / innerWidth) * 100 +
    "% " +
    (e.clientY / innerHeight) * 100 +
    "%";
};
setTime(60);
show("home");

// Warm the local models after the first paint. Keep constrained connections on demand.
if (!navigator.connection?.saveData) {
  const warm = () => {
    if (mode === "home" && !loading)
      prepareWorld().catch(() => {
        loading = null;
      });
  };
  if ("requestIdleCallback" in window)
    requestIdleCallback(warm, { timeout: 1800 });
  else setTimeout(warm, 1200);
}
