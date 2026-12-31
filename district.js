// All modules use the same four-metre floor datum as the picking ray.
export function district(
  id,
  levels,
  {
    part,
    wing,
    garden,
    box,
    oval,
    rail,
    arch,
    glass,
    stone,
    bronze,
    oak,
    blue,
    clay,
    light,
    railing,
  },
) {
  const roof = 4 * levels;
  for (let n = 0; n < levels; n++) {
    const y = 4 * n;
    if (id === "lotus") {
      // A scalloped terracotta veil suspended outside the glazed drum.
      part(glass, 0, y + 2, 0, 31, 4, 23, oval);
      part(stone, 0, y + 4, 0, 36, 0.37, 28, oval);
      part(light, 0, y + 3.77, 0, 35.7, 0.07, 27.7, rail);
      for (let j = 0; j < 96; j++) {
        const t = (j * Math.PI) / 48;
        if (!n && Math.cos(t) > 0.86) continue;
        const fold = Math.cos(8 * t + n * 0.72);
        part(
          j % 4 === 0 ? bronze : clay,
          (17 + 0.86 * fold) * Math.sin(t),
          y + 2,
          (13 + 0.86 * fold) * Math.cos(t),
          0.28,
          4,
          1.06,
          box,
          t + 0.58 * Math.sin(8 * t + n * 0.72),
        );
      }
    } else if (id === "folio") {
      wing(0, y, 0, 32, 21);
      part(stone, 0, y + 4, 0, 37, 0.38, 26);
      for (const side of [-1, 1]) {
        for (let j = -4; j <= 4; j++) {
          const x = j * 3.8;
          if (!n && Math.abs(j) <= 1) continue;
          part(clay, x, y + 2.04, side * 12, 1, 1, 1, arch);
          for (const k of [-1, 1])
            part(clay, x + k * 1.55, y + 1, side * 12, 0.46, 2.1, 0.55);
          part(light, x, y + 3.77, side * 11.4, 3.4, 0.07, 0.1);
        }
        for (let i = -10; i <= 10; i++)
          part(oak, side * 17, y + 2, i, 0.95, 4, 0.17, box, 0.45);
      }
    } else if (id === "sol") {
      const w = 32 - 4 * Math.floor(n / 3);
      wing(0, y, 0, w, 20);
      part(stone, 0, y + 4, 0, w + 4, 0.45, 26);
      for (const side of [-1, 1]) {
        for (let j = -w / 2; j <= w / 2; j += 4)
          part(clay, j, y + 2, side * 11.65, 0.48, 4, 1.36);
        if (n % 3 === 2) garden(0, y + 4.48, side * 12, w + 2);
        else part(railing, 0, y + 4.76, side * 12.7, w + 3, 1.08, 0.05);
        part(light, 0, y + 3.69, side * 12.52, w + 3, 0.09, 0.11);
      }
    } else {
      const shift = 2.4 * Math.sin(n * 0.45);
      wing(0, y, 0, 26, 20, blue);
      part(stone, shift, y + 4, 0, 32, 0.32, 24);
      for (const side of [-1, 1]) {
        part(railing, shift, y + 4.7, side * 11.8, 31.5, 1.1, 0.045);
        part(bronze, shift, y + 5.27, side * 11.8, 31.6, 0.075, 0.09);
        for (let j = -7; j <= 7; j++) {
          const t = j * 0.52 + n * 0.35;
          part(
            j % 4 ? bronze : stone,
            shift + j * 2,
            y + 2,
            side * 11.27,
            0.19,
            4,
            1.28,
            box,
            0.78 * Math.sin(t),
          );
        }
        for (let j = -9; j <= 9; j += 3)
          part(blue, shift + 15 * side, y + 2, j, 0.42, 4, 1.65);
      }
    }
  }
  if (id === "lotus") {
    for (let i = 0; i < 6; i++)
      part(
        i % 2 ? bronze : blue,
        0,
        roof + 0.38 + i * 0.58,
        0,
        21 - i * 2,
        0.61,
        16 - i * 1.6,
        oval,
      );
  } else {
    for (const side of [-1, 1]) garden(side * 6, roof + 0.56, 8, 11);
    for (let i = -20; i <= 20; i++) {
      const h = 3.6 + 1.25 * Math.cos(i * 0.24);
      part(oak, i * 0.44, roof + h, -3, 0.19, 0.19, 11);
      for (const k of [-1, 1])
        part(bronze, i * 0.44, roof + h / 2, -3 + k * 5.4, 0.115, h, 0.12);
    }
  }
}
