import type { GetHomeOutput } from "./api.gen";

export type DecorItem = NonNullable<GetHomeOutput["bunker"]>["decor"][number];

// Each piece: its picture, its width as a share of the room's width, and its picture's width / height.
export const catalog = {
  sofa: { title: "Sofa", width: 0.52, aspect: 420 / 412, image: require("../assets/decor/sofa.png") },
  beanbag: { title: "Beanbag", width: 0.3, aspect: 420 / 405, image: require("../assets/decor/beanbag.png") },
  lamp: { title: "Lamp", width: 0.2, aspect: 396 / 420, image: require("../assets/decor/lamp.png") },
  plant: { title: "Plant", width: 0.22, aspect: 388 / 420, image: require("../assets/decor/plant.png") },
  record: { title: "Record player", width: 0.26, aspect: 402 / 420, image: require("../assets/decor/record.png") },
  arcade: { title: "Arcade", width: 0.26, aspect: 358 / 420, image: require("../assets/decor/arcade.png") },
  cat: { title: "Cat", width: 0.22, aspect: 420 / 413, image: require("../assets/decor/cat.png") },
  neon: { title: "Neon heart", width: 0.22, aspect: 420 / 405, image: require("../assets/decor/neon.png") },
} as const;

export type DecorKind = keyof typeof catalog;
export const decorKinds = Object.keys(catalog) as DecorKind[];

export function isDecorKind(kind: string): kind is DecorKind {
  return kind in catalog;
}

// What a brand-new bunker starts with, until the two of them rearrange it.
export const starterDecor: DecorItem[] = [];

// Where a newly added piece lands: on the floor, or on the wall for the neon sign.
export function dropSpot(kind: DecorKind, count: number): { x: number; y: number } {
  if (kind === "neon") return { x: 0.8, y: 0.4 };
  return { x: 0.3 + ((count * 0.17) % 0.5), y: 0.86 };
}

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}
