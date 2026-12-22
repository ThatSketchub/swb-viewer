/** The pictures of the plants, the picture at the top of the drawer and the icon of the app. */
import { pngFile } from "../../../../packages/swb-viewer/test/support/png.ts";
import {
  box,
  circle,
  draw,
  ellipse,
  everything,
  fade,
  fill,
  inside,
  leaf,
  polygon,
  stroke,
  type Layer,
  type Point,
} from "../tools/drawing.ts";

const SIZE = 400;
const SOIL: Point = [200, 262];

interface Backdrop {
  wall: number;
  light: number;
  table: number;
  pot: number;
}

/** Draws a plant in its pot. The leaves are behind the pot, so they grow out of it. */
function potted(plant: Layer[], { wall, light, table, pot }: Backdrop): Uint8Array {
  const body = inside(
    polygon([138, 280], [262, 280], [244, 374], [156, 374]),
    box(130, 250, 140, 124, 14),
  );
  return pngFile(
    draw(SIZE, SIZE, [
      fill(everything, wall),
      fill(circle(200, 176, 152), light),
      fill(box(0, 352, SIZE, 48), table),
      fill(ellipse(200, 374, 92, 9), 0x000000, 0.14),
      fill(ellipse(200, 264, 62, 9), 0x5a4234),
      ...plant,
      fill(body, pot),
      fill(inside(body, box(214, 270, 60, 110)), 0x000000, 0.1),
      fill(box(128, 264, 144, 32, 7), pot),
      fill(box(128, 264, 144, 32, 7), 0xffffff, 0.16),
      fill(inside(body, box(130, 296, 140, 5)), 0x000000, 0.12),
    ]),
  );
}

/** A point of the curve that starts at `from`, bends towards `bend` and ends at `to`. */
function onCurve(from: Point, bend: Point, to: Point, share: number): Point {
  const rest = 1 - share;
  const at = (axis: 0 | 1) =>
    rest * rest * from[axis] + 2 * rest * share * bend[axis] + share * share * to[axis];
  return [at(0), at(1)];
}

const LEAFLETS = 11;

/** One long leaf of the fern, with small leaves on both sides. */
function frond(bend: Point, tip: Point, color: number): Layer[] {
  const point = (share: number) => onCurve(SOIL, bend, tip, share);
  const steps = Array.from({ length: LEAFLETS }, (_, index) => (index + 2) / (LEAFLETS + 2));
  return steps.flatMap((share) => {
    const [x, y] = point(share);
    const [nextX, nextY] = point(share + 0.02);
    const pace = Math.sqrt((nextX - x) ** 2 + (nextY - y) ** 2);
    const [forwardX, forwardY] = [(nextX - x) / pace, (nextY - y) / pace];
    const size = 14 + 34 * (1 - share);
    const leaflet = (side: 1 | -1): Point => [
      x + size * (0.55 * forwardX - side * 0.83 * forwardY),
      y + size * (0.55 * forwardY + side * 0.83 * forwardX),
    ];
    return [
      fill(leaf([x, y], leaflet(1), size * 0.36), color),
      fill(leaf([x, y], leaflet(-1), size * 0.36), color),
      fill(stroke([x, y], point(share - 1 / (LEAFLETS + 2)), 4), color),
    ];
  });
}

function fern(): Uint8Array {
  const [dark, middle, bright] = [0x2f7a4d, 0x3f9460, 0x58ae76];
  return potted(
    [
      ...frond([120, 170], [62, 236], dark),
      ...frond([280, 170], [338, 236], dark),
      ...frond([160, 130], [116, 62], dark),
      ...frond([240, 130], [284, 62], dark),
      ...frond([130, 130], [54, 148], middle),
      ...frond([270, 130], [346, 148], middle),
      ...frond([196, 150], [204, 36], middle),
      ...frond([170, 150], [96, 94], bright),
      ...frond([230, 150], [304, 94], bright),
    ],
    { wall: 0xd5e8df, light: 0xe6f3ec, table: 0xbdd6c9, pot: 0xc4714c },
  );
}

/** A broad leaf with a lighter line in the middle. */
function broadLeaf(from: Point, to: Point, color: number): Layer[] {
  const length = Math.sqrt((to[0] - from[0]) ** 2 + (to[1] - from[1]) ** 2);
  return [
    fill(leaf(from, to, length * 0.5), color),
    fill(stroke(from, onCurve(from, from, to, 0.88), 3), 0xffffff, 0.28),
  ];
}

function basil(): Uint8Array {
  const [stem, dark, middle, bright] = [0x4b8a45, 0x3d8b45, 0x55a553, 0x74bd66];
  return potted(
    [
      fill(stroke(SOIL, [140, 150], 7), stem),
      fill(stroke(SOIL, [262, 146], 7), stem),
      fill(stroke(SOIL, [200, 96], 8), stem),
      ...broadLeaf([140, 150], [66, 168], dark),
      ...broadLeaf([262, 146], [336, 166], dark),
      ...broadLeaf([152, 172], [92, 218], middle),
      ...broadLeaf([250, 170], [308, 218], middle),
      ...broadLeaf([140, 152], [104, 84], middle),
      ...broadLeaf([262, 148], [296, 80], middle),
      ...broadLeaf([200, 178], [142, 200], dark),
      ...broadLeaf([200, 178], [258, 200], dark),
      ...broadLeaf([200, 138], [132, 128], bright),
      ...broadLeaf([200, 138], [268, 128], bright),
      ...broadLeaf([200, 104], [160, 44], middle),
      ...broadLeaf([200, 104], [240, 44], middle),
      ...broadLeaf([200, 112], [200, 34], bright),
    ],
    { wall: 0xf3e6cf, light: 0xfaf2e2, table: 0xe2cfae, pot: 0x5f8fa8 },
  );
}

