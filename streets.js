import { satelliteURL } from "./location.js";
const h = ["get", "h"];
const ramp = (...values) => [
  "interpolate",
  ["exponential", 2],
  ["zoom"],
  ...values,
];
const major = [
  "in",
  ["get", "class"],
  ["literal", ["motorway", "primary", "trunk"]],
];
const lanes = ["case", major, 10, ["==", ["get", "class"], "secondary"], 7, 4];
const roadWidth = (extra) => ramp(11, 0.3, 19, ["*", 7, ["+", lanes, extra]]);
const road = (id, paint) => ({
  id,
  type: "line",
  source: "osm",
  "source-layer": "transportation",
  filter: [
    "in",
    ["get", "class"],
    [
      "literal",
      [
        "motorway",
        "primary",
        "trunk",
        "secondary",
        "tertiary",
        "minor",
        "service",
      ],
    ],
  ],
  layout: { "line-cap": "round", "line-join": "round" },
  paint,
});
const extrusion = (id, layer, color, base = ["coalesce", ["get", "b"], 0]) => ({
  id,
  type: "fill-extrusion",
  source: "city",
  "source-layer": layer,
  minzoom: 14,
  filter: ["<=", h, 400],
  paint: {
    "fill-extrusion-height": h,
    "fill-extrusion-base": base,
    "fill-extrusion-color": color,
  },
});
export const imagery = {
  type: "raster",
  tileSize: 256,
  maxzoom: 19,
  tiles: [satelliteURL],
  attribution:
    '<a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9">Imagery © Esri, Vantor, Earthstar Geographics, GIS User Community</a>',
};
export const streets = [
  {
    id: "satellite",
    type: "raster",
    source: "imagery",
    paint: {
      "raster-saturation": -0.12,
      "raster-contrast": 0.15,
      "raster-brightness-max": 0.91,
    },
  },
  {
    id: "rail",
    type: "line",
    source: "osm",
    "source-layer": "transportation",
    minzoom: 13,
    filter: [
      "all",
      ["==", ["get", "class"], "rail"],
      ["!=", ["get", "brunnel"], "tunnel"],
    ],
    paint: {
      "line-color": "#eed5a4",
      "line-width": ramp(13, 0.6, 18, 2.8),
      "line-dasharray": [4, 2],
      "line-opacity": 0.8,
    },
  },
  road("curbs", {
    "line-color": "#e7dfce",
    "line-width": roadWidth(1.2),
    "line-opacity": 0.35,
  }),
  road("asphalt", {
    "line-color": "#494a4a",
    "line-width": roadWidth(0),
    "line-opacity": 0.8,
  }),
  {
    ...road("markings", {
      "line-color": "#fff5dc",
      "line-width": ramp(15, 0.3, 19, 1.7),
      "line-dasharray": [5, 6],
      "line-opacity": 0.85,
    }),
    filter: ["any", major, ["==", ["get", "class"], "secondary"]],
    minzoom: 16,
  },
  {
    id: "shadow",
    type: "fill",
    source: "city",
    "source-layer": "shadow",
    minzoom: 14,
    filter: ["<=", h, 400],
    paint: {
      "fill-color": "#0a1521",
      "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0.14, 17, 0.29],
    },
  },
  {
    id: "penumbra",
    type: "line",
    source: "city",
    "source-layer": "shadow",
    minzoom: 15,
    filter: ["<=", h, 400],
    layout: { "line-join": "round" },
    paint: {
      "line-color": "#081323",
      "line-opacity": ["interpolate", ["linear"], ["zoom"], 15, 0, 17, 0.2],
      "line-width": ramp(15, 0.8, 19, 12),
      "line-blur": ramp(15, 1, 19, 10),
    },
  },
  extrusion("piers", "pier", "#ada79c"),
  extrusion("decks", "deck", "#57595a"),
  extrusion("rails", "stripe", "#f4e8cf"),
  {
    ...extrusion("buildings", "mass", "#c8b99e"),
    paint: {
      "fill-extrusion-base": ["coalesce", ["get", "b"], 0],
      "fill-extrusion-height": ["-", h, 0.5],
      "fill-extrusion-color": "#c8b99e",
      "fill-extrusion-ambient-occlusion-wall-intensity": 0.57,
      "fill-extrusion-ambient-occlusion-wall-radius": 6,
      "fill-extrusion-ambient-occlusion-ground-radius": 3.5,
      "fill-extrusion-ambient-occlusion-ground-intensity": 0.56,
    },
  },
  extrusion(
    "caps",
    "mass",
    [
      "step",
      ["%", h, 13],
      "#b0a89a",
      3,
      "#b9bab1",
      6,
      "#ac9883",
      9,
      "#d1c8b6",
      12,
      "#909fa4",
    ],
    ["-", h, 0.5],
  ),
  extrusion("services", "roof", "#928b7d"),
];
export const streetNames = {
  id: "names",
  source: "osm",
  "source-layer": "transportation_name",
  type: "symbol",
  minzoom: 15,
  filter: ["==", ["geometry-type"], "LineString"],
  layout: {
    "symbol-placement": "line",
    "symbol-spacing": 420,
    "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
    "text-font": ["Noto Sans Regular"],
    "text-size": 12,
    "text-max-angle": 25,
  },
  paint: {
    "text-color": "#fff8e8",
    "text-halo-color": "#202632",
    "text-halo-width": 1.5,
  },
};

