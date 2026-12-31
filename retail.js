export function retail(kit, id, level, open, room) {
  const {
    stone,
    wood,
    accent,
    gold,
    dark,
    glow,
    linen,
    box,
    round,
    light,
    plant,
    block,
    dining,
  } = kit;
  const books = id === "folio",
    cafe = level === (books ? 5 : 6);
  const finishes = books
    ? [accent, linen, dark, gold, wood]
    : [0xc24b27, 0xffebc7, 0x195653, 0xd79944, 0x48283a].map((color) => {
        const glaze = kit.mat(color, null, 0.23);
        glaze.name = "Glaze";
        return glaze;
      });
  function vessel(x, y, z, r, h, m) {
    round(m, x, y + h * 0.34, z, r, h * 0.68, r * 0.56);
    round(m, x, y + h * 0.78, z, r * 0.42, h * 0.2, r);
    round(m, x, y + h * 0.94, z, r * 0.42, h * 0.12);
    for (let i = 0; i < 3; i++)
      round(
        gold,
        x,
        y + h * (0.62 - i * 0.038),
        z,
        r * (0.56 + (0.44 * (0.62 - i * 0.038)) / 0.68) + 0.002,
        h * 0.012,
      );
    round(dark, x, y + h + 0.001, z, r * 0.32, 0.002);
  }
  function shelf(x, z) {
    block(x, z, 3.6, 0.58);
    box(wood, x, 1.43, z - 0.26, 3.6, 2.86, 0.06);
    for (const dx of [-1.78, 0, 1.78])
      box(wood, x + dx, 1.43, z, 0.06, 2.86, 0.55);
    for (let j = 0; j < 5; j++) {
      const y = 0.15 + j * 0.54;
      box(wood, x, y, z, 3.6, 0.06, 0.56);
      box(glow, x, y + 0.47, z + 0.22, 3.52, 0.023, 0.04);
      for (const k of [-1, 1]) {
        const count = books ? 14 : 3;
        for (let i = 0; i < count; i++) {
          const a = x + k * (0.13 + (i * 1.57) / count),
            seed = Math.abs(Math.floor(a * 37 + j * 93 + level * 13));
          const m = finishes[seed % 5],
            h = 0.23 + 0.16 * Math.sin(seed) ** 2;
          if (books) {
            box(m, a, y + 0.03 + h / 2, z + 0.05, 0.095, h, 0.28);
            box(gold, a, y + 0.09, z + 0.193, 0.078, 0.012, 0.008);
          } else
            vessel(
              a + k * 0.18,
              y + 0.03,
              z,
              0.109 + 0.043 * Math.cos(seed) ** 2,
              h,
              m,
            );
        }
      }
    }
    box(wood, x, 2.86, z, 3.65, 0.09, 0.6);
  }
  for (const k of [-1, 1]) {
    shelf(k * 2, -5.32);
    shelf(k * 6, -5.32);
    plant(k * 8, 4.8, 1.45);
    for (const z of [-2.2, 2.2]) {
      const x = k * 5.85;
      if (cafe) dining(x, z);
      else {
        block(x, z, 2.86, 1.3);
        box(wood, x, 0.39, z, 2.54, 0.76, 1.08, 0.05);
        box(stone, x, 0.82, z, 2.86, 0.12, 1.3, 0.04);
        for (let j = -2; j <= 2; j++) {
          if (books)
            for (let i = 0; i < 3 + Math.abs(j); i++)
              box(
                finishes[(j + 2 + i) % 5],
                x + j * 0.51,
                0.91 + i * 0.06,
                z,
                0.383,
                0.059,
                0.53,
                0.012,
                0.09 * Math.sin(i + j),
              );
          else
            vessel(
              x + j * 0.51,
              0.88,
              z,
              0.19,
              0.43 + 0.22 * Math.cos(j),
              finishes[j + 2],
            );
        }
      }
      light(x, z, 2.36);
    }
  }
  block(0, -0.8, 2.32, 2.32);
  round(stone, 0, 0.29, -0.8, 1.16, 0.58);
  round(gold, 0, 0.59, -0.8, 1.15, 0.035);
  if (books) kit.shrubs.tree(0, 0.61, -0.8, 2.55, 1.22);
  else vessel(0, 0.61, -0.8, 0.68, 1.46, finishes[2]);
  for (let j = -13; j <= 13; j++) {
    const x = j * 0.59;
    box(
      wood,
      x,
      3.18,
      0,
      0.12,
      0.16 + 0.095 * Math.cos(j * 0.52),
      11.9,
      0,
      0,
      true,
    );
  }
  for (const k of [-1, 1]) light(k * 1.56, -0.8, 2.6);
  room(open ?? (books ? "Reading gallery" : "Ceramics hall"), 0, 4.6, 0, -1);
  room(
    cafe ? "Café tables" : books ? "New editions" : "Tableware",
    -3,
    1.5,
    -6,
    2,
  );
  room(books ? "Library wall" : "Glaze collection", 3, -2.7, 4, -5.3);
}
