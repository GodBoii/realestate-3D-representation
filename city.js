import { floorTooltip } from "./floor-tooltip.js";
import { spanCenter } from "./bandra.js";
import { siteCenter } from "./location.js";
import { gatewayCenter } from "./gateway.js";
import { landmarks } from "./sea-link.js";
import { imagery, streets, streetNames, finishWalls } from "./streets.js";
import { Protocol } from "pmtiles";
import { buildings } from "./buildings.js";
import {
  MercatorCoordinate,
  Map,
  Marker,
  addProtocol,
  setWorkerUrl,
} from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
setWorkerUrl(workerUrl);
addProtocol("pmtiles", new Protocol().tile);
const mumbai = [
  ["Worli properties", ...siteCenter, 16.52],
  ["Bandra–Worli Sea Link", ...spanCenter, 16.8],
  ["Lower Parel", 72.829, 18.998, 15.95],
  ["Marine Drive", 72.8238, 18.943, 15],
  ["Bandra Kurla Complex", 72.866, 19.066, 15.75],
  ["Gateway of India", ...gatewayCenter, 17.85],
  ["Mumbai", 72.863, 19.072, 11],
];
const naviMumbai = [
  ["Vashi", 72.9995, 19.0704, 16.35],
  ["Sanpada", 73.0091, 19.0614, 16.4],
  ["Nerul", 73.0165, 19.0335, 16.4],
  ["Seawoods", 73.0178, 19.0219, 16.35],
  ["CBD Belapur", 73.0393, 19.0159, 16.45],
  ["Kharghar", 73.0612, 19.0344, 16.35],
  ["Kopar Khairane", 73.004, 19.1037, 16.3],
  ["Ghansoli", 73.0014, 19.1188, 16.3],
  ["Airoli", 72.995, 19.154, 16.3],
  ["New Panvel", 73.123, 18.997, 16.2],
];
const places = [...mumbai, ...naviMumbai];
export function build(container, open, toast) {
  const home = siteCenter;
  const origin = MercatorCoordinate.fromLngLat(home);
  const unit = origin.meterInMercatorCoordinateUnits();
  const position = ({ x, z }) =>
    new MercatorCoordinate(origin.x + x * unit, origin.y + z * unit).toLngLat();
  const plots = {
    type: "MultiPoint",
    coordinates: buildings.slice(1).map((b) => position(b).toArray()),
  };
  const overview = () => ({
    center: position({ x: container.clientWidth < 740 ? 65 : 35, z: 60 }),
    zoom:
      16.52 +
      Math.log2(
        Math.min(1, container.clientWidth / 970, container.clientHeight / 770),
      ),
    bearing: 8,
  });
  const root = location.origin;
  const vector = (url, other = {}) => ({
    type: "vector",
    tiles: [url],
    ...other,
  });
  const base = (id, type, layer, paint, extra = {}) => ({
    id,
    type,
    source: "osm",
    "source-layer": layer,
    paint,
    ...extra,
  });
  const building = (width, depth, h, baseHeight, color) => ({
    type: "Feature",
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
          [-1, -1],
        ].map(([x, y]) => [
          home[0] + (width * x) / 210520,
          home[1] + (depth * y) / 222640,
        ]),
      ],
    },
    properties: { h, baseHeight, color },
  });
  const outline = [
    building(44, 33, 7, 0, "#ba8054"),
    building(23, 16, 119, 7, "#b87943"),
  ];
  for (let i = 0; i < 31; i++)
    outline.push(building(27, 20, 8 + i * 3.6, 7 + i * 3.6, "#ffe3a2"));
  const style = {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    light: { anchor: "map", position: [1.2, 119, 48], intensity: 0.42 },
    sources: {
      imagery,
      site: {
        type: "geojson",
        data: { type: "FeatureCollection", features: outline },
      },
      osm: {
        type: "vector",
        url: "https://tiles.openfreemap.org/planet",
        attribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a>',
      },
      city: vector(root + "/city/{x}-{y}.pbf", {
        minzoom: 14,
        maxzoom: 14,
        bounds: [72.76, 18.88, 73.1645, 19.28],
        attribution:
          '<a href="/footprints-license.txt" target="_blank">Microsoft</a> · <a href="https://sites.research.google/gr/open-buildings/">Google Open Buildings v3 (CC BY 4.0), adapted</a>',
      }),
    },
    layers: [
      {
        id: "bg",
        type: "background",
        paint: { "background-color": "#313746" },
      },
      base("parks", "fill", "landcover", { "fill-color": "#344947" }),
      base("sea", "fill", "water", { "fill-color": "#13293a" }),
      ...streets.map((layer) => {
        // Replace just the monument's masonry and roof, keeping the tiled ground shadow.
        if (!["buildings", "caps", "services"].includes(layer.id)) return layer;
        return {
          ...layer,
          filter: [
            "all",
            layer.filter,
            [">", ["distance", plots], 17],
            [
              "any",
              ["!", ["in", ["get", "h"], ["literal", [20, 21, 22, 25]]]],
              [
                ">",
                ["distance", { type: "Point", coordinates: gatewayCenter }],
                23,
              ],
            ],
          ],
        };
      }),
      streetNames,
      base(
        "stations",
        "symbol",
        "poi",
        {
          "text-color": "#ffdfa1",
          "text-halo-color": "#142032",
          "text-halo-width": 2,
        },
        {
          minzoom: 14,
          filter: [
            "all",
            ["==", ["get", "class"], "railway"],
            ["in", ["get", "subclass"], ["literal", ["station", "subway"]]],
          ],
          layout: {
            "text-field": [
              "concat",
              ["coalesce", ["get", "name:en"], ["get", "name"], ""],
              ["case", ["==", ["get", "subclass"], "subway"], " · Metro", ""],
            ],
            "text-font": ["Noto Sans Regular"],
            "text-size": 13,
            "text-max-width": 12,
          },
        },
      ),
      {
        id: "concept",
        type: "fill-extrusion",
        source: "site",
        paint: {
          "fill-extrusion-base": ["get", "baseHeight"],
          "fill-extrusion-height": ["get", "h"],
          "fill-extrusion-color": ["get", "color"],
        },
      },
      base(
        "labels",
        "symbol",
        "place",
        {
          "text-color": "#faf2df",
          "text-halo-color": "#242632",
          "text-halo-width": 1.6,
        },
        {
          layout: {
            "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
            "text-font": ["Noto Sans Regular"],
            "text-size": 14,
          },
        },
      ),
    ],
  };
  const map = new Map({
    container,
    canvasContextAttributes: { antialias: true },
    style,
    ...overview(),
    pitch: 58,
    maxPitch: 75,
    maxZoom: 19,
    minZoom: 10,
    maxBounds: [
      [72.57, 18.68],
      [73.39, 19.52],
    ],
    attributionControl: { compact: true },
    transformRequest: (url, type) => {
      // At z14 the eastern archive starts at column 11513 (72.97119° E).
      const tile = type === "Tile" && url.match(/\/city\/(\d+)-(\d+)\.pbf$/);
      if (tile && +tile[1] >= 11513)
        return {
          url: `pmtiles://${root}/navi.pmtiles/14/${tile[1]}/${tile[2]}`,
        };
      const match =
        type === "Tile" &&
        url.match(
          /openfreemap.org.*\/14\/(1150[4-6])\/(73(?:08|09|10|11))\.pbf/,
        );
      return {
        url: match ? root + "/" + match[1] + "-" + match[2] + ".pbf" : url,
      };
    },
  });
  let models;
  map.once("style.load", () => {
    finishWalls(map);
    models = landmarks(map);
    map.addLayer(models, "names");
  });
  let flat = false;
  map.on("pitch", () => {
    const overhead = map.getPitch() < 3;
    if (flat === overhead || !map.getLayer("buildings")) return;
    flat = overhead;
    for (const id of [
      "shadow",
      "piers",
      "rails",
      "decks",
      "buildings",
      "caps",
      "services",
      "concept",
    ])
      map.setLayoutProperty(id, "visibility", flat ? "none" : "visible");
  });
  const markers = buildings.map((building) => {
    const btn = document.createElement("button");
    btn.textContent = building.name;
    btn.className = "site";
    btn.dataset.building = building.id;
    btn.setAttribute(
      "aria-label",
      "Explore " + building.name + ", " + building.levels + " floors",
    );
    btn.onclick = (e) => {
      e.stopPropagation();
      open(building);
    };
    new Marker({ element: btn, anchor: "top", offset: [0, 5] })
      .setLngLat(position(building))
      .addTo(map);
    return btn;
  });
  // Keep labels close to their plots when a change of bearing aligns towers.
  function updateMarkers() {
    const placed = [];
    for (const [i, btn] of markers.entries()) {
      btn.hidden = map.getZoom() < 14;
      if (btn.hidden) continue;
      btn.classList.toggle("compact", map.getZoom() < 16.35);
      const { x, y } = map.project(position(buildings[i]));
      const w = btn.offsetWidth,
        h = btn.offsetHeight;
      let dy = 0;
      let dx;
      do {
        dx = [0, -w / 4, w / 4, -w / 2, w / 2, -w * 0.6, w * 0.6].find(
          (offset) =>
            !placed.some(
              (p) =>
                Math.abs(x + offset - p.x) < (w + p.w) / 2 + 5 &&
                Math.abs(y + dy - p.y) < h + 4,
            ),
        );
        if (dx === undefined) dy += h + 5;
      } while (dx === undefined);
      placed.push({ x: x + dx, y: y + dy, w });
      btn.style.translate = dx + "px " + dy + "px";
    }
  }
  map.on("move", updateMarkers);
  updateMarkers();
  const tooltip = floorTooltip(container, map.getCanvas());
  map.on("movestart", tooltip.hide);
  map.on("mousemove", (e) => {
    if (
      map.isMoving() ||
      e.originalEvent.buttons ||
      e.originalEvent.target !== map.getCanvas()
    )
      return tooltip.hide();
    const hit = models?.pick(e.point);
    const block =
      !hit &&
      map.getLayer("buildings") &&
      map.queryRenderedFeatures(e.point, { layers: ["buildings"] })[0];
    if (!hit && !block) return tooltip.hide();
    tooltip.show(
      e.point.x,
      e.point.y,
      hit
        ? hit.building.name +
            " · " +
            (hit.level ? "Floor " + hit.level : "Lobby")
        : (block.properties.mapped ? "Mapped height" : "Estimated height") +
            " · " +
            block.properties.h +
            " m",
      !!hit,
    );
  });
  let warned = false;
  map.on("error", (e) => {
    console.warn(e.error.message);
    if (!warned) {
      warned = true;
      toast("Some map data could not load. Check your connection.");
    }
  });
  map.on("click", (e) => {
    const hit = models?.pick(e.point);
    if (hit) return open(hit.building);
    if (
      map.getLayer("concept") &&
      map.queryRenderedFeatures(e.point, { layers: ["concept"] }).length
    )
      open(buildings[0]);
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function go(n) {
    const eastern = n >= mumbai.length;
    document.querySelector(".places .over").textContent = eastern
      ? "Navi Mumbai · 3D map"
      : "Mumbai · 3D map";
    const [, x, y, zoom] = places[n];
    map.flyTo({
      center: [x, y],
      zoom: n === 1 && container.clientWidth < 600 ? 16.1 : zoom,
      pitch: n === 6 ? 10 : 58,
      bearing: n === 1 ? 75 : n === 5 ? -49 : -28,
      ...(n === 0 ? overview() : {}),
      duration: reduced.matches ? 0 : 1850,
    });
  }
  return {
    start() {
      const picker = document.querySelector("#place");
      picker.replaceChildren();
      for (const [label, entries] of [
        ["Mumbai", mumbai],
        ["Navi Mumbai", naviMumbai],
      ]) {
        const group = document.createElement("optgroup");
        group.label = label;
        for (const entry of entries)
          group.append(new Option(entry[0], places.indexOf(entry)));
        picker.append(group);
      }
      map.resize();
      go(0);
    },
    stop() {
      tooltip.hide();
      map.stop();
    },
    go,
    control(action) {
      if (action === "reset") {
        document.querySelector("#place").value = 0;
        go(0);
      } else if (action === "pitch")
        map.easeTo({
          pitch: map.getPitch() > 1 ? 0 : 58,
          duration: reduced.matches ? 0 : 450,
        });
      else action === "zoom" ? map.zoomIn() : map.zoomOut();
    },
  };
}