// Four floors and eight bays per repeat. Keep the logical bay size close
// to the original pattern while allowing finer mullions and balcony rails.
export function finishWalls(map) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  function rect(color, ...area) {
    ctx.fillStyle = color;
    ctx.fillRect(...area);
  }
  for (const [name, stone, glass, curtain] of [
    ["ivory", "#e4dccb", "#56666b", false],
    ["sand", "#cfae91", "#484f56", false],
    ["rose", "#ba8771", "#504952", false],
    ["slate", "#a2acb1", "#415866", true],
    ["aqua", "#adc4c3", "#3b656c", true],
    ["bronze", "#c8b090", "#5f5851", true],
  ]) {
    rect(stone, 0, 0, 128, 64);
    // Fixed mineral grain keeps the atlas stable across style reloads.
    const render = ctx.getImageData(0, 0, 128, 64);
    for (let i = 0; i < render.data.length; i += 4) {
      const x = (i / 4) % 128,
        y = Math.floor(i / 512);
      const grain = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      const streak =
        4 * Math.cos((x * Math.PI) / 8 + Math.sin((y * Math.PI) / 32));
      const delta = (grain - Math.floor(grain) - 0.5) * 19 + streak;
      for (let c = 0; c < 3; c++) render.data[i + c] += delta;
    }
    ctx.putImageData(render, 0, 0);
    for (let y = 0; y < 64; y += 16) {
      const reflection = ctx.createLinearGradient(0, y, 0, y + 16);
      reflection.addColorStop(0, glass);
      reflection.addColorStop(1, curtain ? "#9db2bc" : "#81817b");
      for (let x = 0; x < 128; x += 16) {
        const variation = ((x / 16) * 13 + (y / 16) * 7) % 19;
        const balcony = !curtain && x % 64 < 32;
        const w = curtain ? 15 : balcony ? 14 : 10;
        const left = x + Math.floor((16 - w) / 2);
        const height = curtain ? 15 : 10;
        rect(reflection, left, y + 1, w, height);
        // A continuous reflected skyline across adjoining curtain-wall bays.
        if (curtain) {
          const horizon = y + 7 + Math.round(2 * Math.sin((x * Math.PI) / 64));
          rect("#d5edff52", left, horizon - 1, w, 1);
          for (let j = 0; j < w; j += 3) {
            const top = horizon - ((x * 5 + j * 3 + y) % 5);
            rect("#12263855", left + j, top, Math.min(w - j, 3), y + 16 - top);
          }
        }
        const recess = ctx.createLinearGradient(left, y, left + w, y);
        recess.addColorStop(0, "#09172a96");
        recess.addColorStop(0.22, "#14233925");
        recess.addColorStop(0.8, "#f6f1dd10");
        recess.addColorStop(1, "#ffd79e57");
        rect(recess, left, y + 1, w, height);
        rect("#14212c66", left, y + height - 2, w, 3);
        if (variation < (curtain ? 2 : 6))
          rect(
            variation === 1 ? "#ffe1a7bb" : "#eee9d676",
            left,
            y + 1,
            w / 2,
            height - 2,
          );
        rect("#14222a66", left + Math.floor(w / 2), y + 1, 1, height);
        if (balcony) {
          rect("#27343480", x, y + 1, 16, 4);
          rect("#f7ecda", x, y + 5, 16, 1);
          rect("#513d333d", x, y + 12, 16, 4);
        }
        if (curtain && x % 64 === 0) rect(stone, x, y, 2, 16);
      }
      rect("#191b2144", 0, y + 15, 128, 1);
      rect(curtain ? "#ffffff20" : "#ffffff61", 0, y, 128, 1);
    }
    map.addImage(name, ctx.getImageData(0, 0, 128, 64), { pixelRatio: 4 });
  }
  // Rooftop service blocks have paired condenser fans and louvred screens.
  rect("#a9a79d", 0, 0, 64, 64);
  for (const x of [5, 33]) {
    rect("#75756d", x - 2, 8, 25, 49);
    rect("#cfcec4", x, 6, 24, 49);
    for (const y of [18, 42]) {
      ctx.fillStyle = "#535a59";
      ctx.beginPath();
      ctx.arc(x + 12, y, 9, 0, Math.PI * 2);
      ctx.fill();
      for (let i = -6; i <= 6; i += 3) rect("#aaa9a0", x + 5, y + i, 14, 1);
    }
  }
  map.addImage("vents", ctx.getImageData(0, 0, 64, 64), { pixelRatio: 4 });
  map.setPaintProperty("services", "fill-extrusion-pattern", "vents");
  map.setPaintProperty("buildings", "fill-extrusion-pattern", [
    "case",
    [">", h, 54],
    ["step", ["%", h, 17], "slate", 5, "ivory", 9, "aqua", 14, "bronze"],
    ["step", ["%", h, 13], "ivory", 5, "sand", 9, "rose", 11, "ivory"],
  ]);
}
