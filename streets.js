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
    paint: { "raster-saturation": -0.12, "raster-contrast": 0.08 },
  },
  road("curbs", {
    "line-color": "#e7dfce",
    "line-width": roadWidth(1.2),
    "line-opacity": 0.35,
  }),
  road("asphalt", {
    "line-color": "#494a4a",
    "line-width": roadWidth(0),
    "line-opacity": 0.64,
  }),
  {
    ...road("markings", {
      "line-color": "#fff5dc",
      "line-width": ramp(15, 0.3, 19, 1.7),
      "line-dasharray": [5, 6],
      "line-opacity": 0.85,
    }),
    filter: major,
    minzoom: 16,
  },
  {
    id: "shadow",
    type: "fill",
    source: "city",
    "source-layer": "shadow",
    minzoom: 14,
    filter: ["<=", h, 400],
    paint: { "fill-color": "#0a1521", "fill-opacity": 0.34 },
  },
  extrusion("piers", "pier", "#ada79c"),
  extrusion("decks", "deck", "#57595a"),
  extrusion("rails", "stripe", "#f4e8cf"),
  extrusion("buildings", "mass", "#c8b99e"),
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
    ["-", h, 0.6],
  ),
  extrusion("services", "roof", "#aaa699"),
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

// Repeat window bays on the vertical faces. A thin concrete cap covers the top.
export function finishWalls(map) {
  for (const [name, stone, glass] of [
    ["ivory", "#e3d9c6", "#59646a"],
    ["sand", "#c7ae94", "#46494a"],
    ["blue", "#a7b7bb", "#354e5b"],
  ]) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = stone;
    ctx.fillRect(0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8) {
      ctx.fillStyle = "#0004";
      ctx.fillRect(0, y, 32, 1);
      for (let x = 0; x < 32; x += 8) {
        ctx.fillStyle = glass;
        ctx.fillRect(x + 1, y + 1, name === "blue" ? 7 : 5, 5);
        ctx.fillStyle = "#ffffff42";
        ctx.fillRect(x + 1, y + 2, 2, 4);
      }
    }
    map.addImage(name, ctx.getImageData(0, 0, 32, 32), { pixelRatio: 2 });
  }
  map.setPaintProperty("buildings", "fill-extrusion-pattern", [
    "case",
    [">", h, 58],
    "blue",
    ["<", ["%", h, 11], 5],
    "sand",
    "ivory",
  ]);
}
