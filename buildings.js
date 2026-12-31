export const commonLevels = { 0: "lobby", 15: "garden", 31: "pool" };
export function levelLabel(building, level) {
  if (building.id === "aurelia") {
    if (level === 0) return "Ground lobby";
    if (level === 15) return "Sky garden";
    if (level === 31) return "Rooftop pool";
  }
  return "Floor " + level;
}

export const buildings = [
  {
    id: "aurelia",
    name: "Aurelia",
    type: "Sky residences",
    scene: "Sky residence",
    levels: 30,
    x: 0,
    z: 0,
  },
  {
    id: "pearl",
    name: "Pearl Hotel",
    type: "Coastal hotel",
    scene: "Infinity pool",
    levels: 21,
    x: -39,
    z: 80,
  },
  {
    id: "saffron",
    name: "Saffron House",
    type: "Boutique hotel",
    scene: "Courtyard restaurant",
    levels: 7,
    x: 154,
    z: 44,
  },
  {
    id: "canopy",
    name: "Canopy",
    type: "Garden residences",
    scene: "Private terrace",
    levels: 18,
    x: 39,
    z: -52,
  },
  {
    id: "meridian",
    name: "Meridian",
    type: "Offices",
    scene: "Executive boardroom",
    levels: 36,
    x: 185,
    z: -206,
  },
  {
    id: "haven",
    name: "Haven Suites",
    type: "All-suite hotel",
    scene: "Corner suite",
    levels: 25,
    x: 109,
    z: -168,
  },
  {
    id: "indigo",
    name: "Indigo Hotel",
    type: "Art hotel",
    scene: "Guest salon",
    levels: 16,
    x: 50,
    z: 186,
  },
  {
    id: "lotus",
    name: "Lotus Galleria",
    type: "Design mall",
    scene: "Ceramics hall",
    levels: 6,
    x: 193,
    z: 166,
  },
  {
    id: "sol",
    name: "Sol House",
    type: "Garden hotel",
    scene: "Palm lounge",
    levels: 12,
    x: 183,
    z: -69,
  },
  {
    id: "folio",
    name: "Folio Arcade",
    type: "Book mall",
    scene: "Reading gallery",
    levels: 5,
    x: 260,
    z: -27,
  },
];