function cactus(): Uint8Array {
  const [skin, ribs, spines] = [0x4f9b6a, 0x3f8657, 0xe9f3e3];
  const thorns = [116, 150, 184, 218].flatMap((y) =>
    [170, 200, 230].flatMap((x) => [
      fill(stroke([x, y], [x - 5, y - 7], 2), spines),
      fill(stroke([x, y], [x + 5, y - 7], 2), spines),
    ]),
  );
  const petals = [
    [200, 66],
    [181, 80],
    [219, 80],
    [188, 98],
    [212, 98],
  ] as const;
  return potted(
    [
      fill(stroke([200, 222], [128, 222], 36), skin),
      fill(stroke([128, 222], [128, 166], 36), skin),
      fill(stroke([200, 194], [274, 194], 36), skin),
      fill(stroke([274, 194], [274, 132], 36), skin),
      fill(stroke([128, 214], [128, 168], 4), ribs),
      fill(stroke([274, 188], [274, 134], 4), ribs),
      fill(stroke([200, 290], [200, 132], 92), skin),
      ...[170, 200, 230].map((x) => fill(stroke([x, 290], [x, 112], 5), ribs)),
      ...thorns,
      ...petals.map(([x, y]) => fill(circle(x, y, 13), 0xe2718f)),
      fill(circle(200, 85, 9), 0xf4cf63),
    ],
    { wall: 0xf6ddd0, light: 0xfcebe2, table: 0xe5c1ae, pot: 0xe0a94a },
  );
}

/** A stiff, upright leaf with a yellow edge and light stripes. */
function sword(foot: number, tip: Point): Layer[] {
  const start: Point = [foot, 330];
  const heart = leaf(start, tip, 34);
  const stripes = [0.3, 0.42, 0.54, 0.66, 0.78].map((share) => {
    const [x, y] = onCurve(start, onCurve(start, start, tip, 0.71), tip, share);
    return fill(inside(stroke([x - 24, y + 5], [x + 24, y - 5], 6), heart), 0x8fc49a, 0.75);
  });
  return [fill(leaf(start, tip, 48), 0xd8cf72), fill(heart, 0x3d8660), ...stripes];
}

function snakePlant(): Uint8Array {
  return potted(
    [
      ...sword(176, [118, 116]),
      ...sword(228, [286, 124]),
      ...sword(190, [164, 58]),
      ...sword(212, [244, 72]),
      ...sword(200, [204, 34]),
      ...sword(180, [142, 168]),
      ...sword(222, [262, 176]),
    ],
    { wall: 0xdfe0ee, light: 0xeeeef7, table: 0xc6c8dd, pot: 0xf0ede6 },
  );
}

/** Hills in the morning, for the top of the drawer. */
function meadow(): Uint8Array {
  const sprout = (x: number, y: number, size: number) => [
    fill(stroke([x, y], [x, y - size], 4), 0x9fd0ad),
    fill(leaf([x, y - size * 0.6], [x - size, y - size * 1.5], size * 0.5), 0x9fd0ad),
    fill(leaf([x, y - size * 0.6], [x + size, y - size * 1.4], size * 0.5), 0xb9dfc3),
  ];
  return pngFile(
    draw(560, 320, [
      fill(everything, fade(0x9fd3e6, 0xf1f7e8, 0, 220)),
      fill(circle(438, 92, 58), 0xffffff, 0.35),
      fill(circle(438, 92, 42), 0xf8dc86),
      fill(ellipse(150, 78, 64, 15), 0xffffff, 0.8),
      fill(ellipse(192, 64, 44, 15), 0xffffff, 0.8),
      fill(circle(96, 498, 330), 0x86c49b),
      fill(circle(480, 560, 390), 0x5caa7c),
      fill(circle(220, 760, 560), 0x2e7d52),
      ...sprout(396, 232, 30),
      ...sprout(452, 244, 22),
      ...sprout(500, 262, 34),
    ]),
  );
}

export const plantPictures = {
  "fern.png": fern(),
  "basil.png": basil(),
  "cactus.png": cactus(),
  "snake_plant.png": snakePlant(),
  "meadow.png": meadow(),
};

/** A sprout with two leaves. */
export const appIcon = pngFile(
  draw(192, 192, [
    fill(box(10, 10, 172, 172, 42), fade(0x63b783, 0x2b7a4f, 10, 182)),
    fill(stroke([96, 152], [96, 98], 10), 0xffffff),
    fill(leaf([98, 122], [34, 66], 40), 0xffffff),
    fill(leaf([94, 106], [156, 44], 42), 0xffffff),
    fill(stroke([90, 115], [58, 87], 3), 0x4d9f70, 0.7),
    fill(stroke([101, 99], [134, 66], 3), 0x4d9f70, 0.7),
  ]),
);
